process.env.FLOW_LOG = 'off';
// tests run against a real PostgreSQL database and wipe it first. Point TEST_DATABASE_URL at a throw-away database.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || 'postgresql://postgres@localhost:5432/technest_test';
process.env.DB_RESET = 'true';
const test = require('node:test');
const assert = require('node:assert');
require('reflect-metadata');
const { NestFactory } = require('@nestjs/core');
const { AppModule } = require('../dist/app.module');
const { setupApp } = require('../dist/setup');

let app;
let base;
const ADMIN = { 'x-role': 'admin' };

test.before(async () => {
  app = await NestFactory.create(AppModule, { logger: false });
  setupApp(app);
  await app.listen(0);
  base = `http://localhost:${app.getHttpServer().address().port}/api`;
});
test.after(() => app.close());

const call = async (method, path, body, headers = {}) => {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: body ? JSON.stringify(body) : undefined
  });
  return { status: res.status, headers: res.headers, body: await res.json() };
};

test('interceptor adds X-Response-Time', async () => {
  const r = await call('GET', '/products');
  assert.strictEqual(r.status, 200);
  assert.match(r.headers.get('x-response-time'), /^\d+ms$/);
});

test('guard: product changes need x-role: admin', async () => {
  const good = { name: 'Webcam HD', category: 'Cameras', price: 3000, stock: 5 };
  const denied = await call('POST', '/products', good);
  assert.strictEqual(denied.status, 403);
  assert.strictEqual(denied.body.statusCode, 403);
  assert.strictEqual((await call('DELETE', '/products/1')).status, 403);
  const ok = await call('POST', '/products', good, ADMIN);
  assert.strictEqual(ok.status, 201);
  assert.strictEqual((await call('GET', '/products')).status, 200); // reading stays public
});

test('pipe: ParseIntPipe, DTO validation, trimming and unknown fields', async () => {
  assert.strictEqual((await call('GET', '/products/abc')).status, 400);

  const bad = await call('POST', '/products', { name: 'x', price: -5, stock: 1.5 }, ADMIN);
  assert.strictEqual(bad.status, 400);
  assert.ok(Array.isArray(bad.body.message) && bad.body.message.length >= 3);

  const created = await call('POST', '/products', { name: '  Desk Lamp  ', category: 'Home', price: 1200, stock: 3, hacked: true }, ADMIN);
  assert.strictEqual(created.status, 201);
  assert.strictEqual(created.body.data.name, 'Desk Lamp');
  assert.strictEqual(created.body.data.hacked, undefined);

  const id = created.body.data.id;
  const upd = await call('PUT', `/products/${id}`, { price: 999 }, ADMIN);
  assert.strictEqual(upd.body.data.price, 999);
  assert.strictEqual((await call('PUT', `/products/${id}`, { price: 0 }, ADMIN)).status, 400);
});

test('exception filter: one JSON error shape', async () => {
  const r = await call('GET', '/products/9999');
  assert.strictEqual(r.status, 404);
  assert.deepStrictEqual(Object.keys(r.body).sort(), ['message', 'path', 'statusCode', 'timestamp']);
  assert.strictEqual(r.body.path, '/api/products/9999');
  const unknownRoute = await call('GET', '/nothing-here');
  assert.strictEqual(unknownRoute.status, 404);
  assert.strictEqual(unknownRoute.body.statusCode, 404);
});

test('reviews validate rating and update the average', async () => {
  assert.strictEqual((await call('POST', '/products/4/reviews', { name: 'Ali', rating: 9, text: 'ok' })).status, 400);
  assert.strictEqual((await call('POST', '/products/4/reviews', { name: 'Ali', rating: 4, text: 'Works well' })).status, 201);
  const p = await call('GET', '/products/4');
  assert.strictEqual(p.body.data.rating, 4);
});

test('cart limit of 10, checkout and cancel', async () => {
  assert.strictEqual((await call('POST', '/cart', { productId: 8, qty: 11 })).status, 400);
  await call('POST', '/cart', { productId: 8, qty: 2 });
  const cart = await call('POST', '/cart', { productId: 1, qty: 1 });
  assert.strictEqual(cart.body.data.subtotal, 18999 * 2 + 7999);

  assert.strictEqual((await call('POST', '/orders', { shipName: 'Sh' })).status, 400);
  const order = await call('POST', '/orders', { shipName: 'Shahrukh Kaleem', address: 'Street 5, DHA', city: 'Lahore' });
  assert.strictEqual(order.status, 201);
  assert.strictEqual((await call('GET', '/products/8')).body.data.stock, 6);
  assert.strictEqual((await call('POST', `/orders/${order.body.data.id}/cancel`)).body.data.status, 'cancelled');
  assert.strictEqual((await call('GET', '/products/8')).body.data.stock, 8);
});

