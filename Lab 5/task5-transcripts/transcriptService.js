// Transcript processing: safe JSON parsing, validation, report building and JSON output.
//   malformed JSON          -> SyntaxError (wrapped with a clear message, original kept as cause)
//   wrong types / missing   -> TypeError
//   marks out of range      -> RangeError
//   duplicate student IDs   -> Error

import Student from './Student.js';
import { checkMarks } from './gradeUtils.js';

export function parseTranscriptJSON(text) {
  if (typeof text !== 'string') throw new TypeError('transcript data must be a JSON string');
  try {
    return JSON.parse(text);
  } catch (err) {
    throw new SyntaxError(`Malformed transcript JSON: ${err.message}`, { cause: err });
  }
}

export function validateTranscript(data) {
  if (!Array.isArray(data)) throw new TypeError('transcript JSON must be an array of students');

  const seenIds = new Set();
  data.forEach((entry, i) => {
    const where = `student #${i + 1}`;
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) throw new TypeError(`${where} is not an object`);
    if (entry.id === undefined || entry.id === null || entry.id === '') throw new TypeError(`${where} is missing an id`);
    if (!Number.isInteger(entry.id) || entry.id <= 0) throw new TypeError(`${where} has an invalid id ${JSON.stringify(entry.id)}`);
    if (seenIds.has(entry.id)) throw new Error(`Duplicate student id ${entry.id}`);
    seenIds.add(entry.id);

    if (typeof entry.name !== 'string' || entry.name.trim() === '') throw new TypeError(`student ${entry.id} is missing a name`);
    if (!Array.isArray(entry.courses)) throw new TypeError(`student ${entry.id} must have a courses array`);

    const seenCodes = new Set();
    entry.courses.forEach((course, j) => {
      const label = `student ${entry.id}, course #${j + 1}`;
      if (course === null || typeof course !== 'object') throw new TypeError(`${label} is not an object`);
      if (typeof course.code !== 'string' || course.code.trim() === '') throw new TypeError(`${label} is missing a course code`);
      if (seenCodes.has(course.code)) throw new Error(`student ${entry.id} has course ${course.code} twice`);
      seenCodes.add(course.code);
      try {
        checkMarks(course.marks);
      } catch (err) {
        throw new err.constructor(`${label} (${course.code}): ${err.message}`);
      }
      if (course.creditHours !== undefined && (!Number.isInteger(course.creditHours) || course.creditHours < 1 || course.creditHours > 6)) {
        throw new RangeError(`${label} (${course.code}): creditHours must be 1-6`);
      }
    });
  });
  return data;
}

export function buildReport(data) {
  const students = data.map(({ id, name, courses }) => new Student(id, name.trim(), courses));
  const reports = students.map((s) => s.toReport());
  const gpas = reports.map((r) => r.gpa);
  return {
    generatedAt: new Date().toISOString(),
    totalStudents: reports.length,
    classAverageGPA: reports.length ? Math.round((gpas.reduce((a, b) => a + b, 0) / reports.length) * 100) / 100 : 0,
    topStudent: reports.length ? reports.reduce((best, r) => (r.gpa > best.gpa ? r : best)).name : null,
    students: reports
  };
}

export function reportToJSON(report, spaces = 2) {
  return JSON.stringify(report, null, spaces);
}

// full pipeline: text in, report object + JSON text out
export function processTranscript(text) {
  const data = validateTranscript(parseTranscriptJSON(text));
  const report = buildReport(data);
  return { report, json: reportToJSON(report) };
}
