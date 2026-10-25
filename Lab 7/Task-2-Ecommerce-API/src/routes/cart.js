// Shopping cart of the logged-in user, saved in the cart_items table

const express = require('express');
const { validOrThrow, HttpError, parseId } = require('../utils/validate');
const { requireAuth } = require('../middleware/auth');
const { totals } = require('../utils/pricing');

module.exports = (db) => {
  const router = express.Router();
  router.use(requireAuth);

  const lines = (userId) => db.prepare(`
    SELECT c.product_id AS productId, p.name, p.price, p.stock, p.icon, c.qty, c.added_at AS addedAt
    FROM cart_items c JOIN products p ON p.id = c.product_id
    WHERE c.user_id = ? ORDER BY c.added_at, c.product_id`).all(userId);

  const cartResponse = (userId, query = {}) => {
    const items = lines(userId).map((l) => ({ ...l, lineTotal: l.price * l.qty }));
    return {
      items,
      itemCount: items.reduce((s, l) => s + l.qty, 0),
      ...totals(items, { promoCode: query.promo, shippingMethod: query.shipping || 'standard' })
    };
  };

  const product = (id) => {
    const p = db.prepare('SELECT id, name, stock FROM products WHERE id = ?').get(id);
    if (!p) throw new HttpError(404, `Product with id ${id} not found`);
    return p;
  };

  // GET /api/cart?promo=FSWD10&shipping=express
  router.get('/', (req, res) => {
    res.json(cartResponse(req.user.id, req.query));
  });

  // POST /api/cart/items  { productId, qty }  - adds to the existing quantity
  router.post('/items', (req, res) => {
    const body = validOrThrow(req.body, {
      productId: { type: 'integer', required: true, min: 1 },
      qty: { type: 'integer', min: 1, max: 99 }
    });
    const p = product(body.productId);
    const qty = body.qty || 1;
    const current = db.prepare('SELECT qty FROM cart_items WHERE user_id = ? AND product_id = ?').get(req.user.id, p.id)?.qty || 0;
    if (p.stock === 0) throw new HttpError(409, `${p.name} is out of stock`);
    if (current + qty > p.stock) throw new HttpError(409, `Only ${p.stock} of ${p.name} in stock (you already have ${current} in your cart)`);
    db.prepare(`INSERT INTO cart_items (user_id, product_id, qty) VALUES (?, ?, ?)
                ON CONFLICT(user_id, product_id) DO UPDATE SET qty = qty + excluded.qty`).run(req.user.id, p.id, qty);
    res.status(201).json({ message: `${p.name} added to cart`, cart: cartResponse(req.user.id) });
  });

  // PUT /api/cart/items/:productId  { qty }  - sets the quantity
  router.put('/items/:productId', (req, res) => {
    const p = product(parseId(req.params.productId, 'productId'));
    const { qty } = validOrThrow(req.body, { qty: { type: 'integer', required: true, min: 1, max: 99 } });
    if (!db.prepare('SELECT 1 FROM cart_items WHERE user_id = ? AND product_id = ?').get(req.user.id, p.id)) {
      throw new HttpError(404, `${p.name} is not in your cart`);
    }
    if (qty > p.stock) throw new HttpError(409, `Only ${p.stock} of ${p.name} in stock`);
    db.prepare('UPDATE cart_items SET qty = ? WHERE user_id = ? AND product_id = ?').run(qty, req.user.id, p.id);
    res.json({ message: 'Quantity updated', cart: cartResponse(req.user.id) });
  });

  // DELETE /api/cart/items/:productId
  router.delete('/items/:productId', (req, res) => {
    const id = parseId(req.params.productId, 'productId');
    const info = db.prepare('DELETE FROM cart_items WHERE user_id = ? AND product_id = ?').run(req.user.id, id);
    if (!info.changes) throw new HttpError(404, `Product ${id} is not in your cart`);
    res.json({ message: 'Item removed', cart: cartResponse(req.user.id) });
  });

  // DELETE /api/cart  - empty the cart
  router.delete('/', (req, res) => {
    db.prepare('DELETE FROM cart_items WHERE user_id = ?').run(req.user.id);
    res.json({ message: 'Cart cleared', cart: cartResponse(req.user.id) });
  });

  return router;
};
