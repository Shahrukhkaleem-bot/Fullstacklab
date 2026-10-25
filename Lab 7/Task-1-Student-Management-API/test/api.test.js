// Run with: npm test
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const app = require('../src/app');

let server;
let base;

before(() => new Promise((resolve) => {
  server = app.listen(0, () => {
    base = `http://localhost:${server.address().port}`;
    resolve();
  });
}));
after(() => server.close());

async function call(method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : (typeof body === 'string' ? body : JSON.stringify(body))
  });
  return { status: res.status, body: await res.json() };
}

test('root lists the endpoints', async () => {
  const r = await call('GET', '/');
  assert.equal(r.status, 200);
  assert.ok(r.body.endpoints.students.length >= 5);
});

test('student CRUD', async () => {
  const created = await call('POST', '/api/students', { rollNo: '241999', name: 'Test Student', email: 'Test@AU.edu.pk', className: 'BSCS-V-B', semester: 5 });
  assert.equal(created.status, 201);
  assert.equal(created.body.data.email, 'test@au.edu.pk');
  const id = created.body.data.id;

  const read = await call('GET', `/api/students/${id}`);
  assert.equal(read.body.data.name, 'Test Student');

  const updated = await call('PUT', `/api/students/${id}`, { semester: 6 });
  assert.equal(updated.status, 200);
  assert.equal(updated.body.data.semester, 6);
  assert.equal(updated.body.data.name, 'Test Student');

  const list = await call('GET', '/api/students?search=test');
  assert.equal(list.body.count, 1);

  const del = await call('DELETE', `/api/students/${id}`);
  assert.equal(del.status, 200);
  assert.equal((await call('GET', `/api/students/${id}`)).status, 404);
});

test('student validation and duplicates', async () => {
  const bad = await call('POST', '/api/students', { name: 'A', email: 'nope', semester: 12 });
  assert.equal(bad.status, 400);
  assert.ok(bad.body.details.includes('rollNo is required'));
  assert.ok(bad.body.details.some((d) => d.includes('email')));
  assert.ok(bad.body.details.some((d) => d.includes('semester')));

  const dup = await call('POST', '/api/students', { rollNo: '241828', name: 'Copy', email: 'copy@au.edu.pk', className: 'BSCS-V-B', semester: 5 });
  assert.equal(dup.status, 409);

  assert.equal((await call('PUT', '/api/students/1', {})).status, 400);
  assert.equal((await call('GET', '/api/students/abc')).status, 400);
  assert.equal((await call('POST', '/api/students', '{bad json')).status, 400);
});

test('teacher CRUD', async () => {
  const created = await call('POST', '/api/teachers', { name: 'Ms Kanwal Ejaz', email: 'kanwal@au.edu.pk', department: 'Computer Science', subject: 'Artificial Intelligence' });
  assert.equal(created.status, 201);
  const id = created.body.data.id;
  assert.equal((await call('PUT', `/api/teachers/${id}`, { subject: 'AI Lab' })).body.data.subject, 'AI Lab');
  assert.equal((await call('POST', '/api/teachers', { name: 'Duplicate', email: 'kanwal@au.edu.pk', department: 'CS', subject: 'Maths' })).status, 409);
  assert.equal((await call('DELETE', `/api/teachers/${id}`)).status, 200);
  assert.equal((await call('GET', `/api/teachers/${id}`)).status, 404);
});

test('attendance CRUD and rules', async () => {
  const created = await call('POST', '/api/attendance', { studentId: 2, teacherId: 2, course: 'Design and Analysis of Algorithms', date: '2026-10-21', status: 'present' });
  assert.equal(created.status, 201);
  const id = created.body.data.id;

  const dup = await call('POST', '/api/attendance', { studentId: 2, course: 'Design and Analysis of Algorithms', date: '2026-10-21', status: 'absent' });
  assert.equal(dup.status, 409);
  assert.equal((await call('POST', '/api/attendance', { studentId: 99, course: 'X', date: '2026-10-21', status: 'present' })).status, 400);
  assert.equal((await call('POST', '/api/attendance', { studentId: 1, course: 'X', date: '2026-10-21', status: 'sleeping' })).status, 400);
  assert.equal((await call('POST', '/api/attendance', { studentId: 1, course: 'X', date: '2099-01-01', status: 'present' })).status, 400);

  assert.equal((await call('PUT', `/api/attendance/${id}`, { status: 'late' })).body.data.status, 'late');
  assert.equal((await call('GET', '/api/attendance?studentId=2')).body.count, 2);
  assert.equal((await call('DELETE', `/api/attendance/${id}`)).status, 200);

  const summary = await call('GET', '/api/students/1/attendance');
  assert.equal(summary.body.summary.total, 2);
  assert.equal(summary.body.summary.percentage, 100);
});

test('marks CRUD with grade', async () => {
  const created = await call('POST', '/api/marks', { studentId: 3, teacherId: 3, course: 'Operating Systems', assessment: 'final', obtained: 34, total: 40 });
  assert.equal(created.status, 201);
  assert.equal(created.body.data.percentage, 85);
  assert.equal(created.body.data.grade, 'A');
  const id = created.body.data.id;

  assert.equal((await call('POST', '/api/marks', { studentId: 3, course: 'OS', assessment: 'quiz', obtained: 12, total: 10 })).status, 400);
  assert.equal((await call('PUT', `/api/marks/${id}`, { obtained: 50 })).status, 400); // more than total
  const upd = await call('PUT', `/api/marks/${id}`, { obtained: 20 });
  assert.equal(upd.body.data.grade, 'D');

  const report = await call('GET', '/api/students/3/marks');
  assert.equal(report.body.summary.assessments, 1);
  assert.equal((await call('DELETE', `/api/marks/${id}`)).status, 200);
});

test('deleting a student removes their attendance and marks', async () => {
  const del = await call('DELETE', '/api/students/2');
  assert.equal(del.status, 200);
  assert.deepEqual(del.body.removed, { attendance: 1, marks: 1 });
  assert.equal((await call('GET', '/api/attendance?studentId=2')).body.count, 0);
  assert.equal((await call('GET', '/api/marks?studentId=2')).body.count, 0);
});

test('unknown route returns 404 JSON', async () => {
  const r = await call('GET', '/api/nothing');
  assert.equal(r.status, 404);
  assert.ok(r.body.error);
});
