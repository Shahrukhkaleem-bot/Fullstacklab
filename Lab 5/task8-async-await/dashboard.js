// Task 8 - Concurrent Academic API Aggregator with async/await

import { fakeFetch } from './fakeFetch.js';

// error types so the caller can tell the failures apart
export class HttpError extends Error {
  constructor(url, status, statusText) {
    super(`HTTP ${status} ${statusText} for ${url}`);
    this.name = 'HttpError';
    this.status = status;
    this.url = url;
  }
}
export class NetworkError extends Error {
  constructor(url, cause) {
    super(`Network failure while requesting ${url}: ${cause.message}`, { cause });
    this.name = 'NetworkError';
    this.url = url;
  }
}
export class InvalidJSONError extends Error {
  constructor(url, cause) {
    super(`Invalid JSON from ${url}: ${cause.message}`, { cause });
    this.name = 'InvalidJSONError';
    this.url = url;
  }
}
export class TimeoutError extends Error {
  constructor(url, ms) {
    super(`Request to ${url} timed out after ${ms} ms`);
    this.name = 'TimeoutError';
    this.url = url;
  }
}

const isAbort = (err) => err?.name === 'AbortError';

// 1. call fetch, 2. check ok, 3. throw on bad status, 4. parse JSON, 5. propagate failures with clear types
export async function getJSON(url, fetchImplementation = fakeFetch, options = {}) {
  if (typeof fetchImplementation !== 'function') throw new TypeError('fetchImplementation must be a function');

  let response;
  try {
    response = await fetchImplementation(url, options);
  } catch (err) {
    if (isAbort(err)) throw err; // let the caller (fetchWithTimeout) decide what an abort means
    throw new NetworkError(url, err);
  }

  if (!response.ok) throw new HttpError(url, response.status, response.statusText);

  try {
    return await response.json();
  } catch (err) {
    if (isAbort(err)) throw err;
    throw new InvalidJSONError(url, err);
  }
}

// Aborts the request after `milliseconds`. The timer is always cleared in finally.
export async function fetchWithTimeout(url, milliseconds, fetchImplementation = fakeFetch) {
  if (!Number.isFinite(milliseconds) || milliseconds <= 0) throw new RangeError('milliseconds must be a positive number');
  const controller = new AbortController();
  const timer = setTimeout(controller.abort.bind(controller), milliseconds);
  try {
    return await getJSON(url, fetchImplementation, { signal: controller.signal });
  } catch (err) {
    if (isAbort(err)) throw new TimeoutError(url, milliseconds);
    throw err;
  } finally {
    clearTimeout(timer); // runs on success, HTTP error, network error, bad JSON and timeout alike
  }
}

// which kind of failure was it?
export function classifyError(err) {
  if (err instanceof TimeoutError) return 'TIMEOUT';
  if (err instanceof HttpError) return err.status >= 500 ? 'HTTP_SERVER_ERROR' : 'HTTP_CLIENT_ERROR';
  if (err instanceof NetworkError) return 'NETWORK';
  if (err instanceof InvalidJSONError) return 'INVALID_JSON';
  return 'UNKNOWN';
}

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export function buildDashboard(users, courses, results) {
  if (![users, courses, results].every(Array.isArray)) throw new TypeError('users, courses and results must be arrays');

  const students = users.filter((u) => u.role === 'student');
  const validResults = results.filter((r) => typeof r.marks === 'number' && r.marks >= 0 && r.marks <= 100);

  // average marks per student
  const perStudent = students.map((s) => {
    const marks = validResults.filter((r) => r.userId === s.id).map((r) => r.marks);
    return { id: s.id, name: s.name, department: s.department, courses: marks.length, average: marks.length ? round2(marks.reduce((a, b) => a + b, 0) / marks.length) : null };
  });
  const graded = perStudent.filter((s) => s.average !== null);

  const departments = graded.reduce((acc, s) => {
    const d = acc[s.department] ?? { students: 0, total: 0, highest: null, failed: 0 };
    return {
      ...acc,
      [s.department]: {
        students: d.students + 1,
        total: d.total + s.average,
        highest: d.highest === null || s.average > d.highest.average ? { name: s.name, average: s.average } : d.highest,
        failed: d.failed + (s.average < 50 ? 1 : 0)
      }
    };
  }, {});

  return {
    totalStudents: students.length,
    totalCourses: courses.length,
    overallAverageMarks: validResults.length ? round2(validResults.reduce((sum, r) => sum + r.marks, 0) / validResults.length) : 0,
    highestPerformingStudent: graded.length ? graded.reduce((best, s) => (s.average > best.average ? s : best)) : null,
    failedStudents: graded.filter((s) => s.average < 50).length,
    departmentStatistics: Object.fromEntries(Object.entries(departments).map(([name, d]) => [name, {
      students: d.students, average: round2(d.total / d.students), highest: d.highest, failed: d.failed
    }])),
    students: perStudent
  };
}

// The three calls do not depend on each other, so they START together and are awaited with Promise.all.
export async function loadDashboard(baseUrl = '', fetchImplementation = fakeFetch) {
  const [users, courses, results] = await Promise.all([
    getJSON(`${baseUrl}/users`, fetchImplementation),
    getJSON(`${baseUrl}/courses`, fetchImplementation),
    getJSON(`${baseUrl}/results`, fetchImplementation)
  ]);
  return buildDashboard(users, courses, results);
}

// For comparison only: sequential awaits wait for each call before starting the next.
export async function loadDashboardSequentially(baseUrl = '', fetchImplementation = fakeFetch) {
  const users = await getJSON(`${baseUrl}/users`, fetchImplementation);
  const courses = await getJSON(`${baseUrl}/courses`, fetchImplementation);
  const results = await getJSON(`${baseUrl}/results`, fetchImplementation);
  return buildDashboard(users, courses, results);
}
