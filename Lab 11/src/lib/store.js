// Plain functions with no React: storage, pricing and reviews.
// The localStorage keys match the Lab 3 store.
import { PRODUCTS } from '../data/products.js';

export const KEYS = { users: 'tn_users', session: 'tn_session', cart: 'tn_cart', reviews: 'tn_reviews', orders: 'tn_orders', promo: 'tn_promo' };
export const PROMOS = { FSWD10: 0.10, WELCOME5: 0.05 };
export const FREE_SHIPPING_FROM = 10000;
const SHIPPING = { standard: 250, express: 500 };

export function read(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
export const write = (key, value) => localStorage.setItem(key, JSON.stringify(value));

export const money = (n) => 'Rs ' + Math.round(n).toLocaleString('en-PK');
export const findProduct = (id) => PRODUCTS.find((p) => p.id === Number(id));
export const readCart = () => read(KEYS.cart, []).filter((l) => findProduct(l.id));

export async function hash(text) {
  if (window.crypto?.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  // fallback for pages not served over localhost/https (not secure, demo only)
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return 'x' + h;
}

export function totals(cart, code, shippingMethod = 'standard') {
  const lines = cart.map((l) => {
    const product = findProduct(l.id);
    return { ...l, product, total: product.price * l.qty };
  });
  const subtotal = lines.reduce((sum, l) => sum + l.total, 0);
  const discount = code ? Math.round(subtotal * PROMOS[code]) : 0;
  const afterDiscount = subtotal - discount;
  let shipping = 0;
  if (subtotal > 0) {
    shipping = SHIPPING[shippingMethod];
    if (shippingMethod === 'standard' && afterDiscount >= FREE_SHIPPING_FROM) shipping = 0;
  }
  return { lines, subtotal, code, discount, shipping, total: afterDiscount + shipping };
}

export const reviewsFor = (saved, id) => [...(saved[id] || []), ...findProduct(id).reviews];
export const average = (reviews) =>
  reviews.length ? reviews.reduce((sum, r) => sum + Number(r.rating), 0) / reviews.length : 0;
