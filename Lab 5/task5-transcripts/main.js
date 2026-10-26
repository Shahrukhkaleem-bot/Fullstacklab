// Run: npm run task5
// default import (Student), named imports, and an aliased named import (calculateGPA as gpaOf)
import Student from './Student.js';
import { calculateGrade, calculateAverage, calculateGPA as gpaOf } from './gradeUtils.js';
import { processTranscript, parseTranscriptJSON } from './transcriptService.js';

const rawData = `
[
  {
    "id": 101,
    "name": "Ali",
    "courses": [
      { "code": "CS301", "marks": 81 },
      { "code": "CS302", "marks": 74 }
    ]
  },
  {
    "id": 102,
    "name": "Sara",
    "courses": [
      { "code": "CS301", "marks": 92, "creditHours": 3 },
      { "code": "CS302", "marks": 88, "creditHours": 3 },
      { "code": "MT201", "marks": 65, "creditHours": 2 }
    ]
  }
]`;

const cases = [
  ['valid transcript', rawData],
  ['malformed JSON', '[{ "id": 101, "name": "Ali", "courses": [ ] '],
  ['missing student id', '[{ "name": "Ali", "courses": [] }]'],
  ['duplicate ids', '[{ "id": 1, "name": "A", "courses": [] }, { "id": 1, "name": "B", "courses": [] }]'],
  ['marks above 100', '[{ "id": 5, "name": "Usman", "courses": [{ "code": "CS301", "marks": 104 }] }]'],
  ['marks below 0', '[{ "id": 6, "name": "Hina", "courses": [{ "code": "CS301", "marks": -3 }] }]'],
  ['missing course code', '[{ "id": 7, "name": "Zoya", "courses": [{ "marks": 70 }] }]'],
  ['not an array', '{ "id": 8 }'],
  ['boundary marks 0 and 100, no courses', '[{ "id": 9, "name": "Edge", "courses": [{ "code": "X1", "marks": 0 }, { "code": "X2", "marks": 100 }] }, { "id": 10, "name": "Fresh", "courses": [] }]']
];

for (const [label, text] of cases) {
  console.log(`\n--- ${label} ---`);
  try {
    const { report, json } = processTranscript(text);
    report.students.forEach((s) => console.log(`${s.id} ${s.name}: average ${s.average}, GPA ${s.gpa}`, s.courses.map((c) => `${c.code}=${c.grade}`).join(' ')));
    console.log(`class average GPA ${report.classAverageGPA}, top student ${report.topStudent}`);
    console.log('JSON round-trip works:', JSON.parse(json).totalStudents === report.totalStudents);
    if (label === 'valid transcript') console.log(json);
  } catch (err) {
    console.log(`REJECTED -> ${err.name}: ${err.message}`);
  } finally {
    // runs after both success and failure
    console.log(`(finished checking: ${label})`);
  }
}

console.log('\n--- Using the modules directly ---');
const ali = new Student(201, 'Ali', [{ code: 'CS401', marks: 77 }, { code: 'CS402', marks: 59 }]);
console.log('Student instance:', ali.toReport());
console.log('calculateGrade(84) =', calculateGrade(84), '| calculateAverage([70, 80, 90]) =', calculateAverage([70, 80, 90]));
console.log('gpaOf (alias of calculateGPA):', gpaOf([{ marks: 90, creditHours: 3 }, { marks: 60, creditHours: 1 }]));

try {
  parseTranscriptJSON(42);
} catch (err) {
  console.log(`${err.name}: ${err.message}`);
} finally {
  console.log('done');
}
