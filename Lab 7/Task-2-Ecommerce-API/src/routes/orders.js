// Checkout and order history

const crypto = require('crypto');
const express = require('express');
const { validOrThrow, HttpError } = require('../utils/validate');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { totals } = require('../utils/pricing');

const CITIES = ['Islamabad', 'Rawalpindi', 'Lahore', 'Karachi', 'Peshawar', 'Quetta', 'Multan', 'Faisalabad'];
const STATUSES = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];

const checkoutRules = {
  name: { type: 'string', required: true, min: 3, max: 60 },
  phone: { type: 'string', required: true, pattern: /^(\+92|0)3\d{2}\s?-?\d{7}$/, message: 'phone must look like 0312-3456789' },
  address: { type: 'string', required: true, min: 8, max: 200 },
  city: { type: 'string', required: true, oneOf: CITIES },
  postal: { type: 'string', required: true, pattern: /^\d{5}$/, message: 'postal must be 5 digits' },
  shippingMethod: { type: 'string', oneOf: ['standard', 'express'] },
  paymentMethod: { type: 'string', required: true, oneOf: ['cod', 'card'] },
  promoCode: { type: 'string', max: 20 }
};

module.exports = (db) => {
  const router = express.Router();
  router.use(requireAuth);

  const getOrder = (id) => {
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
    if (!order) throw new HttpError(404, `Order ${id} not found`);
    return order;
  };

  const toOrder = (o) => ({
    id: o.id,
    status: o.status,
    createdAt: o.created_at,
    items: db.prepare('SELECT product_id AS productId, name, price, qty, price * qty AS lineTotal FROM order_items WHERE order_id = ?').all(o.id),
    subtotal: o.subtotal,
    promoCode: o.promo_code,
    discount: o.discount,
    shippingMethod: o.shipping_method,
    shipping: o.shipping,
    total: o.total,
    paymentMethod: o.payment_method,
    shipTo: { name: o.ship_name, phone: o.phone, address: o.address, city: o.city, postal: o.postal }
  });

  const canSee = (req, order) => order.user_id === req.user.id || req.user.role === 'admin';

  // POST /api/orders  - checkout: turns the cart into an order
  router.post('/', (req, res) => {
    const body = validOrThrow(req.body, checkoutRules);
    const shippingMethod = body.shippingMethod || 'standard';

    const order = db.transaction(() => {
      const cart = db.prepare(`SELECT c.product_id, c.qty, p.name, p.price, p.stock
                               FROM cart_items c JOIN products p ON p.id = c.product_id
                               WHERE c.user_id = ?`).all(req.user.id);
      if (!cart.length) throw new HttpError(400, 'Your cart is empty');
      const short = cart.filter((l) => l.qty > l.stock);
      if (short.length) {
        throw new HttpError(409, 'Some items are no longer in stock', short.map((l) => `${l.name}: only ${l.stock} left, you have ${l.qty}`));
      }

      const t = totals(cart, { promoCode: body.promoCode, shippingMethod });
      const id = 'TN-' + Date.now().toString(36).toUpperCase() + crypto.randomBytes(2).toString('hex').toUpperCase();
      db.prepare(`INSERT INTO orders (id, user_id, subtotal, discount, shipping, total, promo_code, shipping_method, payment_method,
                                      ship_name, phone, address, city, postal)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(id, req.user.id, t.subtotal, t.discount, t.shipping, t.total, t.promoCode, shippingMethod, body.paymentMethod,
          body.name, body.phone, body.address, body.city, body.postal);

      const addItem = db.prepare('INSERT INTO order_items (order_id, product_id, name, price, qty) VALUES (?, ?, ?, ?, ?)');
      const takeStock = db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?');
      for (const l of cart) {
        addItem.run(id, l.product_id, l.name, l.price, l.qty);
        takeStock.run(l.qty, l.product_id);
      }
      db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(req.user.id);
      return getOrder(id);
    })();

    res.status(201).json({ message: 'Order placed', data: toOrder(order) });
  });

  // GET /api/orders  - my orders (admin sees all, ?status= to filter)
  router.get('/', (req, res) => {
    const where = [];
    const params = [];
    if (req.user.role !== 'admin') { where.push('user_id = ?'); params.push(req.user.id); }
    if (req.query.status) { where.push('status = ?'); params.push(req.query.status); }
    const rows = db.prepare(`SELECT * FROM orders ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY created_at DESC, rowid DESC`).all(...params);
    res.json({ count: rows.length, data: rows.map(toOrder) });
  });

  // GET /api/orders/:id
  router.get('/:id', (req, res) => {
    const order = getOrder(req.params.id);
    if (!canSee(req, order)) throw new HttpError(404, `Order ${req.params.id} not found`);
    res.json({ data: toOrder(order) });
  });

  // POST /api/orders/:id/cancel  - customer can cancel while pending; stock goes back
  router.post('/:id/cancel', (req, res) => {
    const order = getOrder(req.params.id);
    if (!canSee(req, order)) throw new HttpError(404, `Order ${req.params.id} not found`);
    if (order.status !== 'pending') throw new HttpError(409, `Only pending orders can be cancelled (this one is ${order.status})`);
    db.transaction(() => {
      db.prepare("UPDATE orders SET status = 'cancelled' WHERE id = ?").run(order.id);
      for (const item of db.prepare('SELECT product_id, qty FROM order_items WHERE order_id = ?').all(order.id)) {
        if (item.product_id) db.prepare('UPDATE products SET stock = stock + ? WHERE id = ?').run(item.qty, item.product_id);
      }
    })();
    res.json({ message: 'Order cancelled', data: toOrder(getOrder(order.id)) });
  });

  // PUT /api/orders/:id/status  { status }  (admin)
  router.put('/:id/status', requireAdmin, (req, res) => {
    const order = getOrder(req.params.id);
    const { status } = validOrThrow(req.body, { status: { type: 'string', required: true, oneOf: STATUSES } });
    if (status === 'cancelled') throw new HttpError(400, 'Use POST /api/orders/:id/cancel to cancel an order');
    if (order.status === 'cancelled') throw new HttpError(409, 'This order was cancelled');
    db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, order.id);
    res.json({ message: `Order marked as ${status}`, data: toOrder(getOrder(order.id)) });
  });

  return router;
};
