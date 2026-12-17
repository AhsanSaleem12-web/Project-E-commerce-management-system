// Cross-department consistency checks.
//  Part A — database rules: every number in Orders, Payments, Shipping, Inventory,
//           Finance and Reports must agree with the others.
//  Part B — live flow: a test customer orders through the API and we check each
//           department moved by exactly the right amount, then undo it by cancelling.
const fs = require("fs");
const path = require("path");
const { startClient } = require("./_client");

const results = [];
const near = (a, b) => Math.abs(Number(a) - Number(b)) < 0.005;
function check(area, name, ok, detail = "") {
  results.push({ area, name, ok, detail });
}

// Opening stock = the INVENTORY rows in seed.sql
function openingStock() {
  const sql = fs.readFileSync(path.join(__dirname, "..", "db", "seed.sql"), "utf8");
  const block = sql.slice(sql.indexOf("INSERT INTO INVENTORY"), sql.indexOf("INSERT INTO SUPPLIER"));
  const totals = {};
  for (const m of block.matchAll(/\((\d+),\s*(\d+),\s*(\d+),/g)) {
    const pid = Number(m[2]);
    totals[pid] = (totals[pid] || 0) + Number(m[3]);
  }
  return totals;
}

async function partA(api, pool) {
  const q = async (sql) => (await pool.query(sql))[0];

  // ---- Orders ----
  let bad = await q(`SELECT ORDER_ID, PRODUCT_ID FROM ORDER_ITEM
    WHERE ROUND(OI_QTY * OI_UNIT_PRICE - OI_DISCOUNT, 2) <> OI_LINE_TOTAL OR OI_DISCOUNT < 0 OR OI_DISCOUNT > OI_QTY * OI_UNIT_PRICE`);
  check("Orders", "Every line: qty × unit price − discount = line total", !bad.length, JSON.stringify(bad));

  bad = await q(`SELECT o.ORDER_ID, o.ORD_TOTAL, SUM(oi.OI_LINE_TOTAL) AS S FROM ORDERS o
    JOIN ORDER_ITEM oi ON oi.ORDER_ID = o.ORDER_ID GROUP BY o.ORDER_ID HAVING o.ORD_TOTAL <> S`);
  check("Orders", "Every order total = sum of its lines", !bad.length, JSON.stringify(bad));

  bad = await q(`SELECT o.ORDER_ID FROM ORDERS o LEFT JOIN ORDER_ITEM oi ON oi.ORDER_ID = o.ORDER_ID WHERE oi.ORDER_ID IS NULL`);
  check("Orders", "No order without items", !bad.length, JSON.stringify(bad));

  // ---- Payments / accounts ----
  bad = await q(`SELECT o.ORDER_ID FROM ORDERS o LEFT JOIN PAYMENT p ON p.ORDER_ID = o.ORDER_ID WHERE p.ORDER_ID IS NULL`);
  check("Accounts", "Every order has a payment record", !bad.length, JSON.stringify(bad));

  bad = await q(`SELECT o.ORDER_ID FROM ORDERS o JOIN PAYMENT p ON p.ORDER_ID = o.ORDER_ID WHERE p.PAY_AMOUNT <> o.ORD_TOTAL`);
  check("Accounts", "Payment amount = order total", !bad.length, JSON.stringify(bad));

  bad = await q(`SELECT o.ORDER_ID, o.ORD_STATUS, p.PAY_STATUS FROM ORDERS o JOIN PAYMENT p ON p.ORDER_ID = o.ORDER_ID WHERE
      (o.ORD_STATUS = 'Paid'      AND p.PAY_STATUS <> 'Completed')
   OR (o.ORD_STATUS = 'Delivered' AND p.PAY_STATUS <> 'Completed')
   OR (o.ORD_STATUS = 'Cancelled' AND p.PAY_STATUS NOT IN ('Refunded','Failed'))
   OR (o.ORD_STATUS = 'Pending'   AND p.PAY_STATUS = 'Completed')
   OR (o.ORD_STATUS <> 'Cancelled' AND p.PAY_STATUS = 'Refunded')`);
  check("Accounts", "Order status and payment status agree", !bad.length, JSON.stringify(bad));

  bad = await q(`SELECT ORDER_ID FROM PAYMENT WHERE PAY_STATUS IN ('Completed','Refunded') AND (PAY_DATE IS NULL OR PAY_REF IS NULL)`);
  check("Accounts", "Settled payments have a date and reference", !bad.length, JSON.stringify(bad));

  // ---- Shipping ----
  bad = await q(`SELECT o.ORDER_ID FROM ORDERS o WHERE o.ORD_STATUS IN ('Shipped','Delivered')
    AND NOT EXISTS (SELECT 1 FROM SHIPMENT s WHERE s.ORDER_ID = o.ORDER_ID)`);
  check("Shipping", "Shipped/delivered orders have a shipment", !bad.length, JSON.stringify(bad));

  bad = await q(`SELECT o.ORDER_ID FROM ORDERS o WHERE o.ORD_STATUS = 'Delivered'
    AND NOT EXISTS (SELECT 1 FROM SHIPMENT s WHERE s.ORDER_ID = o.ORDER_ID AND s.SHIP_STATUS = 'Delivered')`);
  check("Shipping", "Delivered orders have a delivered shipment", !bad.length, JSON.stringify(bad));

  bad = await q(`SELECT SHIP_ID FROM SHIPMENT WHERE (SHIP_STATUS = 'Delivered') <> (SHIP_DELIVERED IS NOT NULL)`);
  check("Shipping", "Delivery date set exactly when delivered", !bad.length, JSON.stringify(bad));

  // ---- Inventory ----
  const opening = openingStock();
  const soldRows = await q(`SELECT oi.PRODUCT_ID, SUM(oi.OI_QTY) AS Q FROM ORDER_ITEM oi
    JOIN ORDERS o ON o.ORDER_ID = oi.ORDER_ID WHERE o.ORD_STATUS <> 'Cancelled' GROUP BY oi.PRODUCT_ID`);
  const sold = Object.fromEntries(soldRows.map((r) => [r.PRODUCT_ID, Number(r.Q)]));
  const stockRows = await q(`SELECT p.PRODUCT_ID, p.PROD_SKU, COALESCE(SUM(i.INV_QTY),0) AS S FROM PRODUCT p
    LEFT JOIN INVENTORY i ON i.PRODUCT_ID = p.PRODUCT_ID GROUP BY p.PRODUCT_ID`);
  const mism = stockRows
    .filter((r) => opening[r.PRODUCT_ID] !== undefined)
    .filter((r) => Number(r.S) !== opening[r.PRODUCT_ID] - (sold[r.PRODUCT_ID] || 0))
    .map((r) => `${r.PROD_SKU}: stock ${r.S}, opening ${opening[r.PRODUCT_ID]} − sold ${sold[r.PRODUCT_ID] || 0}`);
  check("Inventory", "Stock = opening stock − units sold (cancelled returned)", !mism.length,
    mism.join("; ") + (mism.length ? " (expected only if stock was adjusted by hand on the Inventory page)" : ""));

  bad = await q(`SELECT * FROM INVENTORY WHERE INV_QTY < 0`);
  check("Inventory", "No negative stock", !bad.length);

  const products = await api.get("/products");
  const apiStock = Object.fromEntries(products.map((p) => [p.PRODUCT_ID, p.STOCK]));
  check("Inventory", "Storefront stock = sum of warehouse rows",
    stockRows.every((r) => apiStock[r.PRODUCT_ID] === Number(r.S)));

  bad = await q(`SELECT c.CART_ID FROM CART c JOIN CART_ITEM ci ON ci.CART_ID = c.CART_ID
    JOIN PRODUCT p ON p.PRODUCT_ID = ci.PRODUCT_ID WHERE c.CART_STATUS = 'active' AND p.PROD_STATUS <> 'active'`);
  check("Cart", "Open carts contain only active products", !bad.length, JSON.stringify(bad));

  bad = await q(`SELECT CUSTOMER_ID, COUNT(*) N FROM CART WHERE CART_STATUS = 'active' GROUP BY CUSTOMER_ID HAVING N > 1`);
  check("Cart", "At most one open cart per customer", !bad.length, JSON.stringify(bad));

  // ---- Finance ----
  const fin = await api.get("/reports/finance");
  const [[raw]] = await pool.query(`SELECT
      (SELECT COALESCE(SUM(ORD_TOTAL),0) FROM ORDERS WHERE ORD_STATUS <> 'Cancelled') AS NET,
      (SELECT COALESCE(SUM(PAY_AMOUNT),0) FROM PAYMENT WHERE PAY_STATUS = 'Completed') AS PAID,
      (SELECT COALESCE(SUM(PAY_AMOUNT),0) FROM PAYMENT WHERE PAY_STATUS = 'Refunded') AS REF`);
  const s = fin.sales;
  const a = fin.accounts;
  check("Finance", "Net sales = sum of non-cancelled order totals", near(s.NET_SALES, raw.NET) && near(s.ORDER_TOTALS, raw.NET), `${s.NET_SALES} vs ${raw.NET}`);
  check("Finance", "Gross sales − discounts = net sales", near(s.GROSS_SALES - s.DISCOUNTS, s.NET_SALES));
  check("Finance", "Collected + receivable + failed = net sales", near(a.COLLECTED + a.RECEIVABLE + a.FAILED_OPEN, s.NET_SALES),
    `${a.COLLECTED} + ${a.RECEIVABLE} + ${a.FAILED_OPEN} vs ${s.NET_SALES}`);
  check("Finance", "Collected / refunded match PAYMENT table", near(a.COLLECTED, raw.PAID) && near(a.REFUNDED, raw.REF));

  // COGS recomputed in JS from supplier costs
  const links = await api.get("/product-suppliers");
  // unit cost = preferred supplier's cost, otherwise the cheapest supplier
  const cost = {};
  const byProduct = {};
  for (const l of links) (byProduct[l.PRODUCT_ID] ||= []).push(l);
  for (const [pid, list] of Object.entries(byProduct)) {
    const preferred = list.find((l) => l.PS_PREFERRED);
    cost[pid] = preferred ? preferred.PS_COST : Math.min(...list.map((l) => l.PS_COST));
  }
  const cogs = Object.entries(sold).reduce((t, [pid, qty]) => t + qty * (cost[pid] || 0), 0);
  check("Finance", "COGS = units sold × supplier cost", near(s.COGS, cogs), `${s.COGS} vs ${cogs}`);
  check("Finance", "Gross profit = net sales − COGS", near(s.GROSS_PROFIT, s.NET_SALES - s.COGS));
  check("Finance", "Profit by product adds up to gross profit",
    near(fin.byProduct.reduce((t, p) => t + p.PROFIT, 0), s.GROSS_PROFIT));
  const stockCost = stockRows.reduce((t, r) => t + Number(r.S) * (cost[r.PRODUCT_ID] || 0), 0);
  check("Finance", "Inventory value at cost = stock × supplier cost", near(fin.stock.VALUE_AT_COST, stockCost), `${fin.stock.VALUE_AT_COST} vs ${stockCost}`);

  // ---- Reports / dashboard / customers ----
  const sum = await api.get("/reports/summary");
  check("Reports", "Dashboard revenue = finance net sales", near(sum.totals.REVENUE, s.NET_SALES));
  check("Reports", "Revenue by category adds up to net sales", near(sum.byCategory.reduce((t, c) => t + c.REVENUE, 0), s.NET_SALES));
  check("Reports", "Dashboard units in stock = inventory total", sum.totals.UNITS_IN_STOCK === stockRows.reduce((t, r) => t + Number(r.S), 0));
  const customers = await api.get("/customers");
  check("Customers", "Customers' total spent adds up to net sales", near(customers.reduce((t, c) => t + c.TOTAL_SPENT, 0), s.NET_SALES));
  check("Customers", "Customers' order counts add up to all orders", customers.reduce((t, c) => t + c.ORDER_COUNT, 0) === sum.totals.ORDER_COUNT);

  const reviews = await api.get("/reviews");
  const ratings = {};
  for (const r of reviews) (ratings[r.PRODUCT_ID] ||= []).push(r.REV_RATING);
  check("Reviews", "Product average rating matches its reviews", products.every((p) => {
    const list = ratings[p.PRODUCT_ID] || [];
    if (!list.length) return p.AVG_RATING === null && p.REVIEW_COUNT === 0;
    return p.REVIEW_COUNT === list.length && near(p.AVG_RATING, Math.round((list.reduce((x, y) => x + y, 0) / list.length) * 10) / 10);
  }));
}

async function partB(api) {
  const TEST = "Part B";
  const snap = async (pid) => {
    const [prod, fin, sum] = await Promise.all([api.get(`/products/${pid}`), api.get("/reports/finance"), api.get("/reports/summary")]);
    return { stock: prod.STOCK, net: fin.sales.NET_SALES, col: fin.accounts.COLLECTED, rec: fin.accounts.RECEIVABLE, ref: fin.accounts.REFUNDED, units: fin.sales.UNITS_SOLD, orders: sum.totals.ORDER_COUNT };
  };

  // test customer (created once, reused on later runs)
  let cust;
  try {
    cust = await api.post("/customers/login", { CUST_EMAIL: "qa.tester@demo.pk" });
  } catch {
    cust = await api.post("/customers", { CUST_FNAME: "QA", CUST_LNAME: "Tester", CUST_EMAIL: "qa.tester@demo.pk", CUST_PHONE: "+92 300 000 0000" });
  }
  const id = cust.CUSTOMER_ID;
  let addr = (await api.get(`/customers/${id}/addresses`))[0];
  if (!addr) addr = await api.post(`/customers/${id}/addresses`, { ADDR_LINE1: "1 Test Street, Model Town", ADDR_CITY: "Lahore", ADDR_POSTAL: "54700", ADDR_TYPE: "Shipping" });

  const PID = 24; // NAVY GRENADINE tie
  const QTY = 2;
  const product = await api.get(`/products/${PID}`);

  // guard rails
  let blocked = false;
  try { await api.post(`/customers/${id}/cart/items`, { PRODUCT_ID: PID, CI_QTY: product.STOCK + 1 }); } catch { blocked = true; }
  check(TEST, "Cannot add more than stock to the cart", blocked);
  blocked = false;
  try { await api.post(`/customers/${id}/cart/items`, { PRODUCT_ID: 11, CI_QTY: 1 }); } catch { blocked = true; }
  check(TEST, "Cannot add a draft product to the cart", blocked);
  blocked = false;
  try { await api.put(`/customers/${id}/cart/coupon`, { CART_COUPON: "FAKE50" }); } catch { blocked = true; }
  check(TEST, "Invalid coupon is rejected", blocked);

  const s0 = await snap(PID);

  // add to cart — must not change stock or money
  await api.post(`/customers/${id}/cart/items`, { PRODUCT_ID: PID, CI_QTY: QTY });
  const cart = await api.put(`/customers/${id}/cart/coupon`, { CART_COUPON: "SALON15" });
  const gross = Math.round(product.PROD_PRICE * 100) * QTY;
  const expect = (gross - Math.round(gross * 0.15)) / 100;
  const s1 = await snap(PID);
  check(TEST, "Cart shows correct total with 15% coupon", near(cart.TOTAL, expect), `${cart.TOTAL} vs ${expect}`);
  check(TEST, "Adding to cart does not change stock or revenue", s1.stock === s0.stock && near(s1.net, s0.net));

  // checkout (cash on delivery)
  const order = await api.post("/orders", { CUSTOMER_ID: id, ADDRESS_ID: addr.ADDRESS_ID, PAY_METHOD: "Cash on Delivery" });
  const s2 = await snap(PID);
  check(TEST, "Checkout saves the same total the cart showed", near(order.ORD_TOTAL, expect));
  check(TEST, "Checkout: stock goes down by quantity", s2.stock === s0.stock - QTY, `${s0.stock} → ${s2.stock}`);
  check(TEST, "Checkout: net sales up by order total", near(s2.net - s0.net, expect));
  check(TEST, "Checkout: receivable up by order total (COD unpaid)", near(s2.rec - s0.rec, expect) && near(s2.col, s0.col));
  check(TEST, "Checkout: units sold and order count go up", s2.units === s0.units + QTY && s2.orders === s0.orders + 1);
  check(TEST, "Checkout: cart is emptied", (await api.get(`/customers/${id}/cart`)).items.length === 0);

  // ship + deliver — COD cash is collected
  const ship = await api.post("/shipments", { ORDER_ID: order.ORDER_ID, CARRIER_ID: 1 });
  check(TEST, "Shipping marks the order Shipped", (await api.get(`/orders/${order.ORDER_ID}`)).ORD_STATUS === "Shipped");
  await api.put(`/shipments/${ship.SHIP_ID}`, { SHIP_STATUS: "Delivered" });
  const s3 = await snap(PID);
  const delivered = await api.get(`/orders/${order.ORDER_ID}`);
  check(TEST, "Delivery: order Delivered and payment Completed", delivered.ORD_STATUS === "Delivered" && delivered.payment.PAY_STATUS === "Completed");
  check(TEST, "Delivery: money moves from receivable to collected", near(s3.col - s2.col, expect) && near(s2.rec - s3.rec, expect));

  // cancel (return) — undoes everything, money becomes a refund
  await api.put(`/orders/${order.ORDER_ID}/status`, { ORD_STATUS: "Cancelled" });
  const s4 = await snap(PID);
  check(TEST, "Cancel: stock returned", s4.stock === s0.stock);
  check(TEST, "Cancel: net sales and collected back to before", near(s4.net, s0.net) && near(s4.col, s0.col) && near(s4.rec, s0.rec));
  check(TEST, "Cancel: refund recorded", near(s4.ref - s0.ref, expect));
  blocked = false;
  try { await api.put(`/payments/${order.ORDER_ID}`, { PAY_STATUS: "Completed" }); } catch { blocked = true; }
  check(TEST, "Payment of a cancelled order cannot be changed", blocked);
}

// Part C — data entry rules: bad input must be refused at every entry point,
// messy-but-valid input must be stored cleanly formatted, and the database
// must refuse bad rows even when the API is bypassed.
async function partC(api, pool) {
  const AREA = "Validation";
  const q = async (sql, p = []) => (await pool.query(sql, p))[0];
  const one = async (sql, p = []) => (await q(sql, p))[0];

  async function rejects(name, fn) {
    try {
      await fn();
      check(AREA, `Rejects ${name}`, false, "was accepted");
    } catch (e) {
      check(AREA, `Rejects ${name}`, e.status === 400 || e.status === 409 || e.status === 404, `${e.message}`);
    }
  }

  // nothing that is refused may leave a row behind
  const TABLES = ["CUSTOMER", "ADDRESS", "CATEGORY", "PRODUCT", "REVIEW", "ORDERS", "PAYMENT", "SHIPMENT", "CARRIER", "WAREHOUSE", "SUPPLIER", "PRODUCT_SUPPLIER", "CART_ITEM", "INVENTORY"];
  const snapshot = async () => {
    const out = {};
    for (const t of TABLES) out[t] = (await one(`SELECT COUNT(*) AS n FROM ${t}`)).n;
    out.STOCK = Number((await one("SELECT COALESCE(SUM(INV_QTY),0) AS n FROM INVENTORY")).n);
    out.PAY = JSON.stringify(await q("SELECT ORDER_ID, PAY_STATUS FROM PAYMENT ORDER BY ORDER_ID"));
    out.SHIP = JSON.stringify(await q("SELECT SHIP_ID, SHIP_STATUS FROM SHIPMENT ORDER BY SHIP_ID"));
    out.ORD = JSON.stringify(await q("SELECT ORDER_ID, ORD_STATUS FROM ORDERS ORDER BY ORDER_ID"));
    return out;
  };
  const before = await snapshot();

  const goodCustomer = { CUST_FNAME: "Ali", CUST_LNAME: "Raza", CUST_EMAIL: "ali.raza.test@demo.pk", CUST_PHONE: "03001234567" };
  const goodProduct = { PROD_NAME: "Test Product Name", PROD_SKU: "LV-TST-001", PROD_DESC: "A perfectly fine description.", PROD_PRICE: 1000, PROD_STATUS: "draft", CATEGORY_ID: 1 };

  // customers
  await rejects("a first name with numbers", () => api.post("/customers", { ...goodCustomer, CUST_FNAME: "Ali3" }));
  await rejects("a last name with symbols", () => api.post("/customers", { ...goodCustomer, CUST_LNAME: "R@za" }));
  await rejects("an HTML tag as a name", () => api.post("/customers", { ...goodCustomer, CUST_FNAME: "<b>Ali</b>" }));
  await rejects("a one-letter name", () => api.post("/customers", { ...goodCustomer, CUST_FNAME: "A" }));
  await rejects("an email without a domain", () => api.post("/customers", { ...goodCustomer, CUST_EMAIL: "ali@" }));
  await rejects("an email with spaces", () => api.post("/customers", { ...goodCustomer, CUST_EMAIL: "ali raza@demo.pk" }));
  await rejects("a too-short phone number", () => api.post("/customers", { ...goodCustomer, CUST_PHONE: "12345" }));
  await rejects("a landline as mobile number", () => api.post("/customers", { ...goodCustomer, CUST_PHONE: "042 3575 1200" }));
  await rejects("letters in a phone number", () => api.post("/customers", { ...goodCustomer, CUST_PHONE: "0300ABC4567" }));
  await rejects("a missing phone number", () => api.post("/customers", { ...goodCustomer, CUST_PHONE: "" }));
  await rejects("a duplicate email (different case)", () => api.post("/customers", { ...goodCustomer, CUST_EMAIL: "JAHANGIR.TAREEN@estate.pk" }));
  await rejects("sign-in with a malformed email", () => api.post("/customers/login", { CUST_EMAIL: "not-an-email" }));
  await rejects("changing an email to another customer's", () => api.put("/customers/1", { CUST_EMAIL: "jahangir.tareen@estate.pk" }));

  // addresses
  const addr = { ADDR_LINE1: "12 Mall Road", ADDR_CITY: "Lahore", ADDR_POSTAL: "54000", ADDR_TYPE: "Shipping" };
  await rejects("a 4-digit postal code", () => api.post("/customers/1/addresses", { ...addr, ADDR_POSTAL: "5400" }));
  await rejects("letters in a postal code", () => api.post("/customers/1/addresses", { ...addr, ADDR_POSTAL: "ABCDE" }));
  await rejects("an unknown city", () => api.post("/customers/1/addresses", { ...addr, ADDR_CITY: "Atlantis" }));
  await rejects("a street address of only numbers", () => api.post("/customers/1/addresses", { ...addr, ADDR_LINE1: "12345" }));
  await rejects("a province that does not match the city", () => api.post("/customers/1/addresses", { ...addr, ADDR_STATE: "Sindh" }));
  await rejects("an unknown address type", () => api.post("/customers/1/addresses", { ...addr, ADDR_TYPE: "Office" }));

  // categories
  await rejects("a category name with numbers", () => api.post("/categories", { CAT_NAME: "Watches 2", CAT_DESC: "Another set of watches." }));
  await rejects("a too-short category description", () => api.post("/categories", { CAT_NAME: "Belts", CAT_DESC: "short" }));
  await rejects("a slug with spaces and symbols", () => api.post("/categories", { CAT_NAME: "Belts", CAT_DESC: "Leather belts and buckles.", CAT_SLUG: "Bad Slug!" }));
  await rejects("a duplicate category name", () => api.post("/categories", { CAT_NAME: "WATCHES", CAT_DESC: "Duplicate of an existing one." }));

  // products
  await rejects("a badly formatted SKU", () => api.post("/products", { ...goodProduct, PROD_SKU: "abc" }));
  await rejects("a negative price", () => api.post("/products", { ...goodProduct, PROD_PRICE: -5 }));
  await rejects("a zero price", () => api.post("/products", { ...goodProduct, PROD_PRICE: 0 }));
  await rejects("a price with 3 decimals", () => api.post("/products", { ...goodProduct, PROD_PRICE: 12.345 }));
  await rejects("a price that is text", () => api.post("/products", { ...goodProduct, PROD_PRICE: "cheap" }));
  await rejects("a product name of symbols", () => api.post("/products", { ...goodProduct, PROD_NAME: "!!!***" }));
  await rejects("a description with HTML", () => api.post("/products", { ...goodProduct, PROD_DESC: "<script>alert(1)</script> nice" }));
  await rejects("a category that does not exist", () => api.post("/products", { ...goodProduct, CATEGORY_ID: 999 }));
  await rejects("a duplicate SKU", () => api.post("/products", { ...goodProduct, PROD_SKU: "LV-WAT-001" }));
  await rejects("an unknown product status", () => api.post("/products", { ...goodProduct, PROD_STATUS: "sold" }));
  await rejects("blanking a product name", () => api.put("/products/1", { PROD_NAME: "" }));
  await rejects("a non-numeric id in the URL", () => api.put("/products/abc", { PROD_PRICE: 10 }));

  // reviews
  await rejects("a 6-star rating", () => api.post("/products/2/reviews", { CUSTOMER_ID: 1, REV_RATING: 6, REV_TITLE: "Great" }));
  await rejects("a 0-star rating", () => api.post("/products/2/reviews", { CUSTOMER_ID: 1, REV_RATING: 0, REV_TITLE: "Great" }));
  await rejects("a review title under 3 characters", () => api.post("/products/2/reviews", { CUSTOMER_ID: 1, REV_RATING: 4, REV_TITLE: "ok" }));
  await rejects("a review body with HTML", () => api.post("/products/2/reviews", { CUSTOMER_ID: 1, REV_RATING: 4, REV_TITLE: "Nice", REV_BODY: "<b>loved it</b> very much" }));
  await rejects("a second review of the same product", () => api.post("/products/1/reviews", { CUSTOMER_ID: 1, REV_RATING: 3, REV_TITLE: "Again" }));

  // cart
  await rejects("a cart quantity of 0", () => api.post("/customers/1/cart/items", { PRODUCT_ID: 15, CI_QTY: 0 }));
  await rejects("a cart quantity over 99", () => api.post("/customers/1/cart/items", { PRODUCT_ID: 15, CI_QTY: 100 }));
  await rejects("a fractional cart quantity", () => api.post("/customers/1/cart/items", { PRODUCT_ID: 15, CI_QTY: 1.5 }));
  await rejects("a cart note with HTML", () => api.post("/customers/1/cart/items", { PRODUCT_ID: 15, CI_QTY: 1, CI_NOTES: "<i>wrap</i>" }));
  await rejects("a coupon with spaces and symbols", () => api.put("/customers/1/cart/coupon", { CART_COUPON: "BAD CODE!" }));

  // orders / payments / shipments
  const billing = await one("SELECT ADDRESS_ID, CUSTOMER_ID FROM ADDRESS WHERE ADDR_TYPE = 'Billing' LIMIT 1");
  await rejects("an unknown payment method", () => api.post("/orders", { CUSTOMER_ID: 1, ADDRESS_ID: 1, PAY_METHOD: "Bitcoin" }));
  await rejects("an order note with HTML", () => api.post("/orders", { CUSTOMER_ID: 1, ADDRESS_ID: 1, PAY_METHOD: "Card", ORD_NOTES: "<b>fast</b>" }));
  if (billing) await rejects("delivering to a Billing address", () => api.post("/orders", { CUSTOMER_ID: billing.CUSTOMER_ID, ADDRESS_ID: billing.ADDRESS_ID, PAY_METHOD: "Card" }));
  await rejects("someone else's address", () => api.post("/orders", { CUSTOMER_ID: 1, ADDRESS_ID: 2, PAY_METHOD: "Card" }));

  const delivered = await one("SELECT o.ORDER_ID FROM ORDERS o WHERE o.ORD_STATUS = 'Delivered' LIMIT 1");
  const open = await one("SELECT o.ORDER_ID FROM ORDERS o WHERE o.ORD_STATUS IN ('Pending','Paid') LIMIT 1");
  const unpaidBank = await one(`SELECT o.ORDER_ID FROM ORDERS o JOIN PAYMENT p ON p.ORDER_ID = o.ORDER_ID
    WHERE p.PAY_METHOD = 'Bank Transfer' AND p.PAY_STATUS = 'Pending' AND o.ORD_STATUS = 'Pending' LIMIT 1`);
  const inTransit = await one("SELECT SHIP_ID, ORDER_ID FROM SHIPMENT WHERE SHIP_STATUS = 'In Transit' LIMIT 1");
  const doneShip = await one("SELECT SHIP_ID FROM SHIPMENT WHERE SHIP_STATUS = 'Delivered' LIMIT 1");

  if (open) await rejects("setting an order to Delivered by hand", () => api.put(`/orders/${open.ORDER_ID}/status`, { ORD_STATUS: "Delivered" }));
  if (open) await rejects("setting an order to Paid by hand", () => api.put(`/orders/${open.ORDER_ID}/status`, { ORD_STATUS: "Paid" }));
  if (delivered) await rejects("moving a completed payment back to Pending", () => api.put(`/payments/${delivered.ORDER_ID}`, { PAY_STATUS: "Pending" }));
  if (delivered) await rejects("refunding without cancelling", () => api.put(`/payments/${delivered.ORDER_ID}`, { PAY_STATUS: "Refunded" }));
  if (open) await rejects("a payment reference with symbols", () => api.put(`/payments/${open.ORDER_ID}`, { PAY_STATUS: "Failed", PAY_REF: "ref #1!" }));
  if (unpaidBank) await rejects("shipping an unpaid bank-transfer order", () => api.post("/shipments", { ORDER_ID: unpaidBank.ORDER_ID, CARRIER_ID: 1 }));
  if (inTransit) await rejects("a second shipment while one is on the way", () => api.post("/shipments", { ORDER_ID: inTransit.ORDER_ID, CARRIER_ID: 1 }));
  if (delivered) await rejects("shipping a delivered order again", () => api.post("/shipments", { ORDER_ID: delivered.ORDER_ID, CARRIER_ID: 1 }));
  if (open) await rejects("a too-short tracking number", () => api.post("/shipments", { ORDER_ID: open.ORDER_ID, CARRIER_ID: 1, SHIP_TRACKING: "ab" }));
  if (doneShip) await rejects("moving a delivered shipment back to In Transit", () => api.put(`/shipments/${doneShip.SHIP_ID}`, { SHIP_STATUS: "In Transit" }));

  // carriers
  const carrier = { CAR_NAME: "Test Courier", CAR_SERVICE: "Express", CAR_PHONE: "+92 21 111 000 111", CAR_TRACK_URL: "https://track.example.com/", CAR_RATE: 300 };
  await rejects("a tracking URL that is not http(s)", () => api.post("/carriers", { ...carrier, CAR_TRACK_URL: "ftp://x" }));
  await rejects("a carrier phone with letters", () => api.post("/carriers", { ...carrier, CAR_PHONE: "call us" }));
  await rejects("a negative carrier rate", () => api.post("/carriers", { ...carrier, CAR_RATE: -1 }));
  await rejects("a duplicate carrier name", () => api.post("/carriers", { ...carrier, CAR_NAME: "tcs" }));

  // warehouses / inventory
  const wh = { WH_NAME: "Test Depot", WH_CITY: "Quetta", WH_PHONE: "+92 81 2000 000", WH_CAPACITY: 100, WH_MANAGER: "Sana Khan" };
  await rejects("a warehouse city with numbers", () => api.post("/warehouses", { ...wh, WH_CITY: "Karachi1" }));
  await rejects("a manager name with numbers", () => api.post("/warehouses", { ...wh, WH_MANAGER: "Ali 2" }));
  await rejects("a warehouse capacity of 0", () => api.post("/warehouses", { ...wh, WH_CAPACITY: 0 }));
  await rejects("capacity below the stock already stored", () => api.put("/warehouses/1", { WH_CAPACITY: 10 }));
  await rejects("a negative stock quantity", () => api.put("/inventory/1/1", { INV_QTY: -1 }));
  await rejects("a fractional stock quantity", () => api.put("/inventory/1/1", { INV_QTY: 1.5 }));
  await rejects("a bin code with spaces", () => api.put("/inventory/1/1", { INV_BIN: "a b" }));
  await rejects("stock above warehouse capacity", () => api.put("/inventory/2/1", { INV_QTY: 99999 }));

  // suppliers
  const sup = { SUP_NAME: "Test Supplier", SUP_CONTACT: "Omar Farooq", SUP_EMAIL: "omar@supplier.pk", SUP_PHONE: "+92 42 1234 5678", SUP_COUNTRY: "Pakistan" };
  await rejects("a supplier email without a dot-domain", () => api.post("/suppliers", { ...sup, SUP_EMAIL: "x@y" }));
  await rejects("a contact person with numbers", () => api.post("/suppliers", { ...sup, SUP_CONTACT: "John 5" }));
  await rejects("a country of digits", () => api.post("/suppliers", { ...sup, SUP_COUNTRY: "123" }));
  await rejects("a supplier phone that is too short", () => api.post("/suppliers", { ...sup, SUP_PHONE: "12" }));
  await rejects("a supplier cost above the selling price", () => api.post("/product-suppliers", { PRODUCT_ID: 15, SUPPLIER_ID: 2, PS_COST: 20000, PS_LEAD_DAYS: 10, PS_MIN_ORDER: 5 }));
  await rejects("lead time over a year", () => api.post("/product-suppliers", { PRODUCT_ID: 15, SUPPLIER_ID: 2, PS_COST: 5000, PS_LEAD_DAYS: 400, PS_MIN_ORDER: 5 }));
  await rejects("a minimum order of 0", () => api.post("/product-suppliers", { PRODUCT_ID: 15, SUPPLIER_ID: 2, PS_COST: 5000, PS_LEAD_DAYS: 10, PS_MIN_ORDER: 0 }));

  const after = await snapshot();
  const changed = Object.keys(before).filter((k) => before[k] !== after[k]);
  check(AREA, "Refused requests left no data behind", !changed.length, changed.join(", "));

  // messy-but-valid input is stored cleanly
  const qa = await api.post("/customers/login", { CUST_EMAIL: "qa.tester@demo.pk" });
  const cleaned = await api.put(`/customers/${qa.CUSTOMER_ID}`, {
    CUST_FNAME: "  quality   ", CUST_LNAME: "tester", CUST_EMAIL: "  QA.Tester@Demo.PK ", CUST_PHONE: "0300-000 0000",
  });
  check(AREA, "Names are trimmed and capitalised", cleaned.CUST_FNAME === "Quality" && cleaned.CUST_LNAME === "Tester", `${cleaned.CUST_FNAME} ${cleaned.CUST_LNAME}`);
  check(AREA, "Emails are trimmed and lower-cased", cleaned.CUST_EMAIL === "qa.tester@demo.pk", cleaned.CUST_EMAIL);
  check(AREA, "Mobile numbers are stored as +92 3XX XXX XXXX", cleaned.CUST_PHONE === "+92 300 000 0000", cleaned.CUST_PHONE);
  const qaAddr = (await api.get(`/customers/${qa.CUSTOMER_ID}/addresses`))[0];
  check(AREA, "Province is filled in from the city", qaAddr && qaAddr.ADDR_CITY === "Lahore" && qaAddr.ADDR_STATE === "Punjab");

  // the database's own constraints, bypassing the API
  async function dbRejects(name, constraint, sql, params) {
    try {
      await pool.query(sql, params);
      check("Database", `Refuses ${name}`, false, "row was stored");
    } catch (e) {
      check("Database", `Refuses ${name}`, e.code === "ER_CHECK_CONSTRAINT_VIOLATED" && e.sqlMessage.includes(constraint), e.sqlMessage);
    }
  }
  await dbRejects("a name with digits", "chk_cust_fname", "INSERT INTO CUSTOMER (CUST_FNAME, CUST_LNAME, CUST_EMAIL) VALUES ('Ali2','Raza','db1@demo.pk')");
  await dbRejects("an upper-case/malformed email", "chk_cust_email", "INSERT INTO CUSTOMER (CUST_FNAME, CUST_LNAME, CUST_EMAIL) VALUES ('Ali','Raza','DB2@demo')");
  await dbRejects("an unformatted phone", "chk_cust_phone", "INSERT INTO CUSTOMER (CUST_FNAME, CUST_LNAME, CUST_EMAIL, CUST_PHONE) VALUES ('Ali','Raza','db3@demo.pk','03001234567')");
  await dbRejects("a bad postal code", "chk_addr_postal", "INSERT INTO ADDRESS (ADDR_LINE1, ADDR_CITY, ADDR_POSTAL, CUSTOMER_ID) VALUES ('1 Mall Road','Lahore','54A00',1)");
  await dbRejects("a bad SKU", "chk_prod_sku", "INSERT INTO PRODUCT (PROD_NAME, PROD_SKU, PROD_PRICE, CATEGORY_ID) VALUES ('Db Test','sku1',10,1)");
  await dbRejects("a zero price", "chk_prod_price", "INSERT INTO PRODUCT (PROD_NAME, PROD_SKU, PROD_PRICE, CATEGORY_ID) VALUES ('Db Test','LV-DBT-001',0,1)");
  await dbRejects("negative stock", "chk_inv_qty", "UPDATE INVENTORY SET INV_QTY = -1 WHERE WAREHOUSE_ID = 1 AND PRODUCT_ID = 1");
  await dbRejects("a 6-star review", "chk_rev_rating", "INSERT INTO REVIEW (REV_RATING, CUSTOMER_ID, PRODUCT_ID) VALUES (6,2,2)");
  await dbRejects("an order line whose math is wrong", "chk_oi_math", "UPDATE ORDER_ITEM SET OI_LINE_TOTAL = OI_LINE_TOTAL + 1 LIMIT 1");
  await dbRejects("a delivered shipment without a delivery date", "chk_ship_delivered", "UPDATE SHIPMENT SET SHIP_DELIVERED = NULL WHERE SHIP_STATUS = 'Delivered' LIMIT 1");
  await dbRejects("a completed payment without a reference", "chk_pay_settled", "UPDATE PAYMENT SET PAY_REF = NULL WHERE PAY_STATUS = 'Completed' LIMIT 1");
}

async function main() {
  const { api, close, pool } = await startClient();
  try {
    await partB(api); // live flow first, so Part A also re-checks the data it created
    await partC(api, pool);
    await partA(api, pool);
  } finally {
    await close();
  }

  let area = "";
  for (const r of results) {
    if (r.area !== area) {
      area = r.area;
      console.log(`\n${area}`);
    }
    console.log(`  ${r.ok ? "PASS" : "FAIL"}  ${r.name}${!r.ok && r.detail ? `\n        ${r.detail}` : ""}`);
  }
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} checks passed.`);
  if (failed) process.exit(1);
}

main().catch((err) => {
  console.error("Verify failed to run:", err.message);
  process.exit(1);
});
