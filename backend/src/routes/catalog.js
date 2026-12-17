// CATEGORY, PRODUCT and REVIEW endpoints
const router = require("express").Router();
const { query } = require("../db");
const { ah, httpError, ensureUnique, idParam } = require("../helpers");
const { clean } = require("../validate");

const CATEGORY_COLS = ["CAT_NAME", "CAT_DESC", "CAT_SLUG", "CAT_ACTIVE"];
const PRODUCT_COLS = ["PROD_NAME", "PROD_SKU", "PROD_DESC", "PROD_PRICE", "PROD_STATUS", "CATEGORY_ID"];

// Product row + its category + computed stock (sum of INVENTORY) + rating summary
const PRODUCT_SELECT = `
  SELECT p.*, c.CAT_NAME, c.CAT_SLUG,
    COALESCE((SELECT SUM(i.INV_QTY) FROM INVENTORY i WHERE i.PRODUCT_ID = p.PRODUCT_ID), 0) AS STOCK,
    (SELECT ROUND(AVG(r.REV_RATING), 1) FROM REVIEW r WHERE r.PRODUCT_ID = p.PRODUCT_ID) AS AVG_RATING,
    (SELECT COUNT(*) FROM REVIEW r WHERE r.PRODUCT_ID = p.PRODUCT_ID) AS REVIEW_COUNT
  FROM PRODUCT p
  JOIN CATEGORY c ON c.CATEGORY_ID = p.CATEGORY_ID`;

const slugify = (s) =>
  String(s).toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// ---------------- CATEGORY ----------------
router.get("/categories", ah(async (req, res) => {
  const where = req.query.active === "1" ? "WHERE c.CAT_ACTIVE = 1" : "";
  const rows = await query(`
    SELECT c.*,
      (SELECT COUNT(*) FROM PRODUCT p WHERE p.CATEGORY_ID = c.CATEGORY_ID) AS PRODUCT_COUNT,
      (SELECT COUNT(*) FROM PRODUCT p WHERE p.CATEGORY_ID = c.CATEGORY_ID AND p.PROD_STATUS = 'active') AS ACTIVE_COUNT
    FROM CATEGORY c ${where} ORDER BY c.CATEGORY_ID`);
  res.json(rows);
}));

router.get("/categories/:slug", ah(async (req, res) => {
  const [row] = await query("SELECT * FROM CATEGORY WHERE CAT_SLUG = ? OR CATEGORY_ID = ?", [req.params.slug, req.params.slug]);
  if (!row) throw httpError(404, "Category not found");
  res.json(row);
}));

router.post("/categories", ah(async (req, res) => {
  const body = { ...req.body };
  if (!body.CAT_SLUG && body.CAT_NAME) body.CAT_SLUG = slugify(body.CAT_NAME);
  const data = clean(body, CATEGORY_COLS, { required: ["CAT_NAME", "CAT_DESC", "CAT_SLUG"] });
  await ensureUnique(query, "CATEGORY", "CAT_NAME", data.CAT_NAME, "Category", "CATEGORY_ID");
  await ensureUnique(query, "CATEGORY", "CAT_SLUG", data.CAT_SLUG, "Slug", "CATEGORY_ID");
  const result = await query("INSERT INTO CATEGORY SET ?", [data]);
  res.status(201).json({ CATEGORY_ID: result.insertId, ...data });
}));

router.put("/categories/:id", ah(async (req, res) => {
  const catId = idParam(req.params.id);
  const body = { ...req.body };
  if (body.CAT_SLUG === "" && body.CAT_NAME) body.CAT_SLUG = slugify(body.CAT_NAME);
  const data = clean(body, CATEGORY_COLS, { required: ["CAT_NAME", "CAT_DESC", "CAT_SLUG"], partial: true });
  await ensureUnique(query, "CATEGORY", "CAT_NAME", data.CAT_NAME, "Category", "CATEGORY_ID", catId);
  await ensureUnique(query, "CATEGORY", "CAT_SLUG", data.CAT_SLUG, "Slug", "CATEGORY_ID", catId);
  if (!Object.keys(data).length) throw httpError(400, "Nothing to update");
  await query("UPDATE CATEGORY SET ? WHERE CATEGORY_ID = ?", [data, catId]);
  res.json({ ok: true });
}));

router.delete("/categories/:id", ah(async (req, res) => {
  const [{ n }] = await query("SELECT COUNT(*) AS n FROM PRODUCT WHERE CATEGORY_ID = ?", [req.params.id]);
  if (n > 0) throw httpError(409, "Category still has products. Move or delete them first.");
  await query("DELETE FROM CATEGORY WHERE CATEGORY_ID = ?", [req.params.id]);
  res.json({ ok: true });
}));

// ---------------- PRODUCT ----------------
router.get("/products", ah(async (req, res) => {
  const where = [];
  const params = [];
  if (req.query.status) { where.push("p.PROD_STATUS = ?"); params.push(req.query.status); }
  if (req.query.category) { where.push("c.CAT_SLUG = ?"); params.push(req.query.category); }
  if (req.query.q) {
    where.push("(p.PROD_NAME LIKE ? OR p.PROD_SKU LIKE ? OR p.PROD_DESC LIKE ? OR c.CAT_NAME LIKE ?)");
    const like = `%${req.query.q}%`;
    params.push(like, like, like, like);
  }
  if (req.query.status === "active") where.push("c.CAT_ACTIVE = 1");
  const sql = `${PRODUCT_SELECT} ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY p.PRODUCT_ID`;
  res.json(await query(sql, params));
}));

