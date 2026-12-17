// Generates demo activity by driving the real API (same routes the website calls):
// customers fill carts, apply coupons, check out with each payment method; the admin
// confirms bank transfers, ships, delivers and cancels; customers write reviews.
// Run right after `npm run db:init`.
const { startClient } = require("./_client");

const COUPON_PCT = { PRIVILEGE10: 10, SALON15: 15 };

// customer, address, items [productId, qty], coupon, payment method, admin steps afterwards
const ORDERS = [
  { c: 1, a: 1, items: [[1, 1], [6, 1]], pay: "Card", steps: ["ship:1", "deliver"], reviews: [[1, 5, "Quietly perfect", "The sunburst dial looks even better in person."], [6, 4, "Lovely green opening", "Fig and cypress are beautiful."]] },
  { c: 2, a: 2, items: [[6, 1]], pay: "Bank Transfer", notes: "Gift wrap please", steps: ["pay", "ship:2"], reviews: [[6, 5, "Elegant gift", "The bottle alone is a statement."]] },
  { c: 3, a: 3, items: [[17, 1], [18, 1], [13, 1]], coupon: "PRIVILEGE10", pay: "Cash on Delivery", steps: [] },
  { c: 4, a: 4, items: [[22, 2], [24, 1]], coupon: "SALON15", pay: "Cash on Delivery", steps: ["ship:3", "deliver"], reviews: [[22, 5, "Rich and smoky", "Lasts all evening."]] },
  { c: 5, a: 5, items: [[4, 1]], pay: "Card", steps: ["cancel"] },
  { c: 6, a: 6, items: [[12, 2], [14, 1], [25, 1]], coupon: "PRIVILEGE10", pay: "Card", steps: ["ship:1"] },
  { c: 7, a: 7, items: [[20, 1]], pay: "Bank Transfer", steps: [] },
  { c: 8, a: 8, items: [[9, 1], [10, 1]], pay: "Cash on Delivery", steps: ["cancel"] },
  { c: 1, a: 1, items: [[26, 1], [27, 1]], coupon: "SALON15", pay: "Card", steps: ["ship:2", "deliver"], reviews: [[27, 4, "Beautiful stone", "Lapis colour is deep and even."]] },
  { c: 2, a: 2, items: [[3, 1]], pay: "Card", steps: [] },
  { c: 4, a: 4, items: [[8, 2]], pay: "Cash on Delivery", steps: ["ship:3"] },
  { c: 6, a: 6, items: [[21, 1]], pay: "Card", steps: ["ship:1", "deliver"], reviews: [[21, 5, "Superb chronograph", "Pushers feel crisp, great finishing."]] },
  { c: 3, a: 3, items: [[15, 3], [23, 1]], coupon: "PRIVILEGE10", pay: "Bank Transfer", steps: ["pay", "ship:2", "deliver"] },
  { c: 5, a: 5, items: [[19, 2]], pay: "Cash on Delivery", steps: ["ship:1", "deliver"], reviews: [[19, 3, "Good but heavy", "Lovely colour, a little heavy on the cuff."]] },
];

// carts that are filled but never checked out (must NOT touch stock or revenue)
const OPEN_CARTS = [
  { c: 7, items: [[2, 1]] },
  { c: 8, items: [[7, 1]], notes: "Please include a sample" },
];

// independent re-calculation of what an order should cost (whole paisa)
function expectedTotal(items, prices, pct) {
  let cents = 0;
  for (const [pid, qty] of items) {
    const gross = Math.round(prices[pid] * 100) * qty;
    cents += gross - Math.round((gross * pct) / 100);
  }
  return cents / 100;
}

