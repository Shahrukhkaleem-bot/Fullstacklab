// Run all tests: npm test   (uses Node's built-in test runner, no packages)
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import { processApplicant, processApplicants, summarize, toNumber, calculateMerit, STATUS } from '../task1-admission/admission.js';
import { gradeFor, rankedMeritList, departmentStatistics, academicQueries, validateResults } from '../task2-performance/performance.js';
import { updateStudentProfile, applyUpdates, compareReferences, describeStudent } from '../task3-profile-update/profileService.js';
import { Person, Student as UniStudent, FacultyMember } from '../task4-user-hierarchy/users.js';
import TranscriptStudent from '../task5-transcripts/Student.js';
import { calculateGrade, calculateAverage, calculateGPA as gpa } from '../task5-transcripts/gradeUtils.js';
import { processTranscript } from '../task5-transcripts/transcriptService.js';
import { LegacyRegistrationSystem } from '../task6-callbacks/legacyRegistration.js';
import { RegistrationServices, registerWithChain, brokenChain, runPostRegistration, getCourseFromAnyServer, getCourseWithRace } from '../task7-promises/promiseServices.js';
import { fakeFetch } from '../task8-async-await/fakeFetch.js';
import { getJSON, fetchWithTimeout, loadDashboard, classifyError, HttpError, NetworkError, InvalidJSONError, TimeoutError } from '../task8-async-await/dashboard.js';

const applicant = (overrides) => ({ id: 'T1', name: 'Test', age: '20', matricMarks: '80', intermediateMarks: '80', entryTest: '80', program: 'BSCS', feePaid: 'true', ...overrides });

describe('Task 1 - admissions', () => {
  test('case study applicants', () => {
    const [sara, ahmed, hassan] = processApplicants([
      applicant({ id: 'A101', name: 'Sara Khan', age: '19', matricMarks: '91', intermediateMarks: '87', entryTest: '78' }),
      applicant({ id: 'A102', age: 'twenty', intermediateMarks: '', program: 'BSSE', feePaid: 'false' }),
      applicant({ id: 'A103', age: '18', matricMarks: '76', intermediateMarks: '83', entryTest: '91', program: 'BSAI' })
    ]);
    assert.equal(sara.merit, 83.3);
    assert.equal(sara.status, STATUS.SELECTED);
    assert.equal(ahmed.status, STATUS.INVALID);
    assert.equal(ahmed.errors.length, 2);
    assert.equal(hassan.merit, 85.6);
  });

  test('explicit conversion and missing values', () => {
    assert.deepEqual(toNumber('91', 'x'), { value: 91 });
    assert.ok(toNumber('', 'x').error.includes('missing'));
    assert.ok(toNumber('  ', 'x').error.includes('missing'));
    assert.ok(toNumber('abc', 'x').error.includes('not a valid number'));
    assert.deepEqual(toNumber('0', 'x'), { value: 0 }); // '0' is a real value, not missing
  });

  test('boundaries: age 17/30, marks 0/100, merit exactly 70', () => {
    assert.notEqual(processApplicant(applicant({ age: '17' })).status, STATUS.INVALID);
    assert.notEqual(processApplicant(applicant({ age: '30' })).status, STATUS.INVALID);
    assert.equal(processApplicant(applicant({ age: '31' })).status, STATUS.INVALID);
    assert.equal(processApplicant(applicant({ matricMarks: '101' })).status, STATUS.INVALID);
    assert.equal(processApplicant(applicant({ matricMarks: '0', intermediateMarks: '100', entryTest: '100', program: 'BSIT' })).status, STATUS.SELECTED);
    const seventy = processApplicant(applicant({ matricMarks: '70', intermediateMarks: '70', entryTest: '70', program: 'BSIT' }));
    assert.equal(seventy.merit, 70);
    assert.equal(seventy.status, STATUS.WAITING);
  });

  test('statuses and unsupported program', () => {
    assert.equal(processApplicant(applicant({ entryTest: '59' })).status, STATUS.REJECTED);
    assert.equal(processApplicant(applicant({ feePaid: 'false', matricMarks: '95', intermediateMarks: '95', entryTest: '95' })).status, STATUS.WAITING);
    assert.equal(processApplicant(applicant({ program: 'MBBS' })).status, STATUS.INVALID);
    assert.equal(processApplicant(applicant({ feePaid: 'maybe' })).status, STATUS.INVALID);
    assert.equal(calculateMerit({ matricMarks: 100, intermediateMarks: 100, entryTest: 100 }), 100);
  });

  test('summary', () => {
    const input = [applicant({ id: 'a', entryTest: '90' }), applicant({ id: 'b', entryTest: '50' }), applicant({ id: 'c', age: 'x' })];
    const s = summarize(processApplicants(input));
    assert.equal(s.validApplicants, 2);
    assert.equal(s.invalidApplicants, 1);
    assert.equal(s.highestMerit.id, 'a');
    assert.equal(s.lowestValidMerit, 65);
    assert.equal(s.averageMerit, 75); // (85 + 65) / 2
    assert.equal(s.applicantsPerProgram.BSCS, 3);
    assert.throws(() => processApplicants('nope'), TypeError);
  });
});

