// WAREHOUSE, INVENTORY, SUPPLIER and PRODUCT_SUPPLIER endpoints
const router = require("express").Router();
const { query } = require("../db");
const { ah, httpError, ensureUnique, idParam } = require("../helpers");
const { clean } = require("../validate");

function fieldError(col, message, status = 400) {
  const err = httpError(status, message);
  err.fields = { [col]: message };
  return err;
}

async function warehouseUnits(warehouseId) {
  const [{ n }] = await query("SELECT COALESCE(SUM(INV_QTY), 0) AS n FROM INVENTORY WHERE WAREHOUSE_ID = ?", [warehouseId]);
  return Number(n);
}

// A warehouse can never hold more units than its capacity
async function checkCapacity(warehouseId, capacity, newQty, oldQty) {
  if (!capacity) return;
  const after = (await warehouseUnits(warehouseId)) - oldQty + newQty;
  if (after > capacity) {
    throw fieldError("INV_QTY", `That would put ${after} units in a warehouse with capacity ${capacity} (${capacity - (after - newQty)} free)`);
  }
}

const WAREHOUSE_COLS = ["WH_NAME", "WH_CITY", "WH_PHONE", "WH_CAPACITY", "WH_MANAGER"];
const INVENTORY_COLS = ["INV_QTY", "INV_REORDER_LVL", "INV_BIN", "INV_LAST_COUNT"];
const SUPPLIER_COLS = ["SUP_NAME", "SUP_CONTACT", "SUP_EMAIL", "SUP_PHONE", "SUP_COUNTRY"];
const PS_COLS = ["PS_COST", "PS_LEAD_DAYS", "PS_MIN_ORDER", "PS_PREFERRED"];

// ---------------- WAREHOUSE ----------------
router.get("/warehouses", ah(async (req, res) => {
  res.json(await query(`
    SELECT w.*, COALESCE((SELECT SUM(i.INV_QTY) FROM INVENTORY i WHERE i.WAREHOUSE_ID = w.WAREHOUSE_ID), 0) AS UNITS
    FROM WAREHOUSE w ORDER BY w.WAREHOUSE_ID`));
}));

router.post("/warehouses", ah(async (req, res) => {
  const data = clean(req.body, WAREHOUSE_COLS, { required: WAREHOUSE_COLS });
  await ensureUnique(query, "WAREHOUSE", "WH_NAME", data.WH_NAME, "Warehouse", "WAREHOUSE_ID");
  const result = await query("INSERT INTO WAREHOUSE SET ?", [data]);
  res.status(201).json({ WAREHOUSE_ID: result.insertId, ...data });
}));

router.put("/warehouses/:id", ah(async (req, res) => {
  const whId = idParam(req.params.id, "warehouse");
  const data = clean(req.body, WAREHOUSE_COLS, { required: WAREHOUSE_COLS, partial: true });
  if (!Object.keys(data).length) throw httpError(400, "Nothing to update");
  await ensureUnique(query, "WAREHOUSE", "WH_NAME", data.WH_NAME, "Warehouse", "WAREHOUSE_ID", whId);
  if (data.WH_CAPACITY !== undefined) {
    const units = await warehouseUnits(whId);
    if (data.WH_CAPACITY < units) throw fieldError("WH_CAPACITY", `Capacity cannot be below the ${units} units already stored`);
  }
  await query("UPDATE WAREHOUSE SET ? WHERE WAREHOUSE_ID = ?", [data, whId]);
  res.json({ ok: true });
}));

router.delete("/warehouses/:id", ah(async (req, res) => {
  const [{ n }] = await query("SELECT COALESCE(SUM(INV_QTY), 0) AS n FROM INVENTORY WHERE WAREHOUSE_ID = ?", [req.params.id]);
  if (n > 0) throw httpError(409, "Warehouse still holds stock.");
  await query("DELETE FROM WAREHOUSE WHERE WAREHOUSE_ID = ?", [req.params.id]);
  res.json({ ok: true });
}));

