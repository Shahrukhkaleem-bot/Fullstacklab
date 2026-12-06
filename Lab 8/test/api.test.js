const test = require('node:test');
const assert = require('node:assert');
require('reflect-metadata');
const { NestFactory } = require('@nestjs/core');
const { AppModule } = require('../dist/app.module');

let app;
let base;

test.before(async () => {
  app = await NestFactory.create(AppModule, { logger: false });
  app.setGlobalPrefix('api');
  await app.listen(0);
  base = `http://localhost:${app.getHttpServer().address().port}/api`;
});
test.after(() => app.close());

const call = async (method, path, body) => {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  return { status: res.status, body: await res.json() };
};

test('lists and filters products', async () => {
  const all = await call('GET', '/products');
  assert.strictEqual(all.status, 200);
  assert.strictEqual(all.body.total, 8);
  const audio = await call('GET', '/products?category=Audio&sort=price-asc');
  assert.strictEqual(audio.body.total, 3);
  assert.ok(audio.body.data[0].price <= audio.body.data[1].price);
});

test('product CRUD with validation and 404', async () => {
  const bad = await call('POST', '/products', { name: 'x' });
  assert.strictEqual(bad.status, 400);
  const created = await call('POST', '/products', { name: 'Webcam HD', category: 'Cameras', price: 3000, stock: 5 });
  assert.strictEqual(created.status, 201);
  const id = created.body.data.id;
  const updated = await call('PUT', `/products/${id}`, { price: 2500 });
  assert.strictEqual(updated.body.data.price, 2500);
  assert.strictEqual((await call('DELETE', `/products/${id}`)).status, 200);
  assert.strictEqual((await call('GET', `/products/${id}`)).status, 404);
  assert.strictEqual((await call('GET', '/products/abc')).status, 400);
});

test('reviews change the product rating', async () => {
  const r = await call('POST', '/products/4/reviews', { name: 'Ali', rating: 4, text: 'Works well' });
  assert.strictEqual(r.status, 201);
  assert.strictEqual((await call('POST', '/products/4/reviews', { name: 'Ali', rating: 9, text: 'x' })).status, 400);
  const p = await call('GET', '/products/4');
  assert.strictEqual(p.body.data.rating, 4);
  assert.strictEqual(p.body.data.reviews, 1);
});

test('cart, checkout and cancel adjust stock', async () => {
  assert.strictEqual((await call('POST', '/cart', { productId: 8, qty: 99 })).status, 400);
  await call('POST', '/cart', { productId: 8, qty: 2 });
  const cart = await call('POST', '/cart', { productId: 1, qty: 1 });
  assert.strictEqual(cart.body.data.subtotal, 18999 * 2 + 7999);

  assert.strictEqual((await call('POST', '/orders', { shipName: 'Sh' })).status, 400);
  const order = await call('POST', '/orders', { shipName: 'Shahrukh Kaleem', address: 'Street 5, DHA', city: 'Lahore' });
  assert.strictEqual(order.status, 201);
  assert.strictEqual(order.body.data.total, 45997);
  assert.strictEqual((await call('GET', '/products/8')).body.data.stock, 6);
  assert.strictEqual((await call('GET', '/cart')).body.data.count, 0);
  assert.strictEqual((await call('POST', '/orders', { shipName: 'Shahrukh Kaleem', address: 'Street 5, DHA', city: 'Lahore' })).status, 400);

  const cancelled = await call('POST', `/orders/${order.body.data.id}/cancel`);
  assert.strictEqual(cancelled.body.data.status, 'cancelled');
  assert.strictEqual((await call('GET', '/products/8')).body.data.stock, 8);
  assert.strictEqual((await call('GET', '/orders/TN-9999')).status, 404);
});
