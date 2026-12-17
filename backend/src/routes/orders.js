// ORDERS, ORDER_ITEM, PAYMENT, SHIPMENT and CARRIER endpoints
const router = require("express").Router();
const { query, transaction } = require("../db");
const { ah, httpError, ensureUnique, idParam } = require("../helpers");
const { clean } = require("../validate");
const { couponPercent, lineAmounts, toMoney } = require("../coupons");

const PAY_METHODS = ["Cash on Delivery", "Card", "Bank Transfer"];
const ORDER_STATUSES = ["Pending", "Paid", "Shipped", "Delivered", "Cancelled"];
const CARRIER_COLS = ["CAR_NAME", "CAR_SERVICE", "CAR_PHONE", "CAR_TRACK_URL", "CAR_RATE"];

const ORDER_LIST_SELECT = `
  SELECT o.*, cu.CUST_FNAME, cu.CUST_LNAME, cu.CUST_EMAIL,
    pay.PAY_METHOD, pay.PAY_STATUS,
    (SELECT SUM(oi.OI_QTY) FROM ORDER_ITEM oi WHERE oi.ORDER_ID = o.ORDER_ID) AS ITEM_COUNT
  FROM ORDERS o
  JOIN CUSTOMER cu ON cu.CUSTOMER_ID = o.CUSTOMER_ID
  LEFT JOIN PAYMENT pay ON pay.ORDER_ID = o.ORDER_ID`;

async function loadOrder(orderId) {
  const [order] = await query(`
    SELECT o.*, cu.CUST_FNAME, cu.CUST_LNAME, cu.CUST_EMAIL, cu.CUST_PHONE,
      a.ADDR_LINE1, a.ADDR_CITY, a.ADDR_STATE, a.ADDR_POSTAL, a.ADDR_TYPE
    FROM ORDERS o
    JOIN CUSTOMER cu ON cu.CUSTOMER_ID = o.CUSTOMER_ID
    JOIN ADDRESS a ON a.ADDRESS_ID = o.ADDRESS_ID
    WHERE o.ORDER_ID = ?`, [orderId]);
  if (!order) throw httpError(404, "Order not found");
  order.items = await query(`
    SELECT oi.*, p.PROD_NAME, p.PROD_SKU
    FROM ORDER_ITEM oi JOIN PRODUCT p ON p.PRODUCT_ID = oi.PRODUCT_ID
    WHERE oi.ORDER_ID = ?`, [orderId]);
  const [payment] = await query("SELECT * FROM PAYMENT WHERE ORDER_ID = ?", [orderId]);
  order.payment = payment || null;
  order.shipments = await query(`
    SELECT s.*, c.CAR_NAME, c.CAR_SERVICE, c.CAR_TRACK_URL
    FROM SHIPMENT s JOIN CARRIER c ON c.CARRIER_ID = s.CARRIER_ID
    WHERE s.ORDER_ID = ? ORDER BY s.SHIP_ID`, [orderId]);
  return order;
}

// ---------------- ORDERS ----------------
router.get("/orders", ah(async (req, res) => {
  res.json(await query(`${ORDER_LIST_SELECT} ORDER BY o.ORDER_ID DESC`));
}));

router.get("/customers/:id/orders", ah(async (req, res) => {
  const orders = await query(`${ORDER_LIST_SELECT} WHERE o.CUSTOMER_ID = ? ORDER BY o.ORDER_ID DESC`, [req.params.id]);
  for (const o of orders) {
    o.items = await query(`
      SELECT oi.*, p.PROD_NAME, p.PROD_SKU FROM ORDER_ITEM oi
      JOIN PRODUCT p ON p.PRODUCT_ID = oi.PRODUCT_ID WHERE oi.ORDER_ID = ?`, [o.ORDER_ID]);
  }
  res.json(orders);
}));

router.get("/orders/:id", ah(async (req, res) => {
  res.json(await loadOrder(req.params.id));
}));

