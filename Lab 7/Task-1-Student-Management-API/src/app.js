// Student Management System: Express app (in-memory, no authorization)

const express = require('express');
const { db } = require('./data/db');

const app = express();
app.use(express.json());

// allow a browser front end on another port to call the API
app.use((req, res, next) => {
  res.set('Access-Control-Allow-Origin', '*');
  res.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.set('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

app.get('/', (req, res) => {
  res.json({
    name: 'Student Management System API',
    storage: 'in-memory (data resets when the server restarts)',
    counts: Object.fromEntries(Object.entries(db).map(([k, v]) => [k, v.length])),
    endpoints: {
      students: ['GET /api/students', 'GET /api/students/:id', 'POST /api/students', 'PUT /api/students/:id', 'DELETE /api/students/:id',
        'GET /api/students/:id/attendance', 'GET /api/students/:id/marks'],
      teachers: ['GET /api/teachers', 'GET /api/teachers/:id', 'POST /api/teachers', 'PUT /api/teachers/:id', 'DELETE /api/teachers/:id'],
      attendance: ['GET /api/attendance', 'GET /api/attendance/:id', 'POST /api/attendance', 'PUT /api/attendance/:id', 'DELETE /api/attendance/:id'],
      marks: ['GET /api/marks', 'GET /api/marks/:id', 'POST /api/marks', 'PUT /api/marks/:id', 'DELETE /api/marks/:id']
    }
  });
});

app.use('/api/students', require('./routes/students'));
app.use('/api/teachers', require('./routes/teachers'));
app.use('/api/attendance', require('./routes/attendance'));
app.use('/api/marks', require('./routes/marks'));

// unknown route
app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.originalUrl} not found` });
});

// errors: our HttpErrors keep their status, bad JSON is a 400, anything else is a 500
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Request body is not valid JSON' });
  const status = err.status || 500;
  if (status === 500) console.error(err);
  res.status(status).json({ error: status === 500 ? 'Internal server error' : err.message, ...(err.details ? { details: err.details } : {}) });
});

module.exports = app;
