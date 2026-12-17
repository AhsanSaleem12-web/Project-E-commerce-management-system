const express = require("express");
const cors = require("cors");
require("dotenv").config();

const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN || "http://localhost:3000" }));
app.use(express.json());

app.get("/api/health", (req, res) => res.json({ ok: true }));

app.use("/api", require("./routes/catalog"));
app.use("/api", require("./routes/customers"));
app.use("/api", require("./routes/orders"));
app.use("/api", require("./routes/stock"));

app.use((req, res) => res.status(404).json({ error: "Route not found" }));

// Central error handler: our httpErrors keep their status, MySQL errors become readable 400/409s
app.use((err, req, res, next) => {
  if (err.code === "ER_DUP_ENTRY") return res.status(409).json({ error: "A record with that unique value already exists." });
  if (err.code === "ER_NO_REFERENCED_ROW_2") return res.status(400).json({ error: "Referenced record does not exist." });
  if (err.code === "ER_ROW_IS_REFERENCED_2") return res.status(409).json({ error: "Record is in use by other data." });
  if (err.code === "ER_CHECK_CONSTRAINT_VIOLATED") {
    // the database's own CHECK caught a bad value (the API rules should normally catch it first)
    const name = (String(err.sqlMessage).match(/'([^']+)'/) || [])[1] || "constraint";
    return res.status(400).json({ error: `The database rejected an invalid value (${name}).` });
  }
  if (err.type === "entity.parse.failed") return res.status(400).json({ error: "Request body is not valid JSON." });
  if (err.code === "ECONNREFUSED") return res.status(503).json({ error: "Cannot reach MySQL. Is the database running?" });
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? "Server error" : err.message, ...(err.fields ? { fields: err.fields } : {}) });
});

module.exports = app;

// `npm start` runs this file directly; the demo/verify scripts import the app instead.
if (require.main === module) {
  const PORT = Number(process.env.PORT || 5000);
  app.listen(PORT, () => console.log(`LA VER'nO API running on http://localhost:${PORT}/api`));
}