// Checkout: turns the customer's active CART into ORDERS + ORDER_ITEM + PAYMENT
// and takes the quantities out of INVENTORY.
router.post("/orders", ah(async (req, res) => {
  const { CUSTOMER_ID, ADDRESS_ID, PAY_METHOD, ORD_NOTES } = clean(
    req.body, ["CUSTOMER_ID", "ADDRESS_ID", "PAY_METHOD", "ORD_NOTES"], { required: ["CUSTOMER_ID", "ADDRESS_ID", "PAY_METHOD"] });

  const orderId = await transaction(async (conn) => {
    const [[address]] = await conn.query(
      "SELECT ADDR_TYPE FROM ADDRESS WHERE ADDRESS_ID = ? AND CUSTOMER_ID = ?", [ADDRESS_ID, CUSTOMER_ID]);
    if (!address) throw httpError(400, "Address does not belong to this customer");
    if (address.ADDR_TYPE !== "Shipping") throw httpError(400, "Orders must be delivered to a Shipping address");

    const [[cart]] = await conn.query(
      "SELECT * FROM CART WHERE CUSTOMER_ID = ? AND CART_STATUS = 'active' ORDER BY CART_ID DESC LIMIT 1 FOR UPDATE",
      [CUSTOMER_ID]);
    if (!cart) throw httpError(400, "Your cart is empty");

    const [items] = await conn.query(`
      SELECT ci.PRODUCT_ID, ci.CI_QTY, p.PROD_PRICE, p.PROD_NAME, p.PROD_STATUS
      FROM CART_ITEM ci JOIN PRODUCT p ON p.PRODUCT_ID = ci.PRODUCT_ID
      WHERE ci.CART_ID = ?`, [cart.CART_ID]);
    if (!items.length) throw httpError(400, "Your cart is empty");

    const pct = couponPercent(cart.CART_COUPON);
    let totalCents = 0;
    const lines = [];
    for (const it of items) {
      if (it.PROD_STATUS !== "active") throw httpError(409, `${it.PROD_NAME} is no longer available`);
      const [[{ STOCK }]] = await conn.query(
        "SELECT COALESCE(SUM(INV_QTY), 0) AS STOCK FROM INVENTORY WHERE PRODUCT_ID = ? FOR UPDATE", [it.PRODUCT_ID]);
      if (it.CI_QTY > STOCK) throw httpError(409, `Only ${STOCK} of ${it.PROD_NAME} left in stock`);
      // the order is charged at today's PROD_PRICE (same price the cart shows)
      const a = lineAmounts(it.PROD_PRICE, it.CI_QTY, pct);
      totalCents += a.lineCents;
      lines.push({ ...it, discount: toMoney(a.discountCents), lineTotal: toMoney(a.lineCents) });
    }
    const total = toMoney(totalCents);

    const paidNow = PAY_METHOD === "Card"; // card is authorised at checkout
    const [orderResult] = await conn.query(
      "INSERT INTO ORDERS (ORD_STATUS, ORD_TOTAL, ORD_NOTES, CUSTOMER_ID, ADDRESS_ID) VALUES (?, ?, ?, ?, ?)",
      [paidNow ? "Paid" : "Pending", total, ORD_NOTES ?? null, CUSTOMER_ID, ADDRESS_ID]);
    const newOrderId = orderResult.insertId;

    for (const l of lines) {
      await conn.query(
        "INSERT INTO ORDER_ITEM (ORDER_ID, PRODUCT_ID, OI_QTY, OI_UNIT_PRICE, OI_DISCOUNT, OI_LINE_TOTAL) VALUES (?, ?, ?, ?, ?, ?)",
        [newOrderId, l.PRODUCT_ID, l.CI_QTY, l.PROD_PRICE, l.discount, l.lineTotal]);

      // take stock out of warehouses, largest stock first
      let remaining = l.CI_QTY;
      const [rows] = await conn.query(
        "SELECT WAREHOUSE_ID, INV_QTY FROM INVENTORY WHERE PRODUCT_ID = ? AND INV_QTY > 0 ORDER BY INV_QTY DESC",
        [l.PRODUCT_ID]);
      for (const r of rows) {
        if (remaining <= 0) break;
        const take = Math.min(remaining, r.INV_QTY);
        await conn.query("UPDATE INVENTORY SET INV_QTY = INV_QTY - ? WHERE WAREHOUSE_ID = ? AND PRODUCT_ID = ?",
          [take, r.WAREHOUSE_ID, l.PRODUCT_ID]);
        remaining -= take;
      }
    }

    await conn.query(
      "INSERT INTO PAYMENT (ORDER_ID, PAY_METHOD, PAY_AMOUNT, PAY_DATE, PAY_STATUS, PAY_REF) VALUES (?, ?, ?, ?, ?, ?)",
      [newOrderId, PAY_METHOD, total, paidNow ? new Date() : null, paidNow ? "Completed" : "Pending",
        paidNow ? `CARD-${Date.now().toString().slice(-8)}` : null]);

    await conn.query("UPDATE CART SET CART_STATUS = 'ordered' WHERE CART_ID = ?", [cart.CART_ID]);
    return newOrderId;
  });

  res.status(201).json(await loadOrder(orderId));
}));

