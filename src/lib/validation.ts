// Form-side copy of the API's field rules (backend/src/validate.js).
// Forms use it to show a message next to each bad field before anything is sent;
// the API checks again, and the database checks a third time.

export const CITY_PROVINCE: Record<string, string> = {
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

type Rule = {
  label: string;
  type: string;
  min?: number;
  max?: number;
  minValue?: number;
  maxValue?: number;
  exclusiveMin?: boolean;
  values?: string[];
  notFuture?: boolean;
};
type Out = { value?: string | number; error?: string };

const squash = (s: string) => s.trim().replace(/\s+/g, " ");
const capitalizeWords = (s: string) => s.replace(/(^|[\s'-])([a-z])/g, (_m, p, c) => p + c.toUpperCase());

const TYPES: Record<string, (v: string, r: Rule) => Out> = {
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
    const s = v.trim().toLowerCase();
    if (!/^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}$/.test(s)) return { error: `${r.label} must be a valid email like name@example.com` };
    return { value: s };
  },
  mobilePK(v, r) {
    const digits = v.replace(/[\s()-]/g, "");
    const m = digits.match(/^(?:\+92|0092|92|0)(3\d{9})$/);
    if (!m) return { error: `${r.label} must be a Pakistani mobile number like 0300 1234567 or +92 300 1234567` };
    const n = m[1];
    return { value: `+92 ${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6)}` };
  },
  phone(v, r) {
    const s = squash(v);
    if (!/^\+?[0-9][0-9 ()-]*[0-9]$/.test(s)) return { error: `${r.label} may only contain digits, spaces, + ( ) and -` };
    const count = s.replace(/\D/g, "").length;
    if (count < 10 || count > 15) return { error: `${r.label} must have 10 to 15 digits` };
    return { value: s };
  },
  postal(v, r) {
    const s = v.trim();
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
    const match = Object.keys(CITY_PROVINCE).find((c) => c.toLowerCase() === squash(v).toLowerCase());
    if (!match) return { error: `${r.label} must be one of: ${Object.keys(CITY_PROVINCE).join(", ")}` };
    return { value: match };
  },
  sku(v, r) {
    const s = v.trim().toUpperCase();
    if (!/^[A-Z]{2,4}-[A-Z]{3}-\d{3}$/.test(s)) return { error: `${r.label} must look like LV-WAT-001 (letters-letters-3 digits)` };
    return { value: s };
  },
  slug(v, r) {
    const s = v.trim().toLowerCase();
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(s)) return { error: `${r.label} may only use lowercase letters, numbers and single dashes` };
    return { value: s };
  },
  code(v, r) {
    const s = v.trim().toUpperCase();
    if (!new RegExp(`^[A-Z0-9-]{${r.min || 3},${r.max || 60}}$`).test(s)) {
      return { error: `${r.label} may only use letters, numbers and dashes (${r.min || 3}-${r.max || 60} characters)` };
    }
    return { value: s };
  },
  url(v, r) {
    const s = v.trim();
    if (!/^https?:\/\/[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+(\/[^\s<>"]*)?$/.test(s)) return { error: `${r.label} must be a web address starting with http:// or https://` };
    return { value: s };
  },
  text(v, r) {
    const s = v.trim().replace(/[ \t]+/g, " ");
    if (/[<>]/.test(s)) return { error: `${r.label} cannot contain < or >` };
    if (!/[A-Za-z]{2}/.test(s)) return { error: `${r.label} must contain words` };
    return { value: s };
  },
  money(v, r) {
    const n = Number(v);
    if (v.trim() === "" || !Number.isFinite(n)) return { error: `${r.label} must be a number` };
    if (Math.abs(n * 100 - Math.round(n * 100)) > 1e-6) return { error: `${r.label} can have at most 2 decimals` };
    if (n < (r.minValue ?? 0) || (r.exclusiveMin && n <= (r.minValue ?? 0))) {
      return { error: `${r.label} must be ${r.exclusiveMin ? "greater than" : "at least"} ${r.minValue ?? 0}` };
    }
    if (n > (r.maxValue ?? Infinity)) return { error: `${r.label} must be at most ${(r.maxValue ?? 0).toLocaleString()}` };
    return { value: Math.round(n * 100) / 100 };
  },
  int(v, r) {
    const n = Number(v);
    if (v.trim() === "" || !Number.isInteger(n)) return { error: `${r.label} must be a whole number` };
    if (n < (r.minValue ?? 0) || n > (r.maxValue ?? Infinity)) return { error: `${r.label} must be between ${r.minValue} and ${(r.maxValue ?? 0).toLocaleString()}` };
    return { value: n };
  },
  oneOf(v, r) {
    const s = v.trim();
    if (!r.values!.includes(s)) return { error: `${r.label} must be one of: ${r.values!.join(", ")}` };
    return { value: s };
  },
};

export const RULES: Record<string, Rule> = {
  CUST_FNAME: { label: "First name", type: "personName", min: 2, max: 50 },
  CUST_LNAME: { label: "Last name", type: "personName", min: 2, max: 50 },
  CUST_EMAIL: { label: "Email", type: "email", max: 120 },
  CUST_PHONE: { label: "Phone", type: "mobilePK" },
  ADDR_LINE1: { label: "Street address", type: "addressLine", min: 5, max: 150 },
  ADDR_CITY: { label: "City", type: "city" },
  ADDR_POSTAL: { label: "Postal code", type: "postal" },
  ADDR_TYPE: { label: "Address type", type: "oneOf", values: ["Shipping", "Billing"] },
  CAT_NAME: { label: "Category name", type: "categoryName", min: 3, max: 60 },
  CAT_DESC: { label: "Category description", type: "text", min: 10, max: 1000 },
  CAT_SLUG: { label: "Slug", type: "slug", min: 3, max: 80 },
  PROD_NAME: { label: "Product name", type: "productName", min: 3, max: 120 },
  PROD_SKU: { label: "SKU", type: "sku" },
  PROD_DESC: { label: "Description", type: "text", min: 10, max: 2000 },
  PROD_PRICE: { label: "Price", type: "money", minValue: 0, exclusiveMin: true, maxValue: 10000000 },
  REV_TITLE: { label: "Review title", type: "text", min: 3, max: 120 },
  REV_BODY: { label: "Review", type: "text", min: 10, max: 2000 },
  CART_COUPON: { label: "Coupon code", type: "code", min: 3, max: 30 },
  CI_NOTES: { label: "Item note", type: "text", min: 2, max: 255 },
  ORD_NOTES: { label: "Order note", type: "text", min: 2, max: 255 },
  SHIP_TRACKING: { label: "Tracking number", type: "code", min: 6, max: 30 },
  CAR_NAME: { label: "Carrier name", type: "businessName", min: 2, max: 80 },
  CAR_SERVICE: { label: "Service", type: "businessName", min: 3, max: 80 },
  CAR_PHONE: { label: "Carrier phone", type: "phone" },
  CAR_TRACK_URL: { label: "Tracking URL", type: "url", max: 255 },
  CAR_RATE: { label: "Rate", type: "money", minValue: 0, maxValue: 100000 },
  WH_NAME: { label: "Warehouse name", type: "businessName", min: 3, max: 80 },
  WH_CITY: { label: "Warehouse city", type: "placeName", min: 3, max: 60 },
  WH_PHONE: { label: "Warehouse phone", type: "phone" },
  WH_CAPACITY: { label: "Capacity", type: "int", minValue: 1, maxValue: 1000000 },
  WH_MANAGER: { label: "Manager", type: "personName", min: 3, max: 80 },
  INV_QTY: { label: "Quantity", type: "int", minValue: 0, maxValue: 100000 },
  INV_REORDER_LVL: { label: "Reorder level", type: "int", minValue: 0, maxValue: 10000 },
  INV_BIN: { label: "Bin", type: "code", min: 2, max: 20 },
  SUP_NAME: { label: "Supplier name", type: "businessName", min: 3, max: 100 },
  SUP_CONTACT: { label: "Contact person", type: "personName", min: 3, max: 80 },
  SUP_EMAIL: { label: "Supplier email", type: "email", max: 120 },
  SUP_PHONE: { label: "Supplier phone", type: "phone" },
  SUP_COUNTRY: { label: "Country", type: "placeName", min: 3, max: 60 },
  PS_COST: { label: "Cost", type: "money", minValue: 0, exclusiveMin: true, maxValue: 10000000 },
  PS_LEAD_DAYS: { label: "Lead days", type: "int", minValue: 0, maxValue: 365 },
  PS_MIN_ORDER: { label: "Minimum order", type: "int", minValue: 1, maxValue: 10000 },
};

export type FieldErrors = Record<string, string>;

/**
 * Check a form. Returns cleaned values (trimmed, formatted) and an error per bad field.
 * Every listed column is required unless it is in `optional`.
 */
export function validateForm(
  values: Record<string, string | number | undefined | null>,
  columns: string[],
  optional: string[] = []
): { data: Record<string, string | number | null>; errors: FieldErrors; ok: boolean } {
  const data: Record<string, string | number | null> = {};
  const errors: FieldErrors = {};
  for (const col of columns) {
    const r = RULES[col];
    const raw = values[col] === undefined || values[col] === null ? "" : String(values[col]);
    if (raw.trim() === "") {
      if (optional.includes(col)) data[col] = null;
      else errors[col] = `${r.label} is required`;
      continue;
    }
    const out = TYPES[r.type](raw, r);
    if (out.error) {
      errors[col] = out.error;
      continue;
    }
    const len = typeof out.value === "string" ? out.value.length : null;
    if (len !== null && r.min && len < r.min) errors[col] = `${r.label} must be at least ${r.min} characters`;
    else if (len !== null && r.max && len > r.max) errors[col] = `${r.label} must be at most ${r.max} characters`;
    else data[col] = out.value as string | number;
  }
  return { data, errors, ok: Object.keys(errors).length === 0 };
}

/** Field errors the API sent back (e.g. "email already exists"), if any. */
export function apiFieldErrors(err: unknown): FieldErrors {
  return ((err as { fields?: FieldErrors })?.fields as FieldErrors) || {};
}
