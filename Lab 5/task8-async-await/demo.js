// Run: npm run task8
import { fakeFetch } from './fakeFetch.js';
import { getJSON, fetchWithTimeout, loadDashboard, loadDashboardSequentially, classifyError } from './dashboard.js';

async function timed(promise) {
  const start = Date.now();
  const value = await promise;
  return { value, ms: Date.now() - start };
}

async function main() {
  console.log('=== Concurrent dashboard (Promise.all) ===');
  const concurrent = await timed(loadDashboard('', fakeFetch));
  const { students, ...summary } = concurrent.value;
  console.dir(summary, { depth: null });
  console.table(students);

  const sequential = await timed(loadDashboardSequentially('', fakeFetch));
  console.log(`concurrent load: ${concurrent.ms} ms | sequential load: ${sequential.ms} ms (three 60 ms calls)`);

  console.log('\n=== getJSON against every simulated case ===');
  const urls = ['/courses', '/missing', '/server-error', '/network-failure', '/invalid-json'];
  for (const url of urls) {
    try {
      const data = await getJSON(url, fakeFetch);
      console.log(`${url.padEnd(17)} OK, ${data.length} records`);
    } catch (err) {
      console.log(`${url.padEnd(17)} ${classifyError(err).padEnd(18)} ${err.name}: ${err.message}`);
    }
  }

  console.log('\n=== fetchWithTimeout (AbortController + clearTimeout in finally) ===');
  const timeoutCases = [
    ['/slow', 300], // the slow endpoint needs 1500 ms -> aborted
    ['/slow', 3000], // enough time -> succeeds
    ['/users', 500],
    ['/missing', 500],
    ['/network-failure', 500],
    ['/invalid-json', 500]
  ];
  for (const [url, ms] of timeoutCases) {
    const start = Date.now();
    try {
      const data = await fetchWithTimeout(url, ms, fakeFetch);
      console.log(`${url.padEnd(17)} limit ${String(ms).padStart(4)} ms  OK after ${Date.now() - start} ms`, Array.isArray(data) ? `(${data.length} records)` : data);
    } catch (err) {
      console.log(`${url.padEnd(17)} limit ${String(ms).padStart(4)} ms  ${classifyError(err)} after ${Date.now() - start} ms: ${err.message}`);
    }
  }

  console.log('\n=== A failing service stops Promise.all ===');
  try {
    await loadDashboard('', (url, options) => (url === '/results' ? fakeFetch('/server-error', options) : fakeFetch(url, options)));
  } catch (err) {
    console.log(`${classifyError(err)}: ${err.message}`);
  }

  console.log('\n=== Invalid arguments ===');
  for (const run of [() => getJSON('/users', 'not a function'), () => fetchWithTimeout('/users', -5)]) {
    try {
      await run();
    } catch (err) {
      console.log(`${err.name}: ${err.message}`);
    } finally {
      console.log('  (checked)');
    }
  }

  // proves the timers were cleaned up: if any were left running, the process would wait for them
  console.log('\nAll done. Node exits right away because no timer is left running.');
}

main();
