// Task 2 - Academic Performance Intelligence Engine
// All main analytics use array methods. None of them change the input array:
// sort() mutates, so it is only ever called on a copy made with slice().

export const GRADE_SCALE = [
  { min: 85, grade: 'A', gradePoints: 4.0 },
  { min: 80, grade: 'A-', gradePoints: 3.67 },
  { min: 75, grade: 'B+', gradePoints: 3.33 },
  { min: 70, grade: 'B', gradePoints: 3.0 },
  { min: 65, grade: 'B-', gradePoints: 2.67 },
  { min: 60, grade: 'C+', gradePoints: 2.33 },
  { min: 50, grade: 'C', gradePoints: 2.0 },
  { min: 0, grade: 'F', gradePoints: 0.0 }
];
export const PASS_MARK = 50;

export const isValidMarks = (marks) => typeof marks === 'number' && Number.isFinite(marks) && marks >= 0 && marks <= 100;

// Number.EPSILON fixes floating-point cases like 3.335 * 100 = 333.4999...
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export function gradeFor(marks) {
  if (!isValidMarks(marks)) throw new RangeError(`marks must be a number from 0 to 100, got ${marks}`);
  const { grade, gradePoints } = GRADE_SCALE.find((band) => marks >= band.min);
  return { grade, gradePoints, status: marks >= PASS_MARK ? 'PASS' : 'FAIL' };
}

// Separates usable records from broken ones instead of crashing on the first bad row
export function validateResults(results) {
  if (!Array.isArray(results)) throw new TypeError('results must be an array');
  const problems = [];
  const valid = results.filter((r, index) => {
    const reasons = [];
    if (r === null || typeof r !== 'object') reasons.push('record is not an object');
    else {
      if (typeof r.name !== 'string' || r.name.trim() === '') reasons.push('name is missing');
      if (typeof r.department !== 'string' || r.department.trim() === '') reasons.push('department is missing');
      if (!isValidMarks(r.marks)) reasons.push(`marks ${r.marks} is not between 0 and 100`);
    }
    if (reasons.length) problems.push({ index, id: r?.id ?? null, reasons });
    return reasons.length === 0;
  });
  return { valid, problems };
}

// A. grade, status and gradePoints for each student (new objects, input untouched)
export function processResults(results) {
  return results.map((r) => ({ ...r, ...gradeFor(r.marks) }));
}

// B. marks descending, ties broken by name A-Z, on a copy of the array
export function rankedMeritList(results) {
  return results
    .slice()
    .sort((a, b) => b.marks - a.marks || a.name.localeCompare(b.name))
    .map((r, index) => ({ rank: index + 1, ...r }));
}

// C. statistics per department, works for any department name that appears
export function departmentStatistics(results) {
  const totals = results.reduce((acc, r) => {
    const current = acc[r.department] ?? { students: 0, totalMarks: 0, highest: -Infinity, passed: 0 };
    return {
      ...acc,
      [r.department]: {
        students: current.students + 1,
        totalMarks: current.totalMarks + r.marks,
        highest: Math.max(current.highest, r.marks),
        passed: current.passed + (r.marks >= PASS_MARK ? 1 : 0)
      }
    };
  }, {});

  return Object.fromEntries(
    Object.entries(totals).map(([dept, t]) => [dept, {
      students: t.students,
      average: round2(t.totalMarks / t.students),
      highest: t.highest,
      passed: t.passed,
      failed: t.students - t.passed
    }])
  );
}

export const overallAverage = (results) =>
  results.length ? round2(results.reduce((sum, r) => sum + r.marks, 0) / results.length) : 0;

// D. academic queries
export function academicQueries(results) {
  const average = overallAverage(results);
  return {
    firstAbove85: results.find((r) => r.marks > 85) ?? null,
    firstFailedIndex: results.findIndex((r) => r.marks < PASS_MARK), // -1 when nobody failed
    anyFailed: results.some((r) => r.marks < PASS_MARK),
    allMarksValid: results.every((r) => isValidMarks(r.marks)),
    overallAverage: average,
    aboveAverage: results.filter((r) => r.marks > average).map((r) => r.name),
    topThree: rankedMeritList(results).slice(0, 3).map((r) => r.name)
  };
}

// one call that runs every part, skipping invalid rows
export function analyze(rawResults) {
  const { valid, problems } = validateResults(rawResults);
  return {
    processed: processResults(valid),
    ranked: rankedMeritList(valid),
    departments: departmentStatistics(valid),
    queries: academicQueries(valid),
    skipped: problems
  };
}
