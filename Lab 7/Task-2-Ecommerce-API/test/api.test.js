// Run with: npm test
// Uses a temporary database file, so the real data/technest.db is not touched.
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { openDatabase } = require('../src/db');
const { createApp } = require('../src/app');

const dbFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'technest-')), 'test.db');
let db;
let server;
let base;

function start() {
  db = openDatabase(dbFile);
  return new Promise((resolve) => {
    server = createApp(db).listen(0, () => {
      base = `http://localhost:${server.address().port}`;
      resolve();
    });
  });
}
function stop() {
  return new Promise((resolve) => server.close(() => { db.close(); resolve(); }));
}

before(start);
after(async () => {
  await stop();
  fs.rmSync(path.dirname(dbFile), { recursive: true, force: true });
});

async function call(method, url, body, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(base + url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: res.status, body: await res.json() };
}

let userToken;
let adminToken;
let orderId;

test('signup, login, me, logout', async () => {
  const bad = await call('POST', '/api/auth/signup', { name: 'Al', email: 'x', password: '1' });
  assert.equal(bad.status, 400);
  assert.equal(bad.body.details.length, 3);

  const signup = await call('POST', '/api/auth/signup', { name: 'Test Buyer', email: 'Buyer@Test.pk', password: 'secret12' });
  assert.equal(signup.status, 201);
  assert.ok(signup.body.token);
  assert.equal((await call('POST', '/api/auth/signup', { name: 'Again', email: 'buyer@test.pk', password: 'secret12' })).status, 409);

  assert.equal((await call('POST', '/api/auth/login', { email: 'buyer@test.pk', password: 'wrong' })).status, 401);
  const login = await call('POST', '/api/auth/login', { email: 'buyer@test.pk', password: 'secret12' });
  assert.equal(login.status, 200);
  userToken = login.body.token;

  const me = await call('GET', '/api/auth/me', undefined, userToken);
  assert.equal(me.body.user.email, 'buyer@test.pk');
  assert.equal((await call('GET', '/api/auth/me')).status, 401);

  const out = await call('POST', '/api/auth/logout', undefined, signup.body.token);
  assert.equal(out.status, 200);
  assert.equal((await call('GET', '/api/auth/me', undefined, signup.body.token)).status, 401);

  adminToken = (await call('POST', '/api/auth/login', { email: 'admin@technest.pk', password: 'admin123' })).body.token;
  const row = db.prepare("SELECT password_hash FROM users WHERE email = 'buyer@test.pk'").get();
  assert.ok(!row.password_hash.includes('secret12'));
});

test('product listing, filters, sorting, details', async () => {
  const all = await call('GET', '/api/products');
  assert.equal(all.body.total, 12);
  assert.equal((await call('GET', '/api/products?category=Audio')).body.total, 3);
  assert.equal((await call('GET', '/api/products?q=keyboard')).body.data[0].name, 'Mechanical Keyboard');
  assert.equal((await call('GET', '/api/products?sort=price-asc')).body.data[0].name, 'Tablet Stand');
  assert.equal((await call('GET', '/api/products?maxPrice=4000')).body.total, 3);
  assert.equal((await call('GET', '/api/products?sort=bad')).status, 400);
  const page = await call('GET', '/api/products?limit=5&page=3');
  assert.equal(page.body.data.length, 2);

  const one = await call('GET', '/api/products/1');
  assert.equal(one.body.data.reviews, 2);
  assert.equal(one.body.data.rating, 4.5);
  assert.equal((await call('GET', '/api/products/999')).status, 404);
  assert.ok((await call('GET', '/api/products/categories')).body.data.some((c) => c.name === 'Wearables'));
});

test('product management is admin only', async () => {
  const body = { name: 'Webcam 1080p', category: 'Cameras', price: 6999, stock: 10, description: 'Full HD webcam with mic' };
  assert.equal((await call('POST', '/api/products', body)).status, 401);
  assert.equal((await call('POST', '/api/products', body, userToken)).status, 403);
  const created = await call('POST', '/api/products', body, adminToken);
  assert.equal(created.status, 201);
  const id = created.body.data.id;
  assert.equal((await call('PUT', `/api/products/${id}`, { price: 5999 }, adminToken)).body.data.price, 5999);
  assert.equal((await call('POST', '/api/products', { name: 'X' }, adminToken)).status, 400);
  assert.equal((await call('DELETE', `/api/products/${id}`, undefined, adminToken)).status, 200);
  assert.equal((await call('GET', `/api/products/${id}`)).status, 404);
});

test('reviews', async () => {
  assert.equal((await call('POST', '/api/products/3/reviews', { rating: 5, text: 'Great keyboard' })).status, 401);
  const added = await call('POST', '/api/products/3/reviews', { rating: 4, text: 'Great keyboard for labs' }, userToken);
  assert.equal(added.status, 201);
  assert.equal(added.body.data.name, 'Test Buyer');
  assert.equal((await call('POST', '/api/products/3/reviews', { rating: 5, text: 'Second review' }, userToken)).status, 409);
  assert.equal((await call('POST', '/api/products/4/reviews', { rating: 9, text: 'too high' }, userToken)).status, 400);
  const list = await call('GET', '/api/products/3/reviews');
  assert.equal(list.body.data.length, 2);
  const edited = await call('PUT', `/api/reviews/${added.body.data.id}`, { rating: 5 }, userToken);
  assert.equal(edited.body.data.rating, 5);
});

