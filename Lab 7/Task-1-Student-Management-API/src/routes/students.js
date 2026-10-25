// Student module: CRUD + a student's attendance and marks

const { db } = require('../data/db');
const { crudRouter } = require('./crud');
const { HttpError, parseId } = require('../utils/validate');
const { summarizeAttendance } = require('./attendance');
const { summarizeMarks, withGrade } = require('./marks');

const rules = {
  rollNo: { type: 'string', required: true, pattern: /^\d{4,10}$/, message: 'rollNo must be 4-10 digits' },
  name: { type: 'string', required: true, min: 3, max: 60 },
  email: { type: 'email', required: true },
  phone: { type: 'string', pattern: /^0\d{2,3}-?\d{7}$/, message: 'phone must look like 0312-3456789' },
  className: { type: 'string', required: true, min: 2, max: 20 },
  semester: { type: 'integer', required: true, min: 1, max: 8 }
};

const router = crudRouter({
  collection: 'students',
  label: 'Student',
  rules,

  // GET /api/students?search=ali&className=BSCS-V-B&semester=5
  filter(rows, q) {
    const search = (q.search || '').toLowerCase();
    return rows.filter((s) =>
      (!search || [s.name, s.rollNo, s.email].some((v) => v.toLowerCase().includes(search))) &&
      (!q.className || s.className === q.className) &&
      (!q.semester || s.semester === Number(q.semester)));
  },

  // roll number and email must be unique
  check(student, existing) {
    const others = db.students.filter((s) => s.id !== existing?.id);
    if (others.some((s) => s.rollNo === student.rollNo)) throw new HttpError(409, `rollNo ${student.rollNo} is already used by another student`);
    if (others.some((s) => s.email === student.email)) throw new HttpError(409, `email ${student.email} is already used by another student`);
  },

  // deleting a student also deletes their attendance and marks
  onDelete(student) {
    const before = { attendance: db.attendance.length, marks: db.marks.length };
    db.attendance = db.attendance.filter((a) => a.studentId !== student.id);
    db.marks = db.marks.filter((m) => m.studentId !== student.id);
    return { removed: { attendance: before.attendance - db.attendance.length, marks: before.marks - db.marks.length } };
  }
});

function requireStudent(id) {
  const student = db.students.find((s) => s.id === id);
  if (!student) throw new HttpError(404, `Student with id ${id} not found`);
  return student;
}

// GET /api/students/:id/attendance
router.get('/:id/attendance', (req, res) => {
  const student = requireStudent(parseId(req.params.id));
  const records = db.attendance.filter((a) => a.studentId === student.id).sort((a, b) => a.date.localeCompare(b.date));
  res.json({ student, summary: summarizeAttendance(records), data: records });
});

// GET /api/students/:id/marks
router.get('/:id/marks', (req, res) => {
  const student = requireStudent(parseId(req.params.id));
  const records = db.marks.filter((m) => m.studentId === student.id);
  res.json({ student, summary: summarizeMarks(records), data: records.map(withGrade) });
});

module.exports = router;
