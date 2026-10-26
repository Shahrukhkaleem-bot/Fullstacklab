// Run: npm run task1
import { processApplicants, summarize } from './admission.js';

// the three applicants from the case study, plus normal, boundary and invalid cases
const applicants = [
  { id: 'A101', name: 'Sara Khan', age: '19', matricMarks: '91', intermediateMarks: '87', entryTest: '78', program: 'BSCS', feePaid: 'true' },
  { id: 'A102', name: 'Ahmed Ali', age: 'twenty', matricMarks: '88', intermediateMarks: '', entryTest: '72', program: 'BSSE', feePaid: 'false' },
  { id: 'A103', name: 'Hassan', age: '18', matricMarks: '76', intermediateMarks: '83', entryTest: '91', program: 'BSAI', feePaid: 'true' },

  // normal: eligible but below BSSE closing merit (78) -> WAITING
  { id: 'A104', name: 'Zainab Fatima', age: '20', matricMarks: '80', intermediateMarks: '75', entryTest: '74', program: 'BSSE', feePaid: 'true' },
  // normal: high merit but fee not paid -> WAITING
  { id: 'A105', name: 'Bilal Naveed', age: '21', matricMarks: '95', intermediateMarks: '90', entryTest: '88', program: 'BSCS', feePaid: 'false' },
  // not eligible: entry test below 60 -> REJECTED
  { id: 'A106', name: 'Usman Raza', age: '19', matricMarks: '90', intermediateMarks: '85', entryTest: '55', program: 'BSIT', feePaid: 'true' },

  // boundary: age 17 and 30, marks exactly 60 / 100 / 0
  { id: 'A107', name: 'Hira Naeem', age: '17', matricMarks: '100', intermediateMarks: '60', entryTest: '60', program: 'BSIT', feePaid: 'true' },
  { id: 'A108', name: 'Talha Khan', age: '30', matricMarks: '0', intermediateMarks: '100', entryTest: '100', program: 'BSIT', feePaid: 'true' },
  // boundary: merit exactly 70 (70*0.2 + 70*0.3 + 70*0.5)
  { id: 'A109', name: 'Noor Rehman', age: '22', matricMarks: '70', intermediateMarks: '70', entryTest: '70', program: 'BSIT', feePaid: 'true' },

  // invalid cases
  { id: 'A110', name: 'Fahad Javed', age: '16', matricMarks: '101', intermediateMarks: '-5', entryTest: '80', program: 'BSCS', feePaid: 'yes' },
  { id: 'A111', name: 'Maryam', age: '19', matricMarks: '85', intermediateMarks: '80', entryTest: '75', program: 'MBBS', feePaid: 'true' },
  { id: 'A112', name: '   ', age: '19.5', matricMarks: '  ', entryTest: 'NaN', program: '', feePaid: true },
  null
];

const decisions = processApplicants(applicants);
console.log('=== Admission decisions ===');
console.table(decisions.map(({ id, name, program, merit, status }) => ({ id, name, program, merit, status })));
for (const d of decisions) {
  console.log(`${String(d.id).padEnd(5)} ${d.status.padEnd(12)} ${d.reason}`);
}

console.log('\n=== Summary ===');
console.log(summarize(decisions));

console.log('\n=== Invalid input to the engine ===');
try {
  processApplicants('not an array');
} catch (err) {
  console.log(`${err.name}: ${err.message}`);
}
