// TechNest e-commerce REST API (Lab 3 store), backed by SQLite so data persists.

const express = require('express');
const { loadUser } = require('./middleware/auth');

function createApp(db) {
  const app = express();
  app.use(express.json());

  // allow the Lab 3 front end (another port / file://) to call the API
  app.use((req, res, next) => {
    res.set('Access-Control-Allow-Origin', '*');
    res.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });

  app.use(loadUser(db));

  app.get('/', (req, res) => {
    res.json({
      name: 'TechNest Store API',
      storage: 'SQLite (persistent)',
      auth: 'POST /api/auth/login returns a token; send it as "Authorization: Bearer <token>"',
      endpoints: {
        auth: ['POST /api/auth/signup', 'POST /api/auth/login', 'POST /api/auth/logout', 'GET /api/auth/me'],
        products: ['GET /api/products', 'GET /api/products/categories', 'GET /api/products/:id',
          'POST /api/products (admin)', 'PUT /api/products/:id (admin)', 'DELETE /api/products/:id (admin)'],
        reviews: ['GET /api/products/:id/reviews', 'POST /api/products/:id/reviews', 'PUT /api/reviews/:id', 'DELETE /api/reviews/:id'],
        cart: ['GET /api/cart', 'POST /api/cart/items', 'PUT /api/cart/items/:productId', 'DELETE /api/cart/items/:productId', 'DELETE /api/cart'],
        orders: ['POST /api/orders (checkout)', 'GET /api/orders', 'GET /api/orders/:id', 'POST /api/orders/:id/cancel', 'PUT /api/orders/:id/status (admin)']
      }
    });
  });

  app.use('/api/auth', require('./routes/auth')(db));
  app.use('/api/products', require('./routes/products')(db));
  app.use('/api/reviews', require('./routes/reviews')(db));
  app.use('/api/cart', require('./routes/cart')(db));
  app.use('/api/orders', require('./routes/orders')(db));

  app.use((req, res) => {
    res.status(404).json({ error: `Route ${req.method} ${req.originalUrl} not found` });
  });

  app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Request body is not valid JSON' });
    const status = err.status || 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: status === 500 ? 'Internal server error' : err.message, ...(err.details ? { details: err.details } : {}) });
  });

  return app;
}

module.exports = { createApp };