async function main() {
  const { api, close } = await startClient();
  const fail = [];
  try {
    const products = await api.get("/products");
    const prices = Object.fromEntries(products.map((p) => [p.PRODUCT_ID, p.PROD_PRICE]));
    const stockBefore = Object.fromEntries(products.map((p) => [p.PRODUCT_ID, p.STOCK]));
    const sold = {}; // productId -> units in non-cancelled orders

    for (const [n, o] of ORDERS.entries()) {
      const cid = o.c;
      for (const [pid, qty] of o.items) await api.post(`/customers/${cid}/cart/items`, { PRODUCT_ID: pid, CI_QTY: qty });
      const cart = await api.put(`/customers/${cid}/cart/coupon`, { CART_COUPON: o.coupon || "" });

      const pct = COUPON_PCT[o.coupon] || 0;
      const expect = expectedTotal(o.items, prices, pct);
      if (cart.TOTAL !== expect) fail.push(`order ${n + 1}: cart total ${cart.TOTAL} != expected ${expect}`);

      const order = await api.post("/orders", { CUSTOMER_ID: cid, ADDRESS_ID: o.a, PAY_METHOD: o.pay, ORD_NOTES: o.notes });
      if (order.ORD_TOTAL !== expect) fail.push(`order #${order.ORDER_ID}: total ${order.ORD_TOTAL} != expected ${expect}`);

      let shipId = null;
      for (const step of o.steps) {
        if (step === "pay") await api.put(`/payments/${order.ORDER_ID}`, { PAY_STATUS: "Completed", PAY_REF: `BT-${100000 + order.ORDER_ID}` });
        if (step.startsWith("ship")) shipId = (await api.post("/shipments", { ORDER_ID: order.ORDER_ID, CARRIER_ID: Number(step.split(":")[1]) })).SHIP_ID;
        if (step === "deliver") await api.put(`/shipments/${shipId}`, { SHIP_STATUS: "Delivered" });
        if (step === "cancel") await api.put(`/orders/${order.ORDER_ID}/status`, { ORD_STATUS: "Cancelled" });
      }
      if (!o.steps.includes("cancel")) for (const [pid, qty] of o.items) sold[pid] = (sold[pid] || 0) + qty;

      for (const [pid, rating, title, body] of o.reviews || []) {
        await api.post(`/products/${pid}/reviews`, { CUSTOMER_ID: cid, REV_RATING: rating, REV_TITLE: title, REV_BODY: body });
      }
      const final = await api.get(`/orders/${order.ORDER_ID}`);
      console.log(
        `#${String(order.ORDER_ID).padStart(2)}  ${final.CUST_FNAME.padEnd(9)} ${o.pay.padEnd(17)} ${(o.coupon || "-").padEnd(12)}` +
          ` PKR ${String(final.ORD_TOTAL).padStart(10)}  order=${final.ORD_STATUS.padEnd(9)} payment=${final.payment.PAY_STATUS}`
      );
    }

    for (const oc of OPEN_CARTS) {
      for (const [pid, qty] of oc.items) {
        await api.post(`/customers/${oc.c}/cart/items`, { PRODUCT_ID: pid, CI_QTY: qty, CI_NOTES: oc.notes });
      }
    }
    console.log(`\nLeft ${OPEN_CARTS.length} carts open (not ordered).`);

    // Inventory department check: stock after = stock before - units sold (cancelled orders give stock back)
    const after = await api.get("/products");
    for (const p of after) {
      const expected = stockBefore[p.PRODUCT_ID] - (sold[p.PRODUCT_ID] || 0);
      if (p.STOCK !== expected) fail.push(`stock of ${p.PROD_SKU}: ${p.STOCK} != expected ${expected}`);
    }
    console.log(`Inventory check: ${after.length} products compared against units sold.`);
  } finally {
    await close();
  }

  if (fail.length) {
    console.error("\nDEMO CHECKS FAILED:\n - " + fail.join("\n - "));
    process.exit(1);
  }
  console.log("Demo data created. All order totals and stock movements match the expected math.");
}

main().catch((err) => {
  console.error("Demo failed:", err.message);
  process.exit(1);
});
