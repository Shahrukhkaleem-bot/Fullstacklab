// Marks module: CRUD for quiz / assignment / mid / final marks

const { db } = require('../data/db');
const { crudRouter } = require('./crud');
const { HttpError } = require('../utils/validate');

const ASSESSMENTS = ['quiz', 'assignment', 'lab', 'project', 'mid', 'final'];

const rules = {
  studentId: { type: 'integer', required: true, min: 1 },
  teacherId: { type: 'integer', min: 1 },
  course: { type: 'string', required: true, min: 2, max: 80 },
  assessment: { type: 'string', required: true, oneOf: ASSESSMENTS },
  obtained: { type: 'number', required: true, min: 0 },
  total: { type: 'number', required: true, min: 1, max: 100 }
};

function grade(percentage) {
  if (percentage >= 85) return 'A';
  if (percentage >= 80) return 'A-';
  if (percentage >= 75) return 'B+';
  if (percentage >= 71) return 'B';
  if (percentage >= 68) return 'B-';
  if (percentage >= 64) return 'C+';
  if (percentage >= 61) return 'C';
  if (percentage >= 58) return 'C-';
  if (percentage >= 54) return 'D+';
  if (percentage >= 50) return 'D';
  return 'F';
}

// adds percentage and grade to every marks record returned by the API
function withGrade(row) {
  const percentage = Math.round((row.obtained / row.total) * 1000) / 10;
  return { ...row, percentage, grade: grade(percentage) };
}

function summarizeMarks(records) {
  const obtained = records.reduce((s, r) => s + r.obtained, 0);
  const total = records.reduce((s, r) => s + r.total, 0);
  const percentage = total ? Math.round((obtained / total) * 1000) / 10 : 0;
  return { assessments: records.length, obtained, total, percentage, grade: total ? grade(percentage) : null };
}

const router = crudRouter({
  collection: 'marks',
  label: 'Marks record',
  rules,
  format: withGrade,

  // GET /api/marks?studentId=1&course=...&assessment=quiz
  filter(rows, q) {
    return rows.filter((m) =>
      (!q.studentId || m.studentId === Number(q.studentId)) &&
      (!q.teacherId || m.teacherId === Number(q.teacherId)) &&
      (!q.course || m.course === q.course) &&
      (!q.assessment || m.assessment === q.assessment));
  },

  check(record) {
    if (!db.students.some((s) => s.id === record.studentId)) throw new HttpError(400, `No student with id ${record.studentId}`);
    if (record.teacherId && !db.teachers.some((t) => t.id === record.teacherId)) throw new HttpError(400, `No teacher with id ${record.teacherId}`);
    if (record.obtained > record.total) throw new HttpError(400, `obtained (${record.obtained}) cannot be more than total (${record.total})`);
  }
});

module.exports = router;
module.exports.withGrade = withGrade;
module.exports.summarizeMarks = summarizeMarks;