// Change order status. Only cancelling is a manual action: Paid, Shipped and
// Delivered follow from the payment and shipment, so they can never disagree.
// Cancelling puts the stock back and refunds (or fails) the payment.
router.put("/orders/:id/status", ah(async (req, res) => {
  req.params.id = idParam(req.params.id, "order");
  const status = req.body.ORD_STATUS;
  if (!ORDER_STATUSES.includes(status)) throw httpError(400, "Invalid status");
  if (status !== "Cancelled") {
    throw httpError(400, "Order status updates itself: confirm the payment (Paid), create a shipment (Shipped), deliver it (Delivered). Only cancelling is manual.");
  }
  await transaction(async (conn) => {
    const [[order]] = await conn.query("SELECT ORD_STATUS FROM ORDERS WHERE ORDER_ID = ? FOR UPDATE", [req.params.id]);
    if (!order) throw httpError(404, "Order not found");
    if (order.ORD_STATUS === "Cancelled") throw httpError(409, "Cancelled orders cannot be changed");

    if (status === "Cancelled") {
      const [items] = await conn.query("SELECT PRODUCT_ID, OI_QTY FROM ORDER_ITEM WHERE ORDER_ID = ?", [req.params.id]);
      for (const it of items) {
        await conn.query(
          "UPDATE INVENTORY SET INV_QTY = INV_QTY + ? WHERE PRODUCT_ID = ? ORDER BY WAREHOUSE_ID LIMIT 1",
          [it.OI_QTY, it.PRODUCT_ID]);
      }
      await conn.query(
        "UPDATE PAYMENT SET PAY_STATUS = IF(PAY_STATUS = 'Completed', 'Refunded', 'Failed') WHERE ORDER_ID = ?",
        [req.params.id]);
    }
    await conn.query("UPDATE ORDERS SET ORD_STATUS = ? WHERE ORDER_ID = ?", [status, req.params.id]);
  });
  res.json(await loadOrder(req.params.id));
}));

// ---------------- PAYMENT ----------------
// Allowed manual payment changes (Refunded only happens by cancelling the order)
const PAY_TRANSITIONS = {
  Pending: ["Completed", "Failed"],
  Failed: ["Pending", "Completed"],
  Completed: [],
  Refunded: [],
};

router.put("/payments/:orderId", ah(async (req, res) => {
  req.params.orderId = idParam(req.params.orderId, "order");
  const status = req.body.PAY_STATUS;
  if (!["Pending", "Completed", "Failed", "Refunded"].includes(status)) throw httpError(400, "Invalid payment status");
  const { PAY_REF } = clean(req.body, ["PAY_REF"], { partial: true });
  const [row] = await query(
    "SELECT o.ORD_STATUS, p.PAY_STATUS, p.PAY_METHOD FROM ORDERS o JOIN PAYMENT p ON p.ORDER_ID = o.ORDER_ID WHERE o.ORDER_ID = ?",
    [req.params.orderId]);
  if (!row) throw httpError(404, "Order not found");
  if (row.ORD_STATUS === "Cancelled") throw httpError(409, "Payment of a cancelled order cannot be changed");
  if (row.PAY_STATUS === status) throw httpError(400, `Payment is already ${status}`);
  if (!PAY_TRANSITIONS[row.PAY_STATUS].includes(status)) {
    throw httpError(409, `Payment cannot go from ${row.PAY_STATUS} to ${status}${status === "Refunded" ? " (cancel the order to refund it)" : ""}`);
  }
  // every settled payment keeps a reference: the one given, or a generated one
  const prefix = { "Bank Transfer": "BT", Card: "CARD", "Cash on Delivery": "COD" }[row.PAY_METHOD];
  const ref = PAY_REF || (status === "Completed" ? `${prefix}-${req.params.orderId}` : null);
  await query(
    "UPDATE PAYMENT SET PAY_STATUS = ?, PAY_DATE = IF(? = 'Completed', COALESCE(PAY_DATE, NOW()), PAY_DATE), PAY_REF = COALESCE(?, PAY_REF) WHERE ORDER_ID = ?",
    [status, status, ref, req.params.orderId]);
  if (status === "Completed") {
    await query("UPDATE ORDERS SET ORD_STATUS = 'Paid' WHERE ORDER_ID = ? AND ORD_STATUS = 'Pending'", [req.params.orderId]);
  }
  res.json(await loadOrder(req.params.orderId));
}));

