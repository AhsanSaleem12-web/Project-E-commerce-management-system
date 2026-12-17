// Creates the database (if missing), then runs db/schema.sql and db/seed.sql.
// WARNING: schema.sql drops and recreates every table.
const fs = require("fs");
const path = require("path");
const mysql = require("mysql2/promise");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

async function main() {
  const dbName = process.env.DB_NAME || "laverno";
  const host = process.env.DB_HOST || "localhost";
  const conn = await mysql.createConnection({
    host,
    // allowed only for a database on this machine (see src/db.js)
    allowPublicKeyRetrieval: ["localhost", "127.0.0.1", "::1"].includes(host),
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    multipleStatements: true,
  });

  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await conn.query(`USE \`${dbName}\``);

  for (const file of ["schema.sql", "seed.sql"]) {
    const sql = fs.readFileSync(path.join(__dirname, "..", "db", file), "utf8");
    await conn.query(sql);
    console.log(`✓ ran ${file}`);
  }

  await conn.end();
  console.log(`Database "${dbName}" is ready.`);
}

main().catch((err) => {
  console.error("Database init failed:", err.message);
  process.exit(1);
});
