// Run: npm run task2
import { analyze, gradeFor, rankedMeritList, isValidMarks } from './performance.js';

const results = [
  { id: 1, name: 'Ali', department: 'CS', course: 'FSWD', marks: 82 },
  { id: 2, name: 'Sara', department: 'CS', course: 'FSWD', marks: 91 },
  { id: 3, name: 'Usman', department: 'SE', course: 'FSWD', marks: 47 },
  { id: 4, name: 'Hina', department: 'AI', course: 'FSWD', marks: 73 },
  { id: 5, name: 'Ahmed', department: 'SE', course: 'FSWD', marks: 64 },
  { id: 6, name: 'Zoya', department: 'AI', course: 'FSWD', marks: 91 }
];
const snapshot = JSON.stringify(results);

const report = analyze(results);

console.log('=== A. Result processing ===');
report.processed.forEach((r) => console.log(`${r.name.padEnd(6)} ${String(r.marks).padStart(3)}  ${r.grade.padEnd(2)}  ${r.gradePoints.toFixed(2)}  ${r.status}`));

console.log('\n=== B. Ranked merit list (Sara and Zoya tie on 91, so A-Z by name) ===');
console.table(report.ranked.map(({ rank, name, department, marks }) => ({ rank, name, department, marks })));

console.log('=== C. Department statistics ===');
console.log(report.departments);

console.log('\n=== D. Academic queries ===');
console.log(report.queries);

console.log('\nOriginal results array unchanged:', JSON.stringify(results) === snapshot);
console.log('First element still Ali (sort ran on a copy):', results[0].name === 'Ali');

console.log('\n=== A new department appears (DS) and one broken record ===');
const later = [
  ...results,
  { id: 7, name: 'Bilal', department: 'DS', course: 'FSWD', marks: 88 },
  { id: 8, name: 'Noor', department: 'DS', course: 'FSWD', marks: 50 },
  { id: 9, name: 'Ghost', department: 'CS', course: 'FSWD', marks: 140 }
];
const later2 = analyze(later);
console.log(later2.departments);
console.log('Skipped:', later2.skipped);
console.log('every() on the raw data (includes marks 140):', later.every((r) => isValidMarks(r.marks)));

console.log('\n=== Boundary grades ===');
[100, 85, 84, 80, 75, 70, 65, 60, 50, 49, 0].forEach((m) => console.log(m, gradeFor(m)));

console.log('\n=== Invalid input ===');
try { gradeFor(-1); } catch (err) { console.log(`${err.name}: ${err.message}`); }
try { analyze({}); } catch (err) { console.log(`${err.name}: ${err.message}`); }
console.log('Empty list ranks to:', rankedMeritList([]));
console.log('Empty list queries:', analyze([]).queries);