// ---------------- SHIPMENT ----------------
router.get("/shipments", ah(async (req, res) => {
  res.json(await query(`
    SELECT s.*, c.CAR_NAME, c.CAR_TRACK_URL, o.ORD_STATUS, cu.CUST_FNAME, cu.CUST_LNAME, a.ADDR_CITY
    FROM SHIPMENT s
    JOIN CARRIER c ON c.CARRIER_ID = s.CARRIER_ID
    JOIN ORDERS o ON o.ORDER_ID = s.ORDER_ID
    JOIN CUSTOMER cu ON cu.CUSTOMER_ID = o.CUSTOMER_ID
    JOIN ADDRESS a ON a.ADDRESS_ID = o.ADDRESS_ID
    ORDER BY s.SHIP_ID DESC`));
}));

router.post("/shipments", ah(async (req, res) => {
  const { ORDER_ID, CARRIER_ID, SHIP_TRACKING } = clean(
    req.body, ["ORDER_ID", "CARRIER_ID", "SHIP_TRACKING"], { required: ["ORDER_ID", "CARRIER_ID"] });
  const [order] = await query(
    "SELECT o.ORD_STATUS, p.PAY_METHOD, p.PAY_STATUS FROM ORDERS o JOIN PAYMENT p ON p.ORDER_ID = o.ORDER_ID WHERE o.ORDER_ID = ?",
    [ORDER_ID]);
  if (!order) throw httpError(404, "Order not found");
  if (order.ORD_STATUS === "Cancelled") throw httpError(409, "Cannot ship a cancelled order");
  if (order.ORD_STATUS === "Delivered") throw httpError(409, "This order is already delivered");
  // only cash-on-delivery orders may leave the warehouse unpaid
  if (order.PAY_METHOD !== "Cash on Delivery" && order.PAY_STATUS !== "Completed") {
    throw httpError(409, `${order.PAY_METHOD} orders must be paid before they are shipped`);
  }
  const [open] = await query(
    "SELECT SHIP_ID FROM SHIPMENT WHERE ORDER_ID = ? AND SHIP_STATUS IN ('Preparing','In Transit')", [ORDER_ID]);
  if (open) throw httpError(409, "This order already has a shipment on the way");
  const [carrier] = await query("SELECT 1 FROM CARRIER WHERE CARRIER_ID = ?", [CARRIER_ID]);
  if (!carrier) throw httpError(400, "Carrier does not exist");
  const tracking = SHIP_TRACKING || `LV${Date.now().toString().slice(-10)}`;
  await ensureUnique(query, "SHIPMENT", "SHIP_TRACKING", tracking, "Tracking number", "SHIP_ID");
  const result = await query(
    "INSERT INTO SHIPMENT (SHIP_TRACKING, SHIP_STATUS, ORDER_ID, CARRIER_ID) VALUES (?, 'In Transit', ?, ?)",
    [tracking, ORDER_ID, CARRIER_ID]);
  await query("UPDATE ORDERS SET ORD_STATUS = 'Shipped' WHERE ORDER_ID = ? AND ORD_STATUS IN ('Pending','Paid')", [ORDER_ID]);
  res.status(201).json({ SHIP_ID: result.insertId, SHIP_TRACKING: tracking });
}));

