// CUSTOMER, ADDRESS, CART and CART_ITEM endpoints
const router = require("express").Router();
const { query } = require("../db");
const { ah, httpError, ensureUnique, idParam } = require("../helpers");
const { clean, CITY_PROVINCE } = require("../validate");
const { couponPercent, lineAmounts, toMoney } = require("../coupons");

const CUSTOMER_COLS = ["CUST_FNAME", "CUST_LNAME", "CUST_EMAIL", "CUST_PHONE"];
const ADDRESS_COLS = ["ADDR_LINE1", "ADDR_CITY", "ADDR_STATE", "ADDR_POSTAL", "ADDR_TYPE"];

// ---------------- CUSTOMER ----------------
router.get("/customers", ah(async (req, res) => {
  res.json(await query(`
    SELECT cu.*,
      (SELECT COUNT(*) FROM ORDERS o WHERE o.CUSTOMER_ID = cu.CUSTOMER_ID) AS ORDER_COUNT,
      (SELECT COALESCE(SUM(o.ORD_TOTAL), 0) FROM ORDERS o
        WHERE o.CUSTOMER_ID = cu.CUSTOMER_ID AND o.ORD_STATUS <> 'Cancelled') AS TOTAL_SPENT
    FROM CUSTOMER cu ORDER BY cu.CUSTOMER_ID DESC`));
}));

router.get("/customers/:id", ah(async (req, res) => {
  const [row] = await query("SELECT * FROM CUSTOMER WHERE CUSTOMER_ID = ?", [req.params.id]);
  if (!row) throw httpError(404, "Customer not found");
  res.json(row);
}));

// Register a customer
router.post("/customers", ah(async (req, res) => {
  const data = clean(req.body, CUSTOMER_COLS, { required: CUSTOMER_COLS });
  const [existing] = await query("SELECT CUSTOMER_ID FROM CUSTOMER WHERE CUST_EMAIL = ?", [data.CUST_EMAIL]);
  if (existing) {
    const err = httpError(409, "An account with this email already exists. Please sign in.");
    err.fields = { CUST_EMAIL: "An account with this email already exists" };
    throw err;
  }
  const result = await query("INSERT INTO CUSTOMER SET ?", [data]);
  const [row] = await query("SELECT * FROM CUSTOMER WHERE CUSTOMER_ID = ?", [result.insertId]);
  res.status(201).json(row);
}));

// Sign in by email (the ERD has no password column)
router.post("/customers/login", ah(async (req, res) => {
  const { CUST_EMAIL } = clean(req.body, ["CUST_EMAIL"], { required: ["CUST_EMAIL"] });
  const [row] = await query("SELECT * FROM CUSTOMER WHERE CUST_EMAIL = ?", [CUST_EMAIL]);
  if (!row) throw httpError(404, "No account found for this email. Please register.");
  res.json(row);
}));

router.put("/customers/:id", ah(async (req, res) => {
  const custId = idParam(req.params.id, "customer");
  const data = clean(req.body, CUSTOMER_COLS, { required: CUSTOMER_COLS, partial: true });
  if (!Object.keys(data).length) throw httpError(400, "Nothing to update");
  await ensureUnique(query, "CUSTOMER", "CUST_EMAIL", data.CUST_EMAIL, "Email", "CUSTOMER_ID", custId);
  const result = await query("UPDATE CUSTOMER SET ? WHERE CUSTOMER_ID = ?", [data, custId]);
  if (!result.affectedRows) throw httpError(404, "Customer not found");
  const [row] = await query("SELECT * FROM CUSTOMER WHERE CUSTOMER_ID = ?", [custId]);
  res.json(row);
}));

// ---------------- ADDRESS ----------------
router.get("/customers/:id/addresses", ah(async (req, res) => {
  res.json(await query("SELECT * FROM ADDRESS WHERE CUSTOMER_ID = ? ORDER BY ADDRESS_ID", [req.params.id]));
}));

