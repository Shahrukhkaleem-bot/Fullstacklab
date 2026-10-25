// Teacher module: CRUD

const { db } = require('../data/db');
const { crudRouter } = require('./crud');
const { HttpError } = require('../utils/validate');

const rules = {
  name: { type: 'string', required: true, min: 3, max: 60 },
  email: { type: 'email', required: true },
  phone: { type: 'string', pattern: /^0\d{2,3}-?\d{7}$/, message: 'phone must look like 051-9262557' },
  department: { type: 'string', required: true, min: 2, max: 60 },
  subject: { type: 'string', required: true, min: 2, max: 80 }
};

module.exports = crudRouter({
  collection: 'teachers',
  label: 'Teacher',
  rules,

  // GET /api/teachers?search=mehdi&department=Computer Science
  filter(rows, q) {
    const search = (q.search || '').toLowerCase();
    return rows.filter((t) =>
      (!search || [t.name, t.email, t.subject].some((v) => v.toLowerCase().includes(search))) &&
      (!q.department || t.department === q.department));
  },

  check(teacher, existing) {
    if (db.teachers.some((t) => t.id !== existing?.id && t.email === teacher.email)) {
      throw new HttpError(409, `email ${teacher.email} is already used by another teacher`);
    }
  },

  // keep attendance and marks history, just unlink the deleted teacher
  onDelete(teacher) {
    let unlinked = 0;
    for (const row of [...db.attendance, ...db.marks]) {
      if (row.teacherId === teacher.id) { row.teacherId = null; unlinked++; }
    }
    return { unlinkedRecords: unlinked };
  }
});