// ---------------- INVENTORY ----------------
router.get("/inventory", ah(async (req, res) => {
  res.json(await query(`
    SELECT i.*, w.WH_NAME, w.WH_CITY, p.PROD_NAME, p.PROD_SKU, c.CAT_NAME
    FROM INVENTORY i
    JOIN WAREHOUSE w ON w.WAREHOUSE_ID = i.WAREHOUSE_ID
    JOIN PRODUCT p ON p.PRODUCT_ID = i.PRODUCT_ID
    JOIN CATEGORY c ON c.CATEGORY_ID = p.CATEGORY_ID
    ORDER BY p.PRODUCT_ID, w.WAREHOUSE_ID`));
}));

const today = () => new Date().toISOString().slice(0, 10);

// Add a product to a warehouse
router.post("/inventory", ah(async (req, res) => {
  const ids = clean(req.body, ["WAREHOUSE_ID", "PRODUCT_ID"], { required: ["WAREHOUSE_ID", "PRODUCT_ID"] });
  const data = {
    ...ids,
    INV_LAST_COUNT: today(),
    ...clean(req.body, INVENTORY_COLS, { required: ["INV_QTY", "INV_REORDER_LVL", "INV_BIN"] }),
  };
  const [wh] = await query("SELECT WH_CAPACITY FROM WAREHOUSE WHERE WAREHOUSE_ID = ?", [data.WAREHOUSE_ID]);
  if (!wh) throw fieldError("WAREHOUSE_ID", "Warehouse does not exist");
  const [prod] = await query("SELECT 1 FROM PRODUCT WHERE PRODUCT_ID = ?", [data.PRODUCT_ID]);
  if (!prod) throw fieldError("PRODUCT_ID", "Product does not exist");
  const [existing] = await query("SELECT 1 FROM INVENTORY WHERE WAREHOUSE_ID = ? AND PRODUCT_ID = ?",
    [data.WAREHOUSE_ID, data.PRODUCT_ID]);
  if (existing) throw httpError(409, "This product is already stocked in that warehouse. Edit the existing row.");
  await checkCapacity(data.WAREHOUSE_ID, wh.WH_CAPACITY, data.INV_QTY, 0);
  await query("INSERT INTO INVENTORY SET ?", [data]);
  res.status(201).json(data);
}));

// Update a stock row (a stock count also refreshes INV_LAST_COUNT)
router.put("/inventory/:warehouseId/:productId", ah(async (req, res) => {
  const whId = idParam(req.params.warehouseId, "warehouse");
  const prodId = idParam(req.params.productId, "product");
  const data = clean(req.body, INVENTORY_COLS, { required: ["INV_QTY", "INV_REORDER_LVL", "INV_BIN"], partial: true });
  if (!Object.keys(data).length) throw httpError(400, "Nothing to update");
  const [row] = await query(
    "SELECT i.INV_QTY, w.WH_CAPACITY FROM INVENTORY i JOIN WAREHOUSE w ON w.WAREHOUSE_ID = i.WAREHOUSE_ID WHERE i.WAREHOUSE_ID = ? AND i.PRODUCT_ID = ?",
    [whId, prodId]);
  if (!row) throw httpError(404, "Stock row not found");
  if (data.INV_QTY !== undefined) {
    await checkCapacity(whId, row.WH_CAPACITY, data.INV_QTY, row.INV_QTY);
    if (data.INV_LAST_COUNT === undefined) data.INV_LAST_COUNT = today();
  }
  await query("UPDATE INVENTORY SET ? WHERE WAREHOUSE_ID = ? AND PRODUCT_ID = ?", [data, whId, prodId]);
  res.json({ ok: true });
}));

router.delete("/inventory/:warehouseId/:productId", ah(async (req, res) => {
  await query("DELETE FROM INVENTORY WHERE WAREHOUSE_ID = ? AND PRODUCT_ID = ?", [req.params.warehouseId, req.params.productId]);
  res.json({ ok: true });
}));

// ---------------- SUPPLIER ----------------
router.get("/suppliers", ah(async (req, res) => {
  res.json(await query(`
    SELECT s.*, (SELECT COUNT(*) FROM PRODUCT_SUPPLIER ps WHERE ps.SUPPLIER_ID = s.SUPPLIER_ID) AS PRODUCT_COUNT
    FROM SUPPLIER s ORDER BY s.SUPPLIER_ID`));
}));

