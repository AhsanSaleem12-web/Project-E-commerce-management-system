// Starts the real Express app on a free port inside this process and returns a
// tiny HTTP client, so scripts exercise exactly the same routes the website uses.
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });
const app = require("../src/server");
const { pool } = require("../src/db");

async function startClient() {
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}/api`;

  async function call(method, url, body) {
    const res = await fetch(base + url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(`${method} ${url} -> ${res.status} ${data.error || ""}`);
      err.status = res.status;
      throw err;
    }
    return data;
  }

  const api = {
    get: (u) => call("GET", u),
    post: (u, b) => call("POST", u, b),
    put: (u, b) => call("PUT", u, b),
    del: (u) => call("DELETE", u),
  };

  async function close() {
    await new Promise((r) => server.close(r));
    await pool.end();
  }

  return { api, close, pool };
}

module.exports = { startClient };