test('cart: add, update, remove, clear, totals', async () => {
  assert.equal((await call('GET', '/api/cart')).status, 401);
  let r = await call('POST', '/api/cart/items', { productId: 1, qty: 2 }, userToken);
  assert.equal(r.status, 201);
  r = await call('POST', '/api/cart/items', { productId: 8 }, userToken);
  assert.equal(r.body.cart.itemCount, 3);
  assert.equal(r.body.cart.subtotal, 2 * 7999 + 18999);
  assert.equal(r.body.cart.shipping, 0); // over Rs 10,000

  assert.equal((await call('POST', '/api/cart/items', { productId: 8, qty: 50 }, userToken)).status, 409);
  assert.equal((await call('POST', '/api/cart/items', { productId: 999 }, userToken)).status, 404);

  r = await call('PUT', '/api/cart/items/1', { qty: 1 }, userToken);
  assert.equal(r.body.cart.subtotal, 7999 + 18999);
  assert.equal((await call('PUT', '/api/cart/items/1', { qty: 0 }, userToken)).status, 400);

  const promo = await call('GET', '/api/cart?promo=fswd10&shipping=express', undefined, userToken);
  assert.equal(promo.body.discount, Math.round((7999 + 18999) * 0.1));
  assert.equal(promo.body.shipping, 500);
  assert.equal((await call('GET', '/api/cart?promo=FAKE', undefined, userToken)).status, 400);

  await call('POST', '/api/cart/items', { productId: 12 }, userToken);
  r = await call('DELETE', '/api/cart/items/12', undefined, userToken);
  assert.equal(r.body.cart.items.length, 2);
  assert.equal((await call('DELETE', '/api/cart/items/12', undefined, userToken)).status, 404);
});

test('checkout creates an order and reduces stock', async () => {
  const stockBefore = (await call('GET', '/api/products/8')).body.data.stock;
  const bad = await call('POST', '/api/orders', { name: 'T', phone: '123', city: 'Mars', paymentMethod: 'bitcoin' }, userToken);
  assert.equal(bad.status, 400);

  const order = await call('POST', '/api/orders', {
    name: 'Test Buyer', phone: '0312-3456789', address: 'House 12, Street 4, G-9/1', city: 'Islamabad',
    postal: '44000', shippingMethod: 'express', paymentMethod: 'cod', promoCode: 'FSWD10'
  }, userToken);
  assert.equal(order.status, 201);
  const subtotal = 7999 + 18999;
  const discount = Math.round(subtotal * 0.1);
  assert.equal(order.body.data.total, subtotal - discount + 500);
  assert.equal(order.body.data.items.length, 2);
  orderId = order.body.data.id;

  assert.equal((await call('GET', '/api/products/8')).body.data.stock, stockBefore - 1);
  assert.equal((await call('GET', '/api/cart', undefined, userToken)).body.items.length, 0);
  assert.equal((await call('POST', '/api/orders', { name: 'Test Buyer', phone: '0312-3456789', address: 'House 12, Street 4', city: 'Lahore', postal: '54000', paymentMethod: 'cod' }, userToken)).status, 400);
});

test('order history, status and cancel', async () => {
  const mine = await call('GET', '/api/orders', undefined, userToken);
  assert.equal(mine.body.count, 1);
  assert.equal((await call('GET', `/api/orders/${orderId}`, undefined, userToken)).body.data.status, 'pending');

  const other = (await call('POST', '/api/auth/signup', { name: 'Other User', email: 'other@test.pk', password: 'secret12' })).body.token;
  assert.equal((await call('GET', `/api/orders/${orderId}`, undefined, other)).status, 404);
  assert.equal((await call('PUT', `/api/orders/${orderId}/status`, { status: 'shipped' }, userToken)).status, 403);

  const stockBefore = (await call('GET', '/api/products/1')).body.data.stock;
  const cancelled = await call('POST', `/api/orders/${orderId}/cancel`, undefined, userToken);
  assert.equal(cancelled.body.data.status, 'cancelled');
  assert.equal((await call('GET', '/api/products/1')).body.data.stock, stockBefore + 1);
  assert.equal((await call('POST', `/api/orders/${orderId}/cancel`, undefined, userToken)).status, 409);
  assert.equal((await call('PUT', `/api/orders/${orderId}/status`, { status: 'shipped' }, adminToken)).status, 409);
});

test('data persists after the server and database restart', async () => {
  await call('POST', '/api/cart/items', { productId: 5, qty: 2 }, userToken);
  await stop();
  await start(); // reopen the same database file

  const login = await call('POST', '/api/auth/login', { email: 'buyer@test.pk', password: 'secret12' });
  assert.equal(login.status, 200);
  const token = login.body.token;
  assert.equal((await call('GET', '/api/orders', undefined, token)).body.data[0].id, orderId);
  assert.equal((await call('GET', '/api/products/3/reviews')).body.data.length, 2);
  const cart = await call('GET', '/api/cart', undefined, token);
  assert.equal(cart.body.items[0].productId, 5);
  assert.equal(cart.body.items[0].qty, 2);
  assert.equal((await call('GET', '/api/products')).body.total, 12);
});

test('bad input and unknown routes', async () => {
  assert.equal((await call('GET', '/api/products/abc')).status, 400);
  assert.equal((await call('GET', '/api/nothing')).status, 404);
  const res = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{oops' });
  assert.equal(res.status, 400);
});