router.post("/suppliers", ah(async (req, res) => {
  const data = clean(req.body, SUPPLIER_COLS, { required: SUPPLIER_COLS });
  await ensureUnique(query, "SUPPLIER", "SUP_NAME", data.SUP_NAME, "Supplier", "SUPPLIER_ID");
  const result = await query("INSERT INTO SUPPLIER SET ?", [data]);
  res.status(201).json({ SUPPLIER_ID: result.insertId, ...data });
}));

router.put("/suppliers/:id", ah(async (req, res) => {
  const supId = idParam(req.params.id, "supplier");
  const data = clean(req.body, SUPPLIER_COLS, { required: SUPPLIER_COLS, partial: true });
  if (!Object.keys(data).length) throw httpError(400, "Nothing to update");
  await ensureUnique(query, "SUPPLIER", "SUP_NAME", data.SUP_NAME, "Supplier", "SUPPLIER_ID", supId);
  await query("UPDATE SUPPLIER SET ? WHERE SUPPLIER_ID = ?", [data, supId]);
  res.json({ ok: true });
}));

router.delete("/suppliers/:id", ah(async (req, res) => {
  await query("DELETE FROM SUPPLIER WHERE SUPPLIER_ID = ?", [req.params.id]);
  res.json({ ok: true });
}));

// ---------------- PRODUCT_SUPPLIER ----------------
router.get("/product-suppliers", ah(async (req, res) => {
  res.json(await query(`
    SELECT ps.*, p.PROD_NAME, p.PROD_SKU, p.PROD_PRICE, s.SUP_NAME, s.SUP_COUNTRY
    FROM PRODUCT_SUPPLIER ps
    JOIN PRODUCT p ON p.PRODUCT_ID = ps.PRODUCT_ID
    JOIN SUPPLIER s ON s.SUPPLIER_ID = ps.SUPPLIER_ID
    ORDER BY p.PRODUCT_ID, ps.PS_PREFERRED DESC`));
}));

router.post("/product-suppliers", ah(async (req, res) => {
  const ids = clean(req.body, ["PRODUCT_ID", "SUPPLIER_ID"], { required: ["PRODUCT_ID", "SUPPLIER_ID"] });
  const terms = clean({ PS_PREFERRED: 0, ...req.body }, PS_COLS, { required: PS_COLS });
  const data = { ...ids, ...terms };
  const [prod] = await query("SELECT PROD_PRICE FROM PRODUCT WHERE PRODUCT_ID = ?", [data.PRODUCT_ID]);
  if (!prod) throw fieldError("PRODUCT_ID", "Product does not exist");
  const [sup] = await query("SELECT 1 FROM SUPPLIER WHERE SUPPLIER_ID = ?", [data.SUPPLIER_ID]);
  if (!sup) throw fieldError("SUPPLIER_ID", "Supplier does not exist");
  // buying for more than we sell for is almost always a typing mistake
  if (data.PS_COST >= prod.PROD_PRICE) {
    throw fieldError("PS_COST", `Cost must be lower than the selling price (PKR ${prod.PROD_PRICE.toLocaleString()})`);
  }
  await query("INSERT INTO PRODUCT_SUPPLIER SET ? ON DUPLICATE KEY UPDATE ?", [data, terms]);
  if (Number(data.PS_PREFERRED) === 1) {
    // only one preferred supplier per product
    await query("UPDATE PRODUCT_SUPPLIER SET PS_PREFERRED = 0 WHERE PRODUCT_ID = ? AND SUPPLIER_ID <> ?",
      [data.PRODUCT_ID, data.SUPPLIER_ID]);
  }
  res.status(201).json(data);
}));

router.delete("/product-suppliers/:productId/:supplierId", ah(async (req, res) => {
  await query("DELETE FROM PRODUCT_SUPPLIER WHERE PRODUCT_ID = ? AND SUPPLIER_ID = ?", [req.params.productId, req.params.supplierId]);
  res.json({ ok: true });
}));

