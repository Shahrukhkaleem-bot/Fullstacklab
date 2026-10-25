// Signup, login, logout and "who am I"

const express = require('express');
const { validOrThrow, HttpError } = require('../utils/validate');
const { hashPassword, verifyPassword, newToken } = require('../utils/auth');
const { requireAuth } = require('../middleware/auth');

const SESSION_DAYS = 7;

module.exports = (db) => {
  const router = express.Router();

  const createSession = (userId) => {
    const token = newToken();
    db.prepare(`INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, datetime('now', '+${SESSION_DAYS} days'))`).run(token, userId);
    return token;
  };
  const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role });

  // POST /api/auth/signup  { name, email, password }
  router.post('/signup', (req, res) => {
    const body = validOrThrow(req.body, {
      name: { type: 'string', required: true, min: 3, max: 40 },
      email: { type: 'email', required: true },
      password: { type: 'string', required: true, min: 6, max: 100 }
    });
    if (db.prepare('SELECT 1 FROM users WHERE email = ?').get(body.email)) {
      throw new HttpError(409, 'An account with this email already exists');
    }
    const info = db.prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
      .run(body.name, body.email, hashPassword(body.password));
    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ message: 'Account created', token: createSession(user.id), user: publicUser(user) });
  });

  // POST /api/auth/login  { email, password }
  router.post('/login', (req, res) => {
    const body = validOrThrow(req.body, {
      email: { type: 'email', required: true },
      password: { type: 'string', required: true }
    });
    const user = db.prepare('SELECT * FROM users WHERE email = ?').get(body.email);
    if (!user || !verifyPassword(body.password, user.password_hash)) {
      throw new HttpError(401, 'Incorrect email or password');
    }
    db.prepare("DELETE FROM sessions WHERE user_id = ? AND expires_at <= datetime('now')").run(user.id);
    res.json({ message: 'Logged in', token: createSession(user.id), user: publicUser(user) });
  });

  // POST /api/auth/logout
  router.post('/logout', requireAuth, (req, res) => {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(req.token);
    res.json({ message: 'Logged out' });
  });

  // GET /api/auth/me
  router.get('/me', requireAuth, (req, res) => {
    const orders = db.prepare('SELECT COUNT(*) AS n FROM orders WHERE user_id = ?').get(req.user.id).n;
    res.json({ user: req.user, orders });
  });

  return router;
};
