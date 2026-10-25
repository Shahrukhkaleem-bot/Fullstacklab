// Builds the five CRUD routes for one in-memory collection:
//   GET    /        list (optionally filtered by query string)
//   GET    /:id     read one
//   POST   /        create
//   PUT    /:id     update (only the fields that are sent)
//   DELETE /:id     delete
//
// Each module passes its own validation rules and hooks.

const express = require('express');
const { db, nextId } = require('../data/db');
const { validate, HttpError, parseId } = require('../utils/validate');

function crudRouter({ collection, label, rules, filter, check, format = (row) => row, onDelete }) {
  const router = express.Router();
  const rows = () => db[collection];

  const findOr404 = (id) => {
    const row = rows().find((r) => r.id === id);
    if (!row) throw new HttpError(404, `${label} with id ${id} not found`);
    return row;
  };

  router.get('/', (req, res) => {
    const list = filter ? filter(rows(), req.query) : rows();
    res.json({ count: list.length, data: list.map(format) });
  });

  router.get('/:id', (req, res) => {
    res.json({ data: format(findOr404(parseId(req.params.id))) });
  });

  router.post('/', (req, res) => {
    const { value, errors } = validate(req.body, rules);
    if (errors.length) throw new HttpError(400, 'Validation failed', errors);
    if (check) check(value, null); // module-specific rules: duplicates, foreign keys...
    const now = new Date().toISOString();
    const row = { id: nextId(collection), ...value, createdAt: now, updatedAt: now };
    rows().push(row);
    res.status(201).location(`${req.baseUrl}/${row.id}`).json({ message: `${label} created`, data: format(row) });
  });

  router.put('/:id', (req, res) => {
    const existing = findOr404(parseId(req.params.id));
    const { value, errors } = validate(req.body, rules, { partial: true });
    if (errors.length) throw new HttpError(400, 'Validation failed', errors);
    const merged = { ...existing, ...value };
    if (check) check(merged, existing);
    Object.assign(existing, value, { updatedAt: new Date().toISOString() });
    res.json({ message: `${label} updated`, data: format(existing) });
  });

  router.delete('/:id', (req, res) => {
    const row = findOr404(parseId(req.params.id));
    db[collection] = rows().filter((r) => r.id !== row.id);
    const extra = onDelete ? onDelete(row) : undefined;
    res.json({ message: `${label} deleted`, data: format(row), ...(extra || {}) });
  });

  return router;
}

module.exports = { crudRouter };