// ---------------- REPORTS (dashboard) ----------------
router.get("/reports/summary", ah(async (req, res) => {
  const [totals] = await query(`
    SELECT
      (SELECT COALESCE(SUM(ORD_TOTAL), 0) FROM ORDERS WHERE ORD_STATUS <> 'Cancelled') AS REVENUE,
      (SELECT COUNT(*) FROM ORDERS) AS ORDER_COUNT,
      (SELECT COUNT(*) FROM ORDERS WHERE ORD_STATUS IN ('Pending','Paid')) AS OPEN_ORDERS,
      (SELECT COUNT(*) FROM CUSTOMER) AS CUSTOMER_COUNT,
      (SELECT COUNT(*) FROM PRODUCT WHERE PROD_STATUS = 'active') AS ACTIVE_PRODUCTS,
      (SELECT COALESCE(SUM(INV_QTY), 0) FROM INVENTORY) AS UNITS_IN_STOCK`);
  const byCategory = await query(`
    SELECT c.CAT_NAME, COALESCE(SUM(oi.OI_LINE_TOTAL), 0) AS REVENUE, COALESCE(SUM(oi.OI_QTY), 0) AS UNITS
    FROM CATEGORY c
    LEFT JOIN PRODUCT p ON p.CATEGORY_ID = c.CATEGORY_ID
    LEFT JOIN ORDER_ITEM oi ON oi.PRODUCT_ID = p.PRODUCT_ID
      AND oi.ORDER_ID IN (SELECT ORDER_ID FROM ORDERS WHERE ORD_STATUS <> 'Cancelled')
    GROUP BY c.CATEGORY_ID ORDER BY REVENUE DESC`);
  const topProducts = await query(`
    SELECT p.PRODUCT_ID, p.PROD_NAME, p.PROD_SKU, SUM(oi.OI_QTY) AS UNITS, SUM(oi.OI_LINE_TOTAL) AS REVENUE
    FROM ORDER_ITEM oi
    JOIN ORDERS o ON o.ORDER_ID = oi.ORDER_ID AND o.ORD_STATUS <> 'Cancelled'
    JOIN PRODUCT p ON p.PRODUCT_ID = oi.PRODUCT_ID
    GROUP BY p.PRODUCT_ID ORDER BY REVENUE DESC LIMIT 5`);
  const lowStock = await query(`
    SELECT i.*, p.PROD_NAME, p.PROD_SKU, w.WH_NAME
    FROM INVENTORY i
    JOIN PRODUCT p ON p.PRODUCT_ID = i.PRODUCT_ID
    JOIN WAREHOUSE w ON w.WAREHOUSE_ID = i.WAREHOUSE_ID
    WHERE i.INV_QTY <= i.INV_REORDER_LVL ORDER BY i.INV_QTY`);
  const byStatus = await query("SELECT ORD_STATUS, COUNT(*) AS N FROM ORDERS GROUP BY ORD_STATUS");
  const recentOrders = await query(`
    SELECT o.ORDER_ID, o.ORD_DATE, o.ORD_STATUS, o.ORD_TOTAL, cu.CUST_FNAME, cu.CUST_LNAME
    FROM ORDERS o JOIN CUSTOMER cu ON cu.CUSTOMER_ID = o.CUSTOMER_ID
    ORDER BY o.ORDER_ID DESC LIMIT 6`);
  res.json({ totals, byCategory, topProducts, lowStock, byStatus, recentOrders });
}));

// ---------------- FINANCE / ACCOUNTS ----------------
// Unit cost of a product = its preferred supplier's PS_COST (cheapest supplier if none is preferred).
const UNIT_COST = (alias) => `
  COALESCE((SELECT COALESCE(MAX(CASE WHEN ps.PS_PREFERRED = 1 THEN ps.PS_COST END), MIN(ps.PS_COST))
            FROM PRODUCT_SUPPLIER ps WHERE ps.PRODUCT_ID = ${alias}.PRODUCT_ID), 0)`;