router.post("/customers/:id/addresses", ah(async (req, res) => {
  const custId = idParam(req.params.id, "customer");
  const data = clean(req.body, ADDRESS_COLS, { required: ["ADDR_LINE1", "ADDR_CITY", "ADDR_POSTAL", "ADDR_TYPE"] });
  // the province always follows the city, so the two can never disagree
  const province = CITY_PROVINCE[data.ADDR_CITY];
  if (data.ADDR_STATE && data.ADDR_STATE !== province) {
    const err = httpError(400, `${data.ADDR_CITY} is in ${province}, not ${data.ADDR_STATE}`);
    err.fields = { ADDR_STATE: `${data.ADDR_CITY} is in ${province}` };
    throw err;
  }
  data.ADDR_STATE = province;
  data.CUSTOMER_ID = custId;
  const [customer] = await query("SELECT 1 FROM CUSTOMER WHERE CUSTOMER_ID = ?", [custId]);
  if (!customer) throw httpError(404, "Customer not found");
  const [dup] = await query(
    "SELECT ADDRESS_ID FROM ADDRESS WHERE CUSTOMER_ID = ? AND LOWER(ADDR_LINE1) = LOWER(?) AND ADDR_CITY = ? AND ADDR_TYPE = ?",
    [custId, data.ADDR_LINE1, data.ADDR_CITY, data.ADDR_TYPE]);
  if (dup) throw httpError(409, "This address is already saved");
  const result = await query("INSERT INTO ADDRESS SET ?", [data]);
  res.status(201).json({ ADDRESS_ID: result.insertId, ...data });
}));

router.delete("/addresses/:id", ah(async (req, res) => {
  const [{ n }] = await query("SELECT COUNT(*) AS n FROM ORDERS WHERE ADDRESS_ID = ?", [req.params.id]);
  if (n > 0) throw httpError(409, "This address is used by an order and cannot be removed.");
  await query("DELETE FROM ADDRESS WHERE ADDRESS_ID = ?", [req.params.id]);
  res.json({ ok: true });
}));

// ---------------- CART / CART_ITEM ----------------
async function getActiveCartId(customerId) {
  const [cart] = await query(
    "SELECT CART_ID FROM CART WHERE CUSTOMER_ID = ? AND CART_STATUS = 'active' ORDER BY CART_ID DESC LIMIT 1",
    [customerId]
  );
  if (cart) return cart.CART_ID;
  const [customer] = await query("SELECT CUSTOMER_ID FROM CUSTOMER WHERE CUSTOMER_ID = ?", [customerId]);
  if (!customer) throw httpError(404, "Customer not found");
  const result = await query("INSERT INTO CART (CUSTOMER_ID) VALUES (?)", [customerId]);
  return result.insertId;
}

async function loadCart(cartId) {
  // keep CI_UNIT_PRICE in step with the current PROD_PRICE, so the bag shows
  // exactly what checkout will charge even if an admin changed a price
  await query(`
    UPDATE CART_ITEM ci JOIN PRODUCT p ON p.PRODUCT_ID = ci.PRODUCT_ID
    SET ci.CI_UNIT_PRICE = p.PROD_PRICE
    WHERE ci.CART_ID = ? AND ci.CI_UNIT_PRICE <> p.PROD_PRICE`, [cartId]);
  const [cart] = await query("SELECT * FROM CART WHERE CART_ID = ?", [cartId]);
  const items = await query(`
    SELECT ci.*, p.PROD_NAME, p.PROD_SKU, p.PROD_PRICE, p.PROD_STATUS, c.CAT_NAME,
      COALESCE((SELECT SUM(i.INV_QTY) FROM INVENTORY i WHERE i.PRODUCT_ID = p.PRODUCT_ID), 0) AS STOCK
    FROM CART_ITEM ci
    JOIN PRODUCT p ON p.PRODUCT_ID = ci.PRODUCT_ID
    JOIN CATEGORY c ON c.CATEGORY_ID = p.CATEGORY_ID
    WHERE ci.CART_ID = ? ORDER BY ci.CI_ADDED_DATE`, [cartId]);
  const pct = couponPercent(cart.CART_COUPON);
  let gross = 0;
  let disc = 0;
  for (const i of items) {
    const a = lineAmounts(i.CI_UNIT_PRICE, i.CI_QTY, pct);
    gross += a.grossCents;
    disc += a.discountCents;
  }
  return { ...cart, items, DISCOUNT_PCT: pct, SUBTOTAL: toMoney(gross), DISCOUNT: toMoney(disc), TOTAL: toMoney(gross - disc) };
}

router.get("/customers/:id/cart", ah(async (req, res) => {
  res.json(await loadCart(await getActiveCartId(idParam(req.params.id, "customer"))));
}));

