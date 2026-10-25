// Cart totals: same rules as the Lab 3 front end.
//   promo codes: FSWD10 (10%), WELCOME5 (5%)
//   shipping: standard Rs 250 (free from Rs 10,000 after discount), express Rs 500

const { HttpError } = require('./validate');

const PROMOS = { FSWD10: 0.10, WELCOME5: 0.05 };
const SHIPPING = { standard: 250, express: 500 };
const FREE_SHIPPING_FROM = 10000;

function totals(lines, { promoCode, shippingMethod = 'standard' } = {}) {
  const code = promoCode ? String(promoCode).trim().toUpperCase() : null;
  if (code && !PROMOS[code]) throw new HttpError(400, `Promo code "${code}" is not valid`);
  if (!SHIPPING[shippingMethod]) throw new HttpError(400, `shippingMethod must be one of: ${Object.keys(SHIPPING).join(', ')}`);

  const subtotal = lines.reduce((sum, l) => sum + l.price * l.qty, 0);
  const discount = code ? Math.round(subtotal * PROMOS[code]) : 0;
  let shipping = 0;
  if (subtotal > 0) {
    shipping = SHIPPING[shippingMethod];
    if (shippingMethod === 'standard' && subtotal - discount >= FREE_SHIPPING_FROM) shipping = 0;
  }
  return { subtotal, promoCode: code, discount, shippingMethod, shipping, total: subtotal - discount + shipping };
}

module.exports = { totals, PROMOS, SHIPPING, FREE_SHIPPING_FROM };
