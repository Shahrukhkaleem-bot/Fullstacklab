// Named exports for grade calculations

const SCALE = [
  [85, 'A', 4.0],
  [80, 'A-', 3.67],
  [75, 'B+', 3.33],
  [70, 'B', 3.0],
  [65, 'B-', 2.67],
  [60, 'C+', 2.33],
  [50, 'C', 2.0],
  [0, 'F', 0.0]
];

// Number.EPSILON fixes floating-point cases like 3.335 * 100 = 333.4999...
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export function checkMarks(marks) {
  if (typeof marks !== 'number' || Number.isNaN(marks)) throw new TypeError(`marks must be a number, got ${JSON.stringify(marks)}`);
  if (marks < 0 || marks > 100) throw new RangeError(`marks ${marks} must be between 0 and 100`);
  return marks;
}

export function calculateGrade(marks) {
  checkMarks(marks);
  return SCALE.find(([min]) => marks >= min)[1];
}

export function gradePoints(marks) {
  checkMarks(marks);
  return SCALE.find(([min]) => marks >= min)[2];
}

export function calculateAverage(marksList) {
  if (!Array.isArray(marksList)) throw new TypeError('marks list must be an array');
  if (marksList.length === 0) return 0;
  return round2(marksList.reduce((sum, m) => sum + checkMarks(m), 0) / marksList.length);
}

// GPA weighted by credit hours: courses = [{ marks, creditHours }]
export function calculateGPA(courses) {
  if (!Array.isArray(courses)) throw new TypeError('courses must be an array');
  const credits = courses.reduce((sum, c) => sum + c.creditHours, 0);
  if (credits === 0) return 0;
  const points = courses.reduce((sum, c) => sum + gradePoints(c.marks) * c.creditHours, 0);
  return round2(points / credits);
}