const results = [
  { id: 1, name: 'Ali', department: 'CS', course: 'FSWD', marks: 82 },
  { id: 2, name: 'Sara', department: 'CS', course: 'FSWD', marks: 91 },
  { id: 3, name: 'Usman', department: 'SE', course: 'FSWD', marks: 47 },
  { id: 4, name: 'Hina', department: 'AI', course: 'FSWD', marks: 73 },
  { id: 5, name: 'Ahmed', department: 'SE', course: 'FSWD', marks: 64 },
  { id: 6, name: 'Zoya', department: 'AI', course: 'FSWD', marks: 91 }
];

describe('Task 2 - performance', () => {
  test('grade boundaries', () => {
    assert.equal(gradeFor(85).grade, 'A');
    assert.equal(gradeFor(84).grade, 'A-');
    assert.equal(gradeFor(50).status, 'PASS');
    assert.equal(gradeFor(49).grade, 'F');
    assert.throws(() => gradeFor(101), RangeError);
  });

  test('ranked list does not mutate and breaks ties by name', () => {
    const before = JSON.stringify(results);
    const ranked = rankedMeritList(results);
    assert.deepEqual(ranked.map((r) => r.name), ['Sara', 'Zoya', 'Ali', 'Hina', 'Ahmed', 'Usman']);
    assert.equal(JSON.stringify(results), before);
  });

  test('department stats work for new departments', () => {
    const stats = departmentStatistics([...results, { id: 7, name: 'Bilal', department: 'DS', marks: 88 }]);
    assert.deepEqual(stats.CS, { students: 2, average: 86.5, highest: 91, passed: 2, failed: 0 });
    assert.equal(stats.DS.students, 1);
  });

  test('queries', () => {
    const q = academicQueries(results);
    assert.equal(q.firstAbove85.name, 'Sara');
    assert.equal(q.firstFailedIndex, 2);
    assert.equal(q.anyFailed, true);
    assert.equal(q.allMarksValid, true);
    assert.deepEqual(q.aboveAverage, ['Ali', 'Sara', 'Zoya']);
    assert.deepEqual(q.topThree, ['Sara', 'Zoya', 'Ali']);
    assert.equal(validateResults([...results, { name: 'X', department: 'CS', marks: 'ninety' }]).problems.length, 1);
  });
});

