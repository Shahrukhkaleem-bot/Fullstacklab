// Attendance module: CRUD for daily attendance records

const { db } = require('../data/db');
const { crudRouter } = require('./crud');
const { HttpError } = require('../utils/validate');

const STATUSES = ['present', 'absent', 'late', 'leave'];

const rules = {
  studentId: { type: 'integer', required: true, min: 1 },
  teacherId: { type: 'integer', min: 1 },
  course: { type: 'string', required: true, min: 2, max: 80 },
  date: { type: 'date', required: true },
  status: { type: 'string', required: true, oneOf: STATUSES }
};

// present and late both count as attended
function summarizeAttendance(records) {
  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  records.forEach((r) => counts[r.status]++);
  const attended = counts.present + counts.late;
  return {
    total: records.length,
    ...counts,
    percentage: records.length ? Math.round((attended / records.length) * 1000) / 10 : 0
  };
}

const router = crudRouter({
  collection: 'attendance',
  label: 'Attendance record',
  rules,

  // GET /api/attendance?studentId=1&date=2026-10-20&course=...&status=absent
  filter(rows, q) {
    return rows.filter((a) =>
      (!q.studentId || a.studentId === Number(q.studentId)) &&
      (!q.teacherId || a.teacherId === Number(q.teacherId)) &&
      (!q.date || a.date === q.date) &&
      (!q.course || a.course === q.course) &&
      (!q.status || a.status === q.status));
  },

  check(record, existing) {
    if (!db.students.some((s) => s.id === record.studentId)) throw new HttpError(400, `No student with id ${record.studentId}`);
    if (record.teacherId && !db.teachers.some((t) => t.id === record.teacherId)) throw new HttpError(400, `No teacher with id ${record.teacherId}`);
    if (record.date > new Date().toISOString().slice(0, 10)) throw new HttpError(400, 'Attendance cannot be marked for a future date');
    // one record per student, course and day
    const duplicate = db.attendance.some((a) => a.id !== existing?.id &&
      a.studentId === record.studentId && a.course === record.course && a.date === record.date);
    if (duplicate) throw new HttpError(409, `Attendance for student ${record.studentId} in "${record.course}" on ${record.date} already exists`);
  }
});

module.exports = router;
module.exports.summarizeAttendance = summarizeAttendance;