router.get("/reports/finance", ah(async (req, res) => {
  // Sales side: only orders that were not cancelled count as revenue
  const [sales] = await query(`
    SELECT
      COALESCE(SUM(oi.OI_QTY * oi.OI_UNIT_PRICE), 0) AS GROSS_SALES,
      COALESCE(SUM(oi.OI_DISCOUNT), 0)               AS DISCOUNTS,
      COALESCE(SUM(oi.OI_LINE_TOTAL), 0)             AS NET_SALES,
      COALESCE(SUM(oi.OI_QTY), 0)                    AS UNITS_SOLD,
      COALESCE(SUM(oi.OI_QTY * ${UNIT_COST("oi")}), 0) AS COGS
    FROM ORDER_ITEM oi
    JOIN ORDERS o ON o.ORDER_ID = oi.ORDER_ID
    WHERE o.ORD_STATUS <> 'Cancelled'`);
  const [orders] = await query(`
    SELECT COUNT(*) AS ORDERS, COALESCE(SUM(ORD_TOTAL), 0) AS ORDER_TOTALS
    FROM ORDERS WHERE ORD_STATUS <> 'Cancelled'`);

  // Accounts side: where the money of each order stands (PAYMENT)
  const [money] = await query(`
    SELECT
      COALESCE(SUM(CASE WHEN p.PAY_STATUS = 'Completed' THEN p.PAY_AMOUNT END), 0) AS COLLECTED,
      COALESCE(SUM(CASE WHEN p.PAY_STATUS = 'Pending' AND o.ORD_STATUS <> 'Cancelled' THEN p.PAY_AMOUNT END), 0) AS RECEIVABLE,
      COALESCE(SUM(CASE WHEN p.PAY_STATUS = 'Failed'  AND o.ORD_STATUS <> 'Cancelled' THEN p.PAY_AMOUNT END), 0) AS FAILED_OPEN,
      COALESCE(SUM(CASE WHEN p.PAY_STATUS = 'Refunded' THEN p.PAY_AMOUNT END), 0) AS REFUNDED,
      COALESCE(SUM(CASE WHEN o.ORD_STATUS = 'Cancelled' THEN o.ORD_TOTAL END), 0) AS CANCELLED_VALUE
    FROM PAYMENT p JOIN ORDERS o ON o.ORDER_ID = p.ORDER_ID`);

  const byMethod = await query(`
    SELECT p.PAY_METHOD, p.PAY_STATUS, COUNT(*) AS N, SUM(p.PAY_AMOUNT) AS AMOUNT
    FROM PAYMENT p GROUP BY p.PAY_METHOD, p.PAY_STATUS ORDER BY p.PAY_METHOD, p.PAY_STATUS`);

  // Inventory side: value of stock still on hand
  const [stock] = await query(`
    SELECT
      COALESCE(SUM(i.INV_QTY), 0) AS UNITS_ON_HAND,
      COALESCE(SUM(i.INV_QTY * ${UNIT_COST("i")}), 0) AS VALUE_AT_COST,
      COALESCE(SUM(i.INV_QTY * p.PROD_PRICE), 0) AS VALUE_AT_RETAIL
    FROM INVENTORY i JOIN PRODUCT p ON p.PRODUCT_ID = i.PRODUCT_ID`);

  const byProduct = await query(`
    SELECT p.PRODUCT_ID, p.PROD_NAME, p.PROD_SKU, ${UNIT_COST("p")} AS UNIT_COST, p.PROD_PRICE,
      COALESCE(SUM(oi.OI_QTY), 0) AS UNITS,
      COALESCE(SUM(oi.OI_LINE_TOTAL), 0) AS NET_SALES,
      COALESCE(SUM(oi.OI_QTY), 0) * ${UNIT_COST("p")} AS COGS
    FROM PRODUCT p
    JOIN ORDER_ITEM oi ON oi.PRODUCT_ID = p.PRODUCT_ID
    JOIN ORDERS o ON o.ORDER_ID = oi.ORDER_ID AND o.ORD_STATUS <> 'Cancelled'
    GROUP BY p.PRODUCT_ID ORDER BY NET_SALES DESC`);

  const r2 = (n) => Math.round(Number(n) * 100) / 100;
  const grossProfit = r2(sales.NET_SALES - sales.COGS);
  res.json({
    sales: { ...sales, ...orders, GROSS_PROFIT: grossProfit, MARGIN_PCT: sales.NET_SALES ? r2((grossProfit / sales.NET_SALES) * 100) : 0 },
    accounts: money,
    byMethod,
    stock,
    byProduct: byProduct.map((p) => ({ ...p, PROFIT: r2(p.NET_SALES - p.COGS) })),
  });
}));

module.exports = router;
