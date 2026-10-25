// Edit or delete a single review (author or admin)

const express = require('express');
const { validOrThrow, HttpError, parseId } = require('../utils/validate');
const { requireAuth } = require('../middleware/auth');

module.exports = (db) => {
  const router = express.Router();

  const ownReview = (req) => {
    const id = parseId(req.params.id);
    const review = db.prepare('SELECT * FROM reviews WHERE id = ?').get(id);
    if (!review) throw new HttpError(404, `Review with id ${id} not found`);
    if (review.user_id !== req.user.id && req.user.role !== 'admin') throw new HttpError(403, 'You can only change your own review');
    return review;
  };

  // PUT /api/reviews/:id  { rating?, text? }
  router.put('/:id', requireAuth, (req, res) => {
    const review = ownReview(req);
    const body = validOrThrow(req.body, {
      rating: { type: 'integer', min: 1, max: 5 },
      text: { type: 'string', min: 5, max: 300 }
    }, { partial: true });
    db.prepare('UPDATE reviews SET rating = ?, text = ? WHERE id = ?').run(body.rating ?? review.rating, body.text ?? review.text, review.id);
    res.json({ message: 'Review updated', data: db.prepare('SELECT id, product_id AS productId, name, rating, text FROM reviews WHERE id = ?').get(review.id) });
  });

  // DELETE /api/reviews/:id
  router.delete('/:id', requireAuth, (req, res) => {
    const review = ownReview(req);
    db.prepare('DELETE FROM reviews WHERE id = ?').run(review.id);
    res.json({ message: 'Review deleted' });
  });

  return router;
};
