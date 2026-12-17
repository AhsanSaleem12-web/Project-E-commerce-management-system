// Field rules for every column a user or admin can type into.
// Each rule cleans the value (trim, collapse spaces, fix case) and rejects
// anything that does not fit the column. The frontend has the same rules in
// src/lib/validation.ts; the database repeats the most important ones as CHECKs.
const { httpError } = require("./helpers");

const CITY_PROVINCE = {
  Karachi: "Sindh",
  Lahore: "Punjab",
  Islamabad: "ICT",
  Rawalpindi: "Punjab",
  Faisalabad: "Punjab",
  Multan: "Punjab",
  Gujranwala: "Punjab",
  Sialkot: "Punjab",
  Peshawar: "KP",
  Quetta: "Balochistan",
};

const squash = (s) => String(s).trim().replace(/\s+/g, " ");
const capitalizeWords = (s) => s.replace(/(^|[\s'-])([a-z])/g, (m, p, c) => p + c.toUpperCase());
const NO_TAGS = /[<>]/;

// ---- value types -------------------------------------------------------
// each returns { value } or { error }
const TYPES = {
  personName(v, r) {
    const s = capitalizeWords(squash(v));
    if (/\d/.test(s)) return { error: `${r.label} cannot contain numbers` };
    if (s.length < (r.min || 2)) return { error: `${r.label} must be at least ${r.min || 2} characters` };
    if (!/^[A-Za-z][A-Za-z .'-]*[A-Za-z.]$/.test(s)) return { error: `${r.label} may only contain letters, spaces, apostrophes, hyphens and dots` };
    return { value: s };
  },
  placeName(v, r) {
    const s = capitalizeWords(squash(v));
    if (/\d/.test(s)) return { error: `${r.label} cannot contain numbers` };
    if (!/^[A-Za-z][A-Za-z .'-]*[A-Za-z]$/.test(s)) return { error: `${r.label} may only contain letters and spaces` };
    return { value: s };
  },
  categoryName(v, r) {
    const s = squash(v);
    if (/\d/.test(s)) return { error: `${r.label} cannot contain numbers` };
    if (!/^[A-Za-z][A-Za-z &'-]*[A-Za-z]$/.test(s)) return { error: `${r.label} may only contain letters, spaces, & and -` };
    return { value: s };
  },
  businessName(v, r) {
    const s = squash(v);
    if (!/^[A-Za-z0-9&.,'() -]+$/.test(s)) return { error: `${r.label} contains characters that are not allowed` };
    if (!/[A-Za-z]{2}/.test(s)) return { error: `${r.label} must contain letters` };
    return { value: s };
  },
  productName(v, r) {
    const s = squash(v);
    if (!/^[A-Za-z0-9 &.,'()/—–-]+$/.test(s)) return { error: `${r.label} contains characters that are not allowed` };
    if (!/[A-Za-z]{3}/.test(s)) return { error: `${r.label} must contain a real word` };
    return { value: s };
  },
  email(v, r) {
    const s = String(v).trim().toLowerCase();
    if (!/^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(s)) return { error: `${r.label} must be a valid email like name@example.com` };
    return { value: s };
  },
  // Pakistani mobile, stored as "+92 3XX XXX XXXX"
  mobilePK(v, r) {
    const digits = String(v).replace(/[\s()-]/g, "");
    const m = digits.match(/^(?:\+92|0092|92|0)(3\d{9})$/);
    if (!m) return { error: `${r.label} must be a Pakistani mobile number like 0300 1234567 or +92 300 1234567` };
    const n = m[1];
    return { value: `+92 ${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}` };
  },
  // any business phone, local or international
  phone(v, r) {
    const s = squash(v);
    if (!/^\+?[0-9][0-9 ()-]*[0-9]$/.test(s)) return { error: `${r.label} may only contain digits, spaces, + ( ) and -` };
    const count = s.replace(/\D/g, "").length;
    if (count < 10 || count > 15) return { error: `${r.label} must have 10 to 15 digits` };
    return { value: s };
  },
  postal(v, r) {
    const s = String(v).trim();
    if (!/^\d{5}$/.test(s)) return { error: `${r.label} must be exactly 5 digits` };
    return { value: s };
  },
  addressLine(v, r) {
    const s = squash(v);
    if (!/^[A-Za-z0-9 ,.'#/-]+$/.test(s)) return { error: `${r.label} contains characters that are not allowed` };
    if (!/[A-Za-z]{2}/.test(s)) return { error: `${r.label} must include a street or area name` };
    return { value: s };
  },
  city(v, r) {
    const s = squash(v);
    const match = Object.keys(CITY_PROVINCE).find((c) => c.toLowerCase() === s.toLowerCase());
    if (!match) return { error: `${r.label} must be one of: ${Object.keys(CITY_PROVINCE).join(", ")}` };
    return { value: match };
  },
  sku(v, r) {
    const s = String(v).trim().toUpperCase();
    if (!/^[A-Z]{2,4}-[A-Z]{3}-\d{3}$/.test(s)) return { error: `${r.label} must look like LV-WAT-001 (letters-letters-3 digits)` };
    return { value: s };
  },
  slug(v, r) {
    const s = String(v).trim().toLowerCase();
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s)) return { error: `${r.label} may only use lowercase letters, numbers and single dashes` };
    return { value: s };
  },
  code(v, r) {
    const s = String(v).trim().toUpperCase();
    if (!new RegExp(`^[A-Z0-9-]{${r.min || 3},${r.max || 60}}$`).test(s)) return { error: `${r.label} may only use letters, numbers and dashes (${r.min || 3}-${r.max || 60} characters)` };
    return { value: s };
  },
  url(v, r) {
    const s = String(v).trim();
    if (!/^https?:\/\/[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+(\/[^\s<>"]*)?$/.test(s)) return { error: `${r.label} must be a web address starting with http:// or https://` };
    return { value: s };
  },
  text(v, r) {
    const s = String(v).trim().replace(/[ \t]+/g, " ");
    if (NO_TAGS.test(s)) return { error: `${r.label} cannot contain < or >` };
    if (!/[A-Za-z]{2}/.test(s)) return { error: `${r.label} must contain words` };
    return { value: s };
  },
  money(v, r) {
    const n = Number(v);
    if (v === "" || !Number.isFinite(n)) return { error: `${r.label} must be a number` };
    if (Math.abs(n * 100 - Math.round(n * 100)) > 1e-6) return { error: `${r.label} can have at most 2 decimals` };
    if (n < (r.minValue ?? 0) || (r.exclusiveMin && n <= r.minValue)) return { error: `${r.label} must be ${r.exclusiveMin ? "greater than" : "at least"} ${r.minValue ?? 0}` };
    if (n > r.maxValue) return { error: `${r.label} must be at most ${r.maxValue.toLocaleString()}` };
    return { value: Math.round(n * 100) / 100 };
  },
  int(v, r) {
    const n = Number(v);
    if (v === "" || !Number.isInteger(n)) return { error: `${r.label} must be a whole number` };
    if (n < r.minValue || n > r.maxValue) return { error: `${r.label} must be between ${r.minValue} and ${r.maxValue.toLocaleString()}` };
    return { value: n };
  },
  flag(v, r) {
    if ([1, "1", true, "true"].includes(v)) return { value: 1 };
    if ([0, "0", false, "false"].includes(v)) return { value: 0 };
    return { error: `${r.label} must be yes or no` };
  },
  oneOf(v, r) {
    const s = String(v).trim();
    if (!r.values.includes(s)) return { error: `${r.label} must be one of: ${r.values.join(", ")}` };
    return { value: s };
  },
  date(v, r) {
    const s = String(v).trim();
    const d = new Date(`${s}T00:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) return { error: `${r.label} must be a valid date (YYYY-MM-DD)` };
    if (r.notFuture && s > new Date().toISOString().slice(0, 10)) return { error: `${r.label} cannot be in the future` };
    return { value: s };
  },
};

// ---- column rules --------------------------------------------------------
const id = (label) => ({ label, type: "int", minValue: 1, maxValue: 2147483647 });

const RULES = {
  // CUSTOMER
  CUST_FNAME: { label: "First name", type: "personName", min: 2, max: 50 },
  CUST_LNAME: { label: "Last name", type: "personName", min: 2, max: 50 },
  CUST_EMAIL: { label: "Email", type: "email", max: 120 },
  CUST_PHONE: { label: "Phone", type: "mobilePK" },
  // ADDRESS
  ADDR_LINE1: { label: "Street address", type: "addressLine", min: 5, max: 150 },
  ADDR_CITY: { label: "City", type: "city" },
  ADDR_STATE: { label: "Province", type: "oneOf", values: ["Punjab", "Sindh", "KP", "Balochistan", "ICT", "Gilgit-Baltistan", "AJK"] },
  ADDR_POSTAL: { label: "Postal code", type: "postal" },
  ADDR_TYPE: { label: "Address type", type: "oneOf", values: ["Shipping", "Billing"] },
  // CATEGORY
  CAT_NAME: { label: "Category name", type: "categoryName", min: 3, max: 60 },
  CAT_DESC: { label: "Category description", type: "text", min: 10, max: 1000 },
  CAT_SLUG: { label: "Slug", type: "slug", min: 3, max: 80 },
  CAT_ACTIVE: { label: "Active", type: "flag" },
  // PRODUCT
  PROD_NAME: { label: "Product name", type: "productName", min: 3, max: 120 },
  PROD_SKU: { label: "SKU", type: "sku" },
  PROD_DESC: { label: "Description", type: "text", min: 10, max: 2000 },
  PROD_PRICE: { label: "Price", type: "money", minValue: 0, exclusiveMin: true, maxValue: 10000000 },
  PROD_STATUS: { label: "Status", type: "oneOf", values: ["active", "draft"] },
  CATEGORY_ID: id("Category"),
  // REVIEW
  REV_RATING: { label: "Rating", type: "int", minValue: 1, maxValue: 5 },
  REV_TITLE: { label: "Review title", type: "text", min: 3, max: 120 },
  REV_BODY: { label: "Review", type: "text", min: 10, max: 2000 },
  // CART / CART_ITEM
  CART_COUPON: { label: "Coupon code", type: "code", min: 3, max: 30 },
  CI_QTY: { label: "Quantity", type: "int", minValue: 1, maxValue: 99 },
  CI_NOTES: { label: "Item note", type: "text", min: 2, max: 255 },
  // ORDERS / PAYMENT / SHIPMENT
  ORD_NOTES: { label: "Order note", type: "text", min: 2, max: 255 },
  PAY_METHOD: { label: "Payment method", type: "oneOf", values: ["Cash on Delivery", "Card", "Bank Transfer"] },
  PAY_REF: { label: "Payment reference", type: "code", min: 4, max: 60 },
  SHIP_TRACKING: { label: "Tracking number", type: "code", min: 6, max: 30 },
  CUSTOMER_ID: id("Customer"),
  ADDRESS_ID: id("Address"),
  PRODUCT_ID: id("Product"),
  ORDER_ID: id("Order"),
  CARRIER_ID: id("Carrier"),
  WAREHOUSE_ID: id("Warehouse"),
  SUPPLIER_ID: id("Supplier"),
  // CARRIER
  CAR_NAME: { label: "Carrier name", type: "businessName", min: 2, max: 80 },
  CAR_SERVICE: { label: "Service", type: "businessName", min: 3, max: 80 },
  CAR_PHONE: { label: "Carrier phone", type: "phone" },
  CAR_TRACK_URL: { label: "Tracking URL", type: "url", max: 255 },
  CAR_RATE: { label: "Rate", type: "money", minValue: 0, maxValue: 100000 },
  // WAREHOUSE
  WH_NAME: { label: "Warehouse name", type: "businessName", min: 3, max: 80 },
  WH_CITY: { label: "Warehouse city", type: "placeName", min: 3, max: 60 },
  WH_PHONE: { label: "Warehouse phone", type: "phone" },
  WH_CAPACITY: { label: "Capacity", type: "int", minValue: 1, maxValue: 1000000 },
  WH_MANAGER: { label: "Manager", type: "personName", min: 3, max: 80 },
  // INVENTORY
  INV_QTY: { label: "Quantity", type: "int", minValue: 0, maxValue: 100000 },
  INV_REORDER_LVL: { label: "Reorder level", type: "int", minValue: 0, maxValue: 10000 },
  INV_BIN: { label: "Bin", type: "code", min: 2, max: 20 },
  INV_LAST_COUNT: { label: "Last count date", type: "date", notFuture: true },
  // SUPPLIER
  SUP_NAME: { label: "Supplier name", type: "businessName", min: 3, max: 100 },
  SUP_CONTACT: { label: "Contact person", type: "personName", min: 3, max: 80 },
  SUP_EMAIL: { label: "Supplier email", type: "email", max: 120 },
  SUP_PHONE: { label: "Supplier phone", type: "phone" },
  SUP_COUNTRY: { label: "Country", type: "placeName", min: 3, max: 60 },
  // PRODUCT_SUPPLIER
  PS_COST: { label: "Cost", type: "money", minValue: 0, exclusiveMin: true, maxValue: 10000000 },
  PS_LEAD_DAYS: { label: "Lead days", type: "int", minValue: 0, maxValue: 365 },
  PS_MIN_ORDER: { label: "Minimum order", type: "int", minValue: 1, maxValue: 10000 },
  PS_PREFERRED: { label: "Preferred", type: "flag" },
};

function checkOne(col, raw) {
  const r = RULES[col];
  if (!r) throw new Error(`No validation rule for ${col}`);
  const out = TYPES[r.type](raw, r);
  if (out.error) return out;
  const len = typeof out.value === "string" ? out.value.length : null;
  if (len !== null && r.min && len < r.min) return { error: `${r.label} must be at least ${r.min} characters` };
  if (len !== null && r.max && len > r.max) return { error: `${r.label} must be at most ${r.max} characters` };
  return out;
}

const isBlank = (v) => v === undefined || v === null || (typeof v === "string" && v.trim() === "");

/**
 * Validate and clean the given columns of a request body.
 *  - columns: the columns this endpoint accepts (others are ignored)
 *  - required: columns that may not be missing or blank
 *  - partial: for updates — a required column may be left out, but not sent blank
 * A column that is not sent is left out (so the database default applies);
 * an optional column sent blank is saved as NULL.
 * Throws 400 with every problem listed, plus a `fields` map for the forms.
 */
function clean(body, columns, { required = [], partial = false } = {}) {
  const data = {};
  const fields = {};
  const src = body || {};
  for (const col of columns) {
    const raw = src[col];
    const isRequired = required.includes(col);
    if (raw === undefined) {
      if (isRequired && !partial) fields[col] = `${RULES[col].label} is required`;
      continue;
    }
    if (isBlank(raw)) {
      if (isRequired) fields[col] = `${RULES[col].label} is required`;
      else data[col] = null;
      continue;
    }
    const out = checkOne(col, raw);
    if (out.error) fields[col] = out.error;
    else data[col] = out.value;
  }
  if (Object.keys(fields).length) {
    const err = httpError(400, Object.values(fields).join(". "));
    err.fields = fields;
    throw err;
  }
  return data;
}

module.exports = { clean, RULES, CITY_PROVINCE };