// A shipment only moves forward; Delivered and Returned are final.
const SHIP_TRANSITIONS = {
  Preparing: ["In Transit", "Returned"],
  "In Transit": ["Delivered", "Returned"],
  Delivered: [],
  Returned: [],
};

// Update shipment status. Delivered sets SHIP_DELIVERED, marks the order Delivered
// and settles a cash-on-delivery payment.
router.put("/shipments/:id", ah(async (req, res) => {
  req.params.id = idParam(req.params.id, "shipment");
  const status = req.body.SHIP_STATUS;
  if (!["Preparing", "In Transit", "Delivered", "Returned"].includes(status)) throw httpError(400, "Invalid shipment status");
  const [ship] = await query(
    "SELECT s.ORDER_ID, s.SHIP_STATUS, o.ORD_STATUS FROM SHIPMENT s JOIN ORDERS o ON o.ORDER_ID = s.ORDER_ID WHERE s.SHIP_ID = ?",
    [req.params.id]);
  if (!ship) throw httpError(404, "Shipment not found");
  if (ship.ORD_STATUS === "Cancelled") throw httpError(409, "The order of this shipment is cancelled");
  if (!SHIP_TRANSITIONS[ship.SHIP_STATUS].includes(status)) {
    throw httpError(409, `Shipment cannot go from ${ship.SHIP_STATUS} to ${status}`);
  }
  await query("UPDATE SHIPMENT SET SHIP_STATUS = ?, SHIP_DELIVERED = IF(? = 'Delivered', CURDATE(), NULL) WHERE SHIP_ID = ?",
    [status, status, req.params.id]);
  if (status === "Delivered") {
    await query("UPDATE ORDERS SET ORD_STATUS = 'Delivered' WHERE ORDER_ID = ? AND ORD_STATUS <> 'Cancelled'", [ship.ORDER_ID]);
    await query(
      "UPDATE PAYMENT SET PAY_STATUS = 'Completed', PAY_DATE = NOW(), PAY_REF = COALESCE(PAY_REF, CONCAT('COD-', ORDER_ID)) WHERE ORDER_ID = ? AND PAY_METHOD = 'Cash on Delivery' AND PAY_STATUS = 'Pending'",
      [ship.ORDER_ID]);
  }
  res.json({ ok: true });
}));

// ---------------- CARRIER ----------------
router.get("/carriers", ah(async (req, res) => {
  res.json(await query(`
    SELECT c.*, (SELECT COUNT(*) FROM SHIPMENT s WHERE s.CARRIER_ID = c.CARRIER_ID) AS SHIPMENT_COUNT
    FROM CARRIER c ORDER BY c.CARRIER_ID`));
}));

const CARRIER_REQUIRED = ["CAR_NAME", "CAR_SERVICE", "CAR_PHONE", "CAR_TRACK_URL", "CAR_RATE"];

router.post("/carriers", ah(async (req, res) => {
  const data = clean(req.body, CARRIER_COLS, { required: CARRIER_REQUIRED });
  await ensureUnique(query, "CARRIER", "CAR_NAME", data.CAR_NAME, "Carrier", "CARRIER_ID");
  const result = await query("INSERT INTO CARRIER SET ?", [data]);
  res.status(201).json({ CARRIER_ID: result.insertId, ...data });
}));

router.put("/carriers/:id", ah(async (req, res) => {
  const carrierId = idParam(req.params.id, "carrier");
  const data = clean(req.body, CARRIER_COLS, { required: CARRIER_REQUIRED, partial: true });
  if (!Object.keys(data).length) throw httpError(400, "Nothing to update");
  await ensureUnique(query, "CARRIER", "CAR_NAME", data.CAR_NAME, "Carrier", "CARRIER_ID", carrierId);
  await query("UPDATE CARRIER SET ? WHERE CARRIER_ID = ?", [data, carrierId]);
  res.json({ ok: true });
}));

router.delete("/carriers/:id", ah(async (req, res) => {
  const [{ n }] = await query("SELECT COUNT(*) AS n FROM SHIPMENT WHERE CARRIER_ID = ?", [req.params.id]);
  if (n > 0) throw httpError(409, "Carrier has shipments and cannot be deleted.");
  await query("DELETE FROM CARRIER WHERE CARRIER_ID = ?", [req.params.id]);
  res.json({ ok: true });
}));

module.exports = router;
