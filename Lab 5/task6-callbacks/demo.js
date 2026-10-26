// Run: npm run task6
import { LegacyRegistrationSystem, CALLBACK_EXPLANATION } from './legacyRegistration.js';

const system = new LegacyRegistrationSystem();

const scenarios = [
  { label: 'success', studentId: 101, course: 'CS401' },
  { label: 'student does not exist', studentId: 999, course: 'CS401' },
  { label: 'prerequisite not completed', studentId: 102, course: 'CS401' },
  { label: 'course is full', studentId: 103, course: 'CS402' },
  { label: 'already registered', studentId: 101, course: 'CS401' }, // runs after the first success
  { label: 'course does not exist', studentId: 101, course: 'CS999' },
  { label: 'no prerequisites needed', studentId: 103, course: 'CS201' },
  { label: 'boundary: takes the last seat of CS401', studentId: 103, course: 'CS401' },
  { label: 'boundary: CS401 now full', studentId: 105, course: 'CS401' }
];

// scenarios run one after another; each next one starts from the previous callback
function runScenario(index) {
  if (index >= scenarios.length) {
    console.log('\nCS401 registered students:', system.db.courses.CS401.registered);
    console.log(CALLBACK_EXPLANATION);
    return;
  }
  const { label, studentId, course } = scenarios[index];
  const started = Date.now();
  system.registerForCourse(studentId, course, (error, confirmation) => {
    const ms = Date.now() - started;
    if (error) console.log(`FAIL  ${label.padEnd(40)} ${error.code}: ${error.message}  (${ms} ms)`);
    else console.log(`OK    ${label.padEnd(40)} ${JSON.stringify(confirmation)}  (${ms} ms)`);
    runScenario(index + 1);
  });
}

console.log('=== Legacy registration (callbacks, error-first) ===');
console.log('Stops early: failures return after fewer stages, so they take less time than a full success.\n');
runScenario(0);

// a missing callback is rejected straight away
try {
  system.loadStudent(101);
} catch (err) {
  console.log(`(sync check) ${err.name}: ${err.message}\n`);
}