describe('Task 3 - profile update', () => {
  const student = Object.freeze({ id: 101, name: 'Ali', marks: 0, scholarship: false, address: Object.freeze({ city: 'Islamabad', sector: 'F-10' }), contact: Object.freeze({ email: 'ali@university.edu' }) });
  const update = { name: 'Ali Khan', address: { city: 'Rawalpindi' }, contact: { phone: '03001234567' } };

  test('merges without mutating', () => {
    const u = updateStudentProfile(student, update);
    assert.deepEqual(u, { id: 101, name: 'Ali Khan', marks: 0, scholarship: false, address: { city: 'Rawalpindi', sector: 'F-10' }, contact: { email: 'ali@university.edu', phone: '03001234567' } });
    assert.equal(student.name, 'Ali');
    const refs = compareReferences(student, u);
    assert.equal(refs.student.same, false);
    assert.equal(refs.address.same, false);
    assert.equal(refs.contact.same, false);
  });

  test('keeps 0, false and empty string', () => {
    const u = updateStudentProfile(student, { marks: 0, scholarship: false, name: '' });
    assert.equal(u.marks, 0);
    assert.equal(u.scholarship, false);
    assert.equal(u.name, '');
    assert.equal(describeStudent(student).marks, 0);
    assert.equal(describeStudent(student).marksWithOr, 'not recorded');
  });

  test('rest parameters and bad input', () => {
    assert.equal(applyUpdates(student, { marks: 10 }, { marks: 20 }).marks, 20);
    assert.throws(() => updateStudentProfile(student, { address: 'x' }), TypeError);
    assert.throws(() => updateStudentProfile(null, {}), TypeError);
  });
});

describe('Task 4 - users', () => {
  test('polymorphism, instanceof, call, bind, detached method', () => {
    const s = new UniStudent('Ali', 'ali@au.edu.pk', '241828', 82);
    const f = new FacultyMember('Dr Mehdi', 'mehdi@au.edu.pk', 'EMP-1', 'CS');
    assert.match(s.introduce(), /roll no 241828/);
    assert.match(f.introduce(), /CS department/);
    assert.ok(s instanceof Person && !(s instanceof FacultyMember));
    assert.equal(Person.prototype.introduce.call({ name: 'Dr. Ahmed', email: 'ahmed@example.com' }), 'Hi, I am Dr. Ahmed (ahmed@example.com).');
    const fn = s.introduce;
    assert.throws(() => fn(), TypeError);
    assert.match(s.introduce.bind(s)(), /Ali/);
    assert.equal(s.getResult().grade, 'A-');
    assert.throws(() => new UniStudent('X', 'x@au.edu.pk', '1234', 120), RangeError);
  });
});

describe('Task 5 - transcripts', () => {
  test('valid transcript report and JSON', () => {
    const { report, json } = processTranscript('[{"id":101,"name":"Ali","courses":[{"code":"CS301","marks":81},{"code":"CS302","marks":74}]}]');
    assert.equal(report.students[0].average, 77.5);
    assert.equal(report.students[0].gpa, 3.34);
    assert.equal(JSON.parse(json).totalStudents, 1);
  });

  test('rejections use meaningful error types', () => {
    assert.throws(() => processTranscript('[{'), SyntaxError);
    assert.throws(() => processTranscript('[{"name":"A","courses":[]}]'), TypeError);
    assert.throws(() => processTranscript('[{"id":1,"name":"A","courses":[]},{"id":1,"name":"B","courses":[]}]'), /Duplicate/);
    assert.throws(() => processTranscript('[{"id":1,"name":"A","courses":[{"code":"C1","marks":101}]}]'), RangeError);
    assert.throws(() => processTranscript('[{"id":1,"name":"A","courses":[{"marks":50}]}]'), /missing a course code/);
  });

  test('modules', () => {
    assert.equal(calculateGrade(80), 'A-');
    assert.equal(calculateAverage([]), 0);
    assert.equal(gpa([{ marks: 90, creditHours: 3 }]), 4);
    assert.equal(new TranscriptStudent(1, 'A', [{ code: 'X', marks: 50 }]).gpa, 2);
  });
});

