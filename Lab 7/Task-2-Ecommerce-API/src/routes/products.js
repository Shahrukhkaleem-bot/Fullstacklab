// Product listing (public), product management (admin) and product reviews

const express = require('express');
const { validOrThrow, HttpError, parseId } = require('../utils/validate');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const productRules = {
  name: { type: 'string', required: true, min: 3, max: 80 },
  category: { type: 'string', required: true, min: 2, max: 40 },
  description: { type: 'string', max: 500 },
  price: { type: 'integer', required: true, min: 1 },
  oldPrice: { type: 'integer', min: 1 },
  stock: { type: 'integer', required: true, min: 0 },
  badge: { type: 'string', max: 20 },
  icon: { type: 'string', max: 40 }
};

// camelCase API fields <-> snake_case columns
const COLUMNS = { name: 'name', category: 'category', description: 'description', price: 'price', oldPrice: 'old_price', stock: 'stock', badge: 'badge', icon: 'icon' };

const SORTS = {
  newest: 'p.id DESC',
  'price-asc': 'p.price ASC',
  'price-desc': 'p.price DESC',
  rating: 'rating DESC, reviews DESC',
  name: 'p.name ASC'
};

function toProduct(row) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    description: row.description,
    price: row.price,
    oldPrice: row.old_price,
    stock: row.stock,
    inStock: row.stock > 0,
    badge: row.badge,
    icon: row.icon,
    rating: row.rating === null ? 0 : Math.round(row.rating * 10) / 10,
    reviews: row.reviews,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

const SELECT = `SELECT p.*, AVG(r.rating) AS rating, COUNT(r.id) AS reviews
                FROM products p LEFT JOIN reviews r ON r.product_id = p.id`;

module.exports = (db) => {
  const router = express.Router();

  const getProduct = (id) => {
    const row = db.prepare(`${SELECT} WHERE p.id = ? GROUP BY p.id`).get(id);
    if (!row) throw new HttpError(404, `Product with id ${id} not found`);
    return toProduct(row);
  };

  // GET /api/products?q=&category=&minPrice=&maxPrice=&inStock=true&sort=price-asc&page=1&limit=12
  router.get('/', (req, res) => {
    const q = req.query;
    const where = [];
    const params = {};
    if (q.q) { where.push('(p.name LIKE @q OR p.description LIKE @q OR p.category LIKE @q)'); params.q = `%${q.q}%`; }
    if (q.category) { where.push('p.category = @category'); params.category = q.category; }
    if (q.minPrice) { where.push('p.price >= @minPrice'); params.minPrice = Number(q.minPrice) || 0; }
    if (q.maxPrice) { where.push('p.price <= @maxPrice'); params.maxPrice = Number(q.maxPrice) || 0; }
    if (q.inStock === 'true') where.push('p.stock > 0');
    if (q.sort && !SORTS[q.sort]) throw new HttpError(400, `sort must be one of: ${Object.keys(SORTS).join(', ')}`);

    const limit = Math.min(Math.max(parseInt(q.limit, 10) || 50, 1), 100);
    const page = Math.max(parseInt(q.page, 10) || 1, 1);
    const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
    const total = db.prepare(`SELECT COUNT(*) AS n FROM products p ${whereSql}`).get(params).n;
    const rows = db.prepare(`${SELECT} ${whereSql} GROUP BY p.id ORDER BY ${SORTS[q.sort] || 'p.id ASC'} LIMIT @limit OFFSET @offset`)
      .all({ ...params, limit, offset: (page - 1) * limit });

    res.json({ total, page, limit, data: rows.map(toProduct) });
  });

  // GET /api/products/categories
  router.get('/categories', (req, res) => {
    res.json({ data: db.prepare('SELECT category AS name, COUNT(*) AS products FROM products GROUP BY category ORDER BY category').all() });
  });

  // GET /api/products/:id
  router.get('/:id', (req, res) => {
    res.json({ data: getProduct(parseId(req.params.id)) });
  });

  // POST /api/products (admin)
  router.post('/', requireAdmin, (req, res) => {
    const body = validOrThrow(req.body, productRules);
    const fields = Object.keys(body);
    const info = db.prepare(`INSERT INTO products (${fields.map((f) => COLUMNS[f]).join(', ')}) VALUES (${fields.map((f) => '@' + f).join(', ')})`).run(body);
    res.status(201).json({ message: 'Product created', data: getProduct(info.lastInsertRowid) });
  });

  // PUT /api/products/:id (admin) - send only the fields to change
  router.put('/:id', requireAdmin, (req, res) => {
    const id = parseId(req.params.id);
    getProduct(id);
    const body = validOrThrow(req.body, productRules, { partial: true });
    const sets = Object.keys(body).map((f) => `${COLUMNS[f]} = @${f}`).join(', ');
    db.prepare(`UPDATE products SET ${sets}, updated_at = datetime('now') WHERE id = @id`).run({ ...body, id });
    res.json({ message: 'Product updated', data: getProduct(id) });
  });

  // DELETE /api/products/:id (admin) - also removes its reviews and cart lines
  router.delete('/:id', requireAdmin, (req, res) => {
    const id = parseId(req.params.id);
    const product = getProduct(id);
    db.prepare('DELETE FROM products WHERE id = ?').run(id);
    res.json({ message: 'Product deleted', data: product });
  });

  // GET /api/products/:id/reviews
  router.get('/:id/reviews', (req, res) => {
    const product = getProduct(parseId(req.params.id));
    const reviews = db.prepare('SELECT id, user_id AS userId, name, rating, text, created_at AS createdAt FROM reviews WHERE product_id = ? ORDER BY id DESC').all(product.id);
    res.json({ product: { id: product.id, name: product.name, rating: product.rating, reviews: product.reviews }, data: reviews });
  });

  // POST /api/products/:id/reviews  { rating, text }  (logged in)
  router.post('/:id/reviews', requireAuth, (req, res) => {
    const product = getProduct(parseId(req.params.id));
    const body = validOrThrow(req.body, {
      rating: { type: 'integer', required: true, min: 1, max: 5 },
      text: { type: 'string', required: true, min: 5, max: 300 }
    });
    if (db.prepare('SELECT 1 FROM reviews WHERE product_id = ? AND user_id = ?').get(product.id, req.user.id)) {
      throw new HttpError(409, 'You have already reviewed this product');
    }
    const info = db.prepare('INSERT INTO reviews (product_id, user_id, name, rating, text) VALUES (?, ?, ?, ?, ?)')
      .run(product.id, req.user.id, req.user.name, body.rating, body.text);
    const review = db.prepare('SELECT id, user_id AS userId, name, rating, text, created_at AS createdAt FROM reviews WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ message: 'Review added', data: review });
  });

  return router;
};
