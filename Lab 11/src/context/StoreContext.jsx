// Shared state for the whole app: cart, account, promo code, reviews, orders and toasts.
import { createContext, useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { KEYS, PROMOS, findProduct, hash, read, readCart, totals, write } from '../lib/store.js';

const StoreContext = createContext(null);
export const useStore = () => useContext(StoreContext);

let toastId = 0;

export function StoreProvider({ children }) {
  const [cart, setCart] = useState(readCart);
  const [user, setUser] = useState(() => read(KEYS.session, null));
  const [promo, setPromo] = useState(() => sessionStorage.getItem(KEYS.promo));
  const [savedReviews, setSavedReviews] = useState(() => read(KEYS.reviews, {}));
  const [orders, setOrders] = useState(() => read(KEYS.orders, []));
  const [toasts, setToasts] = useState([]);

  // keep the cart in sync if another tab changes it
  useEffect(() => {
    const sync = (e) => { if (e.key === KEYS.cart) setCart(readCart()); };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  const dismissToast = (id) => setToasts((list) => list.filter((t) => t.id !== id));
  function toast(message, type = 'dark') {
    const id = ++toastId;
    setToasts((list) => [...list, { id, message, type }]);
    setTimeout(() => dismissToast(id), 3000);
  }

  const saveCart = (next) => { write(KEYS.cart, next); setCart(next); };
  const clampQty = (id, qty) => Math.max(1, Math.min(Number(qty) || 1, findProduct(id).stock));

  function addToCart(id, qty = 1) {
    const product = findProduct(id);
    const current = cart.find((l) => l.id === id)?.qty ?? 0;
    if (current >= product.stock) { toast(`Only ${product.stock} of ${product.name} in stock.`, 'warning'); return; }
    const newQty = Math.min(current + qty, product.stock);
    saveCart(current ? cart.map((l) => (l.id === id ? { ...l, qty: newQty } : l)) : [...cart, { id, qty: newQty }]);
    toast(<><i className="bi bi-check-circle-fill" /> <b>{product.name}</b> added to cart. <Link to="/cart" className="link-light fw-semibold">View cart</Link></>, 'success');
  }
  const setQty = (id, qty) => saveCart(cart.map((l) => (l.id === id ? { ...l, qty: clampQty(id, qty) } : l)));
  const removeFromCart = (id) => {
    saveCart(cart.filter((l) => l.id !== id));
    toast(<>Removed <b>{findProduct(id).name}</b> from your cart.</>, 'secondary');
  };

  const removePromo = () => { sessionStorage.removeItem(KEYS.promo); setPromo(null); };
  function applyPromo(input) {
    const code = input.trim().toUpperCase();
    if (!PROMOS[code]) return false;
    sessionStorage.setItem(KEYS.promo, code);
    setPromo(code);
    return true;
  }
  const clearCart = () => { saveCart([]); removePromo(); };

  const startSession = (account) => {
    const session = { name: account.name, email: account.email };
    write(KEYS.session, session);
    setUser(session);
  };
  async function signup({ name, email, password }) {
    const address = email.trim().toLowerCase();
    const users = read(KEYS.users, []);
    if (users.some((u) => u.email === address)) throw new Error('An account with this email already exists. Try logging in.');
    const account = { name: name.trim(), email: address, pass: await hash(password), created: new Date().toISOString() };
    write(KEYS.users, [...users, account]);
    startSession(account);
  }
  async function login(email, password) {
    const address = email.trim().toLowerCase();
    const account = read(KEYS.users, []).find((u) => u.email === address);
    if (!account || account.pass !== (await hash(password))) throw new Error('Incorrect email or password.');
    startSession(account);
  }
  const logout = () => { localStorage.removeItem(KEYS.session); setUser(null); };

  function addReview(id, review) {
    const next = { ...savedReviews, [id]: [{ ...review, date: new Date().toISOString().slice(0, 10) }, ...(savedReviews[id] || [])] };
    write(KEYS.reviews, next);
    setSavedReviews(next);
    toast(<><i className="bi bi-star-fill" /> Thanks! Your review was posted.</>, 'success');
  }

  function placeOrder(details) {
    const t = totals(cart, promo, details.shippingMethod);
    const order = {
      id: 'TN-' + Date.now().toString().slice(-8),
      date: new Date().toISOString(),
      user: user?.email,
      items: t.lines.map((l) => ({ id: l.id, name: l.product.name, qty: l.qty, price: l.product.price })),
      subtotal: t.subtotal, discount: t.discount, shipping: t.shipping, total: t.total,
      shipTo: { name: details.name, phone: details.phone, address: details.address, city: details.city, postal: details.postal },
      payment: details.payment
    };
    const next = [order, ...orders];
    write(KEYS.orders, next);
    setOrders(next);
    clearCart();
    return order;
  }

  const value = {
    cart, cartCount: cart.reduce((sum, l) => sum + l.qty, 0), addToCart, setQty, removeFromCart, clearCart,
    promo, applyPromo, removePromo,
    user, signup, login, logout,
    savedReviews, addReview,
    myOrders: orders.filter((o) => o.user === user?.email), placeOrder,
    toasts, toast, dismissToast
  };
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