describe('Task 6 - callbacks', () => {
  const run = (system, id, course) => new Promise((resolve) => {
    let calls = 0;
    system.registerForCourse(id, course, (error, value) => {
      calls++;
      setTimeout(resolve, 20, { error, value, calls }); // wait a bit to catch a second call
    });
  });

  test('success and each failure, callback called once', async () => {
    const system = new LegacyRegistrationSystem(undefined, 5);
    const ok = await run(system, 101, 'CS401');
    assert.deepEqual({ ...ok.value, seatsLeft: undefined }, { studentId: 101, course: 'CS401', status: 'REGISTERED', seatsLeft: undefined });
    assert.equal(ok.calls, 1);
    assert.equal((await run(system, 999, 'CS401')).error.code, 'STUDENT_NOT_FOUND');
    assert.equal((await run(system, 102, 'CS401')).error.code, 'PREREQUISITE_MISSING');
    assert.equal((await run(system, 103, 'CS402')).error.code, 'COURSE_FULL');
    const again = await run(system, 101, 'CS401');
    assert.equal(again.error.code, 'ALREADY_REGISTERED');
    assert.equal(again.calls, 1);
  });

  test('a failed stage stops the chain (no registration happens)', async () => {
    const system = new LegacyRegistrationSystem(undefined, 5);
    await run(system, 102, 'CS401');
    assert.ok(!system.db.courses.CS401.registered.includes(102));
  });
});

describe('Task 7 - promises', () => {
  test('chain success and failure', async () => {
    const services = new RegistrationServices(undefined, { delay: 5 });
    const result = await registerWithChain(services, 101, 'CS401');
    assert.equal(result.status, 'REGISTERED');
    await assert.rejects(registerWithChain(services, 102, 'CS401'), { service: 'checkPrerequisites' });
    await assert.rejects(brokenChain(services, 101, 'CS401'), TypeError);
  });

  test('allSettled report and any vs race', async () => {
    const services = new RegistrationServices(undefined, { delay: 5 });
    const report = await runPostRegistration(services, { studentId: 2, course: 'CS402', student: { email: 'a@b.pk', phone: '' } });
    assert.deepEqual(report.map((r) => r.status), ['fulfilled', 'rejected', 'fulfilled']);
    assert.equal((await getCourseFromAnyServer(services, 'CS401', 5, 30, true)).server, 'Backup');
    await assert.rejects(getCourseWithRace(services, 'CS401', 5, 30, true), { service: 'Primary' });
    await assert.rejects(getCourseFromAnyServer(services, 'CS401', 5, 10, true, true), AggregateError);
  });
});

describe('Task 8 - async/await', () => {
  test('getJSON error types', async () => {
    assert.equal((await getJSON('/courses', fakeFetch)).length, 3);
    await assert.rejects(getJSON('/missing', fakeFetch), HttpError);
    await assert.rejects(getJSON('/server-error', fakeFetch), (e) => e instanceof HttpError && e.status === 500);
    await assert.rejects(getJSON('/network-failure', fakeFetch), NetworkError);
    await assert.rejects(getJSON('/invalid-json', fakeFetch), InvalidJSONError);
  });

  test('dashboard loads concurrently', async () => {
    const start = Date.now();
    const d = await loadDashboard('', fakeFetch);
    assert.ok(Date.now() - start < 150, 'three 60 ms calls should overlap');
    assert.equal(d.totalStudents, 6);
    assert.equal(d.totalCourses, 3);
    assert.equal(d.overallAverageMarks, 70.2);
    assert.equal(d.highestPerformingStudent.name, 'Zoya');
    assert.equal(d.failedStudents, 1);
    assert.equal(d.departmentStatistics.CS.average, 84.25);
  });

  test('timeout aborts and is classified', async () => {
    await assert.rejects(fetchWithTimeout('/slow', 50, fakeFetch), (e) => e instanceof TimeoutError && classifyError(e) === 'TIMEOUT');
    assert.equal((await fetchWithTimeout('/users', 500, fakeFetch)).length, 7);
    await assert.rejects(fetchWithTimeout('/users', 0, fakeFetch), RangeError);
  });
});
