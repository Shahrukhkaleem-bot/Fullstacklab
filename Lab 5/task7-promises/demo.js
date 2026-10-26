// Run: npm run task7
import {
  RegistrationServices, registerWithChain, brokenChain, runPostRegistration,
  getCourseFromAnyServer, getCourseWithRace, COMBINATOR_NOTES
} from './promiseServices.js';

const services = new RegistrationServices();

async function main() {
  // await is only used here in the demo runner to print sections in order;
  // the engine itself (promiseServices.js) uses .then/.catch/.finally only.
  console.log('=== Part A: registration chain ===');
  const runs = [
    ['success', 101, 'CS401'],
    ['student does not exist', 999, 'CS401'],
    ['course does not exist', 101, 'CS999'],
    ['prerequisite missing', 102, 'CS401'],
    ['course full', 101, 'CS402'],
    ['already registered', 101, 'CS401'],
    ['boundary: last seat', 103, 'CS401']
  ];
  let confirmation = null;
  for (const [label, studentId, course] of runs) {
    const log = [];
    await registerWithChain(services, studentId, course, log)
      .then((result) => {
        if (label === 'success') confirmation = result;
        console.log(`OK   ${label.padEnd(24)} ${JSON.stringify({ studentId: result.studentId, course: result.course, status: result.status })}`);
      })
      .catch((err) => console.log(`FAIL ${label.padEnd(24)} ${err.name} from ${err.service}: ${err.message}`));
    console.log(`     steps: ${log.join(' | ')}`);
  }

  console.log('\n=== Missing return in .then() breaks the chain ===');
  await brokenChain(services, 101, 'CS401')
    .then(() => console.log('should not get here'))
    .catch((err) => console.log(`${err.name}: ${err.message}  <- the next stage got undefined because the earlier .then did not return`));

  console.log('\n=== Part B: post-registration services (Promise.allSettled) ===');
  const report = await runPostRegistration(services, confirmation);
  console.log(report.map(({ service, status }) => ({ service, status })));
  console.log('details:', report);

  // a student whose SMS fails (no phone)
  const saraConfirmation = { studentId: 102, course: 'CS402', status: 'REGISTERED', student: { name: 'Sara', email: 'sara@au.edu.pk', phone: '' } };
  console.log('Sara (no phone):', (await runPostRegistration(services, saraConfirmation)).map(({ service, status }) => `${service}:${status}`).join(', '));

  console.log('\n=== Part C: two course servers ===');
  const show = (label, promise) => promise
    .then((r) => console.log(`${label.padEnd(52)} -> ${r.server} returned ${r.course.code} ${r.course.title}`))
    .catch((err) => console.log(`${label.padEnd(52)} -> ${err.name}: ${err.errors ? err.errors.map((e) => e.message).join(' / ') : err.message}`));

  await show('any: both up, backup faster', getCourseFromAnyServer(services, 'CS401', 120, 40));
  await show('any: primary fails fast, backup slower', getCourseFromAnyServer(services, 'CS401', 20, 100, true));
  await show('race: primary fails fast, backup slower', getCourseWithRace(services, 'CS401', 20, 100, true));
  await show('any: both servers fail', getCourseFromAnyServer(services, 'CS401', 30, 60, true, true));

  console.log('\nWhy these combinators:');
  Object.values(COMBINATOR_NOTES).forEach((note) => console.log(` - ${note}`));
  console.log('\nCS401 registered:', services.data.courses.CS401.registered, '| audit log entries:', services.data.auditLog.length);
}

main();
