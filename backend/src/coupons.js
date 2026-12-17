// The ERD stores the code a customer applied in CART.CART_COUPON and the
// resulting amount per line in ORDER_ITEM.OI_DISCOUNT. There is no coupon
// table, so the accepted codes and their percentage live here.
const COUPONS = {
  PRIVILEGE10: 10,
  SALON15: 15,
};

function couponPercent(code) {
  if (!code) return 0;
  return COUPONS[String(code).trim().toUpperCase()] || 0;
}

// Money math for one cart/order line, done in whole paisa (cents) so totals
// never drift: discount = round(gross * pct / 100), line = gross - discount.
// The cart page and checkout both use this, so what the shopper sees is what is saved.
function lineAmounts(unitPrice, qty, pct) {
  const grossCents = Math.round(Number(unitPrice) * 100) * Number(qty);
  const discountCents = Math.round((grossCents * pct) / 100);
  return {
    grossCents,
    discountCents,
    lineCents: grossCents - discountCents,
  };
}

const toMoney = (cents) => cents / 100;

module.exports = { COUPONS, couponPercent, lineAmounts, toMoney };