// Add a product (adds to the quantity if it is already in the cart)
router.post("/customers/:id/cart/items", ah(async (req, res) => {
  const body = { CI_QTY: 1, ...req.body };
  const { PRODUCT_ID, CI_QTY, CI_NOTES } = clean(body, ["PRODUCT_ID", "CI_QTY", "CI_NOTES"], { required: ["PRODUCT_ID", "CI_QTY"] });
  const cartId = await getActiveCartId(idParam(req.params.id, "customer"));
  const [product] = await query(`
    SELECT p.PROD_PRICE, p.PROD_STATUS,
      COALESCE((SELECT SUM(INV_QTY) FROM INVENTORY WHERE PRODUCT_ID = p.PRODUCT_ID), 0) AS STOCK
    FROM PRODUCT p WHERE p.PRODUCT_ID = ?`, [PRODUCT_ID]);
  if (!product || product.PROD_STATUS !== "active") throw httpError(404, "Product is not available");
  const [existing] = await query("SELECT CI_QTY FROM CART_ITEM WHERE CART_ID = ? AND PRODUCT_ID = ?", [cartId, PRODUCT_ID]);
  const newQty = (existing ? existing.CI_QTY : 0) + CI_QTY;
  if (newQty > product.STOCK) throw httpError(409, `Only ${product.STOCK} in stock`);
  if (newQty > 99) throw httpError(400, "At most 99 of one product per order");
  await query(`
    INSERT INTO CART_ITEM (CART_ID, PRODUCT_ID, CI_QTY, CI_UNIT_PRICE, CI_NOTES) VALUES (?, ?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE CI_QTY = VALUES(CI_QTY), CI_UNIT_PRICE = VALUES(CI_UNIT_PRICE),
      CI_NOTES = COALESCE(VALUES(CI_NOTES), CI_NOTES)`,
    [cartId, PRODUCT_ID, newQty, product.PROD_PRICE, CI_NOTES ?? null]);
  await query("UPDATE CART SET CART_UPDATED = NOW() WHERE CART_ID = ?", [cartId]);
  res.status(201).json(await loadCart(cartId));
}));

router.put("/customers/:id/cart/items/:productId", ah(async (req, res) => {
  const cartId = await getActiveCartId(idParam(req.params.id, "customer"));
  const productId = idParam(req.params.productId, "product");
  const qty = Number(req.body.CI_QTY);
  if (!Number.isInteger(qty) || qty < 0 || qty > 99) throw httpError(400, "Quantity must be a whole number between 0 and 99");
  if (qty === 0) {
    await query("DELETE FROM CART_ITEM WHERE CART_ID = ? AND PRODUCT_ID = ?", [cartId, productId]);
  } else {
    const [{ STOCK }] = await query(
      "SELECT COALESCE(SUM(INV_QTY), 0) AS STOCK FROM INVENTORY WHERE PRODUCT_ID = ?", [productId]);
    if (qty > STOCK) throw httpError(409, `Only ${STOCK} in stock`);
    const fields = { CI_QTY: qty, ...clean(req.body, ["CI_NOTES"], { partial: true }) };
    const result = await query("UPDATE CART_ITEM SET ? WHERE CART_ID = ? AND PRODUCT_ID = ?", [fields, cartId, productId]);
    if (!result.affectedRows) throw httpError(404, "This product is not in your bag");
  }
  await query("UPDATE CART SET CART_UPDATED = NOW() WHERE CART_ID = ?", [cartId]);
  res.json(await loadCart(cartId));
}));

router.delete("/customers/:id/cart/items/:productId", ah(async (req, res) => {
  const cartId = await getActiveCartId(idParam(req.params.id, "customer"));
  await query("DELETE FROM CART_ITEM WHERE CART_ID = ? AND PRODUCT_ID = ?", [cartId, idParam(req.params.productId, "product")]);
  await query("UPDATE CART SET CART_UPDATED = NOW() WHERE CART_ID = ?", [cartId]);
  res.json(await loadCart(cartId));
}));

// Apply or clear a coupon (send CART_COUPON: "" to clear)
router.put("/customers/:id/cart/coupon", ah(async (req, res) => {
  const cartId = await getActiveCartId(idParam(req.params.id, "customer"));
  const { CART_COUPON } = clean(req.body, ["CART_COUPON"], { partial: true });
  if (CART_COUPON && !couponPercent(CART_COUPON)) throw httpError(400, "Invalid coupon code");
  await query("UPDATE CART SET CART_COUPON = ? WHERE CART_ID = ?", [CART_COUPON || null, cartId]);
  res.json(await loadCart(cartId));
}));

module.exports = router;
