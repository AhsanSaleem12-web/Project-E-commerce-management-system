const mysql = require("mysql2/promise");
require("dotenv").config();

const host = process.env.DB_HOST || "localhost";

// MySQL 8 uses caching_sha2_password. Fetching the server's key without TLS is
// only allowed when the database is on this machine.
const isLocal = ["localhost", "127.0.0.1", "::1"].includes(host);

const pool = mysql.createPool({
  host,
  allowPublicKeyRetrieval: isLocal,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || "root",
  password: process.env.DB_PASSWORD || "",
  database: process.env.DB_NAME || "laverno",
  waitForConnections: true,
  connectionLimit: 10,
  decimalNumbers: true, // return DECIMAL columns as JS numbers
  dateStrings: true, // return DATE/DATETIME as strings
});

async function query(sql, params = []) {
  const [rows] = await pool.query(sql, params);
  return rows;
}

// Run several statements in one transaction: fn receives a connection.
async function transaction(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

module.exports = { pool, query, transaction };
