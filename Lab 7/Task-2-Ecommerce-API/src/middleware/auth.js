// Reads "Authorization: Bearer <token>" and loads the logged-in user.

const { HttpError } = require('../utils/validate');

function loadUser(db) {
  const find = db.prepare(`SELECT u.id, u.name, u.email, u.role FROM sessions s
                           JOIN users u ON u.id = s.user_id
                           WHERE s.token = ? AND s.expires_at > datetime('now')`);
  return (req, res, next) => {
    const header = req.get('Authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
    req.token = token;
    req.user = token ? find.get(token) || null : null;
    next();
  };
}

function requireAuth(req, res, next) {
  if (!req.user) throw new HttpError(401, 'Please log in first (send Authorization: Bearer <token>)');
  next();
}

function requireAdmin(req, res, next) {
  if (!req.user) throw new HttpError(401, 'Please log in first (send Authorization: Bearer <token>)');
  if (req.user.role !== 'admin') throw new HttpError(403, 'Only an admin can do this');
  next();
}

module.exports = { loadUser, requireAuth, requireAdmin };