router.get("/products/:id", ah(async (req, res) => {
  const [row] = await query(`${PRODUCT_SELECT} WHERE p.PRODUCT_ID = ?`, [req.params.id]);
  if (!row) throw httpError(404, "Product not found");
  res.json(row);
}));

const PRODUCT_REQUIRED = ["PROD_NAME", "PROD_SKU", "PROD_DESC", "PROD_PRICE", "PROD_STATUS", "CATEGORY_ID"];

async function checkCategoryExists(categoryId) {
  if (categoryId === undefined) return;
  const [cat] = await query("SELECT 1 FROM CATEGORY WHERE CATEGORY_ID = ?", [categoryId]);
  if (!cat) {
    const err = httpError(400, "Category does not exist");
    err.fields = { CATEGORY_ID: "Category does not exist" };
    throw err;
  }
}

router.post("/products", ah(async (req, res) => {
  const data = clean(req.body, PRODUCT_COLS, { required: PRODUCT_REQUIRED });
  await checkCategoryExists(data.CATEGORY_ID);
  await ensureUnique(query, "PRODUCT", "PROD_SKU", data.PROD_SKU, "SKU", "PRODUCT_ID");
  await ensureUnique(query, "PRODUCT", "PROD_NAME", data.PROD_NAME, "Product name", "PRODUCT_ID");
  const result = await query("INSERT INTO PRODUCT SET ?", [data]);
  res.status(201).json({ PRODUCT_ID: result.insertId, ...data });
}));

router.put("/products/:id", ah(async (req, res) => {
  const prodId = idParam(req.params.id);
  const data = clean(req.body, PRODUCT_COLS, { required: PRODUCT_REQUIRED, partial: true });
  if (!Object.keys(data).length) throw httpError(400, "Nothing to update");
  await checkCategoryExists(data.CATEGORY_ID);
  await ensureUnique(query, "PRODUCT", "PROD_SKU", data.PROD_SKU, "SKU", "PRODUCT_ID", prodId);
  await ensureUnique(query, "PRODUCT", "PROD_NAME", data.PROD_NAME, "Product name", "PRODUCT_ID", prodId);
  await query("UPDATE PRODUCT SET ? WHERE PRODUCT_ID = ?", [data, prodId]);
  res.json({ ok: true });
}));

router.delete("/products/:id", ah(async (req, res) => {
  const [{ n }] = await query("SELECT COUNT(*) AS n FROM ORDER_ITEM WHERE PRODUCT_ID = ?", [req.params.id]);
  if (n > 0) throw httpError(409, "This product appears in past orders. Set it to draft instead of deleting.");
  await query("DELETE FROM PRODUCT WHERE PRODUCT_ID = ?", [req.params.id]);
  res.json({ ok: true });
}));

// ---------------- REVIEW ----------------
router.get("/products/:id/reviews", ah(async (req, res) => {
  res.json(await query(`
    SELECT r.*, cu.CUST_FNAME, cu.CUST_LNAME
    FROM REVIEW r JOIN CUSTOMER cu ON cu.CUSTOMER_ID = r.CUSTOMER_ID
    WHERE r.PRODUCT_ID = ? ORDER BY r.REV_DATE DESC, r.REVIEW_ID DESC`, [req.params.id]));
}));

router.post("/products/:id/reviews", ah(async (req, res) => {
  const productId = idParam(req.params.id, "product");
  const data = {
    ...clean(req.body, ["CUSTOMER_ID", "REV_RATING", "REV_TITLE", "REV_BODY"], { required: ["CUSTOMER_ID", "REV_RATING", "REV_TITLE"] }),
    PRODUCT_ID: productId,
  };
  const [product] = await query("SELECT PROD_STATUS FROM PRODUCT WHERE PRODUCT_ID = ?", [productId]);
  if (!product) throw httpError(404, "Product not found");
  const [customer] = await query("SELECT 1 FROM CUSTOMER WHERE CUSTOMER_ID = ?", [data.CUSTOMER_ID]);
  if (!customer) throw httpError(400, "Customer does not exist");
  const [dup] = await query("SELECT 1 FROM REVIEW WHERE CUSTOMER_ID = ? AND PRODUCT_ID = ?", [data.CUSTOMER_ID, productId]);
  if (dup) throw httpError(409, "You have already reviewed this product");
  const result = await query("INSERT INTO REVIEW SET ?", [data]);
  res.status(201).json({ REVIEW_ID: result.insertId, ...data });
}));

router.get("/reviews", ah(async (req, res) => {
  res.json(await query(`
    SELECT r.*, cu.CUST_FNAME, cu.CUST_LNAME, p.PROD_NAME, p.PROD_SKU
    FROM REVIEW r
    JOIN CUSTOMER cu ON cu.CUSTOMER_ID = r.CUSTOMER_ID
    JOIN PRODUCT p ON p.PRODUCT_ID = r.PRODUCT_ID
    ORDER BY r.REV_DATE DESC, r.REVIEW_ID DESC`));
}));

router.delete("/reviews/:id", ah(async (req, res) => {
  await query("DELETE FROM REVIEW WHERE REVIEW_ID = ?", [req.params.id]);
  res.json({ ok: true });
}));

module.exports = router;
