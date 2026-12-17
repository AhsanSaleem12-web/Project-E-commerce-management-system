// Wrap async route handlers so thrown errors reach the error middleware.
const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Error with an HTTP status, e.g. throw httpError(404, "Not found")
function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// Reject a value that another row already uses (case-insensitive). excludeId skips the row being edited.
async function ensureUnique(query, table, col, value, label, idCol, excludeId) {
  if (value === undefined || value === null) return;
  const rows = await query(
    `SELECT ${idCol} FROM ${table} WHERE LOWER(${col}) = LOWER(?) ${excludeId ? `AND ${idCol} <> ?` : ""} LIMIT 1`,
    excludeId ? [value, excludeId] : [value]
  );
  if (rows.length) {
    const err = httpError(409, `${label} "${value}" already exists`);
    err.fields = { [col]: `${label} already exists` };
    throw err;
  }
}

// Route ids must be positive whole numbers
function idParam(value, label = "id") {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) throw httpError(400, `Invalid ${label}`);
  return n;
}

module.exports = { ah, httpError, ensureUnique, idParam };
