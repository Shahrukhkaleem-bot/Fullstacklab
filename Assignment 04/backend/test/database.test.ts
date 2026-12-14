import 'reflect-metadata';
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { INestApplication } from '@nestjs/common';
import { createApp } from '../src/bootstrap';
import { seedDemo } from '../src/storage/seed-data';
import { FIXFLOW_STORE, FixFlowStore } from '../src/storage/store';
import { ServiceRequest } from '../src/storage/models';

// This suite resets its target database. Both explicit environment settings are
// required, so a regular npm test can never touch the application's DATABASE_URL.
const databaseUrl = process.env.FIXFLOW_TEST_DATABASE_URL;
const enabled = Boolean(databaseUrl);
if (databaseUrl) {
  process.env.DATABASE_URL = databaseUrl;
  process.env.FIXFLOW_STORAGE = 'postgres';
  const host = new URL(databaseUrl).hostname;
  process.env.DB_SSL = ['localhost', '127.0.0.1', '[::1]'].includes(host) ? 'disable' : 'verify';
  process.env.JWT_SECRET = 'database-test-only-signing-key-at-least-thirty-two-characters';
  process.env.JWT_ISSUER = 'fixflow-database-tests';
  process.env.JWT_EXPIRES_IN_SECONDS = '3600';
  process.env.DEMO_PASSWORD = 'DatabaseTest123!';
  process.env.TRACE_LIFECYCLE = 'false';
}

type Account = 'requester1' | 'requester2' | 'dispatcher' | 'technician1';
type HttpResult = { status: number; data: any; body: any };
const accounts: Account[] = ['requester1', 'requester2', 'dispatcher', 'technician1'];

describe('PostgreSQL persistence, rollback, and independent application instances', {
  concurrency: false,
  skip: !enabled && 'Set FIXFLOW_TEST_DATABASE_URL and FIXFLOW_ALLOW_TEST_RESET=true to use a disposable database',
}, () => {
  let first: INestApplication;
  let second: INestApplication;
  let firstUrl: string;
  let secondUrl: string;
  let firstStore: FixFlowStore;
  let secondStore: FixFlowStore;
  let tokens: Record<Account, string>;
  let sequence = 0;

  before(async () => {
    assert.equal(process.env.FIXFLOW_ALLOW_TEST_RESET, 'true',
      'Explicitly allow resetting this disposable database with FIXFLOW_ALLOW_TEST_RESET=true');
    first = await createApp({ logger: false });
    second = await createApp({ logger: false });
    await first.listen(0, '127.0.0.1');
    await second.listen(0, '127.0.0.1');
    firstUrl = await first.getUrl();
    secondUrl = await second.getUrl();
    firstStore = first.get<FixFlowStore>(FIXFLOW_STORE);
    secondStore = second.get<FixFlowStore>(FIXFLOW_STORE);
    assert.notEqual(firstStore, secondStore, 'The application instances have independent stores and pools');
  });

  after(async () => {
    await first?.close();
    await second?.close();
  });

  beforeEach(async () => {
    await seedDemo(first, { reset: true });
    await firstStore.transaction(state => { state.requests = []; });
    tokens = {} as Record<Account, string>;
    for (const account of accounts) {
      const login = await http(firstUrl, 'POST', '/api/auth/login', undefined, {
        email: `${account}@fixflow.test`, password: process.env.DEMO_PASSWORD,
      });
      assert.equal(login.status, 200);
      tokens[account] = login.data.accessToken;
    }
  });

  async function http(baseUrl: string, method: string, path: string, account?: Account,
    body?: unknown): Promise<HttpResult> {
    const headers: Record<string, string> = {};
    if (account) headers.Authorization = `Bearer ${tokens[account]}`;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(`${baseUrl}${path}`, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body),
    });
    const parsed = await response.json() as any;
    assert.ok(response.headers.get('x-request-id'));
    assert.equal(JSON.stringify(parsed).includes('passwordHash'), false);
    assert.equal(JSON.stringify(parsed).includes('authId'), false);
    return { status: response.status, data: parsed.data, body: parsed };
  }

  function payload() {
    return {
      title: `Database persistence request ${++sequence}`,
      description: 'The classroom lights need inspection and a replacement component.',
      categoryId: 1, building: 'Main Block', room: 'A-101', priority: 'MEDIUM',
    };
  }

  async function create(baseUrl = firstUrl): Promise<ServiceRequest> {
    const response = await http(baseUrl, 'POST', '/api/requests', 'requester1', payload());
    assert.equal(response.status, 201, JSON.stringify(response.body));
    return response.data;
  }

  async function details(baseUrl: string, id: number): Promise<ServiceRequest> {
    const response = await http(baseUrl, 'GET', `/api/requests/${id}`, 'dispatcher');
    assert.equal(response.status, 200, JSON.stringify(response.body));
    return response.data;
  }

  async function assign(baseUrl: string, id: number): Promise<HttpResult> {
    return http(baseUrl, 'POST', `/api/requests/${id}/assign`, 'dispatcher', { technicianId: 3 });
  }

  it('persists users, tokens, requests, assignments, history and feedback across restart; repeated seed preserves data', async () => {
    const request = await create();
    assert.deepEqual(await details(secondUrl, request.id), request, 'Another application immediately reads the committed row');
    assert.equal((await assign(secondUrl, request.id)).status, 200);
    assert.equal((await http(firstUrl, 'POST', `/api/requests/${request.id}/start`, 'technician1', {})).status, 200);
    assert.equal((await http(secondUrl, 'POST', `/api/requests/${request.id}/resolve`, 'technician1', {
      resolutionNote: 'Replaced the lighting component and tested normal operation.',
    })).status, 200);
    assert.equal((await http(firstUrl, 'POST', `/api/requests/${request.id}/close`, 'requester1', {})).status, 200);
    assert.equal((await http(secondUrl, 'POST', `/api/requests/${request.id}/feedback`, 'requester1', {
      rating: 5, comment: 'Repair survived the database round trip.',
    })).status, 201);
    const complete = await details(secondUrl, request.id);
    assert.equal(complete.history.length, 5);
    assert.equal(complete.assignment?.technicianId, 3);
    assert.equal(complete.feedback?.rating, 5);
    const beforeRestart = await secondStore.read(state => state);
    await seedDemo(second);
    await seedDemo(second);
    assert.deepEqual(await secondStore.read(state => state), beforeRestart, 'Default seeding never resets existing data');

    await first.close();
    first = await createApp({ logger: false });
    await first.listen(0, '127.0.0.1');
    firstUrl = await first.getUrl();
    firstStore = first.get<FixFlowStore>(FIXFLOW_STORE);
    assert.deepEqual(await firstStore.read(state => state), beforeRestart, 'Normal startup never seeds or resets the database');
    assert.deepEqual(await details(firstUrl, request.id), complete, 'A pre-restart token still authenticates against the same account');
    assert.equal((await http(firstUrl, 'GET', '/api/categories', 'requester1')).status, 200);
  });

  it('rolls back callback errors and SQL constraint violations without partial rows or counter changes', async () => {
    const request = await create();
    const before = await firstStore.read(state => state);
    await assert.rejects(firstStore.transaction(state => {
      state.users[0].fullName = 'This must roll back';
      state.requests[0].title = 'This must also roll back';
      state.requests[0].history[0].note = 'Rejected history change';
      state.counters.history += 1;
      throw new Error('Deliberately abort the transaction');
    }), (error: any) => error.getStatus() === 503);
    assert.deepEqual(await secondStore.read(state => state), before);

    // A late child-table constraint failure must undo earlier parent-row updates.
    await assert.rejects(firstStore.transaction(state => {
      state.requests[0].title = 'SQL failure must roll this back';
      state.requests[0].history[0].actorId = 999999;
      state.counters.history += 1;
    }), (error: any) => error.getStatus() === 400);
    assert.deepEqual(await secondStore.read(state => state), before);
    await assert.rejects(firstStore.transaction((async () => {}) as never), /synchronous/);
    assert.deepEqual(await secondStore.read(state => state), before);
    const escapedRead = await firstStore.read(state => state.requests[0]);
    escapedRead.title = 'Escaped read mutation';
    const escapedWrite = await firstStore.transaction(state => state.requests[0]);
    escapedWrite.title = 'Escaped write mutation';
    assert.deepEqual(await secondStore.read(state => state), before, 'Returned references cannot mutate committed database state');
    assert.equal((await assign(secondUrl, request.id)).status, 200, 'A rejected transaction releases its connection and lock');
    assert.equal((await details(firstUrl, request.id)).history.length, 2);
  });

  it('serializes competing creations across two application instances at the five-active limit', async () => {
    for (let index = 0; index < 4; index++) await create();
    const before = await firstStore.read(state => state.counters);
    const results = await Promise.all(Array.from({ length: 6 }, (_, index) =>
      http(index % 2 ? firstUrl : secondUrl, 'POST', '/api/requests', 'requester1', payload())));
    assert.deepEqual(results.map(result => result.status).sort(), [201, 409, 409, 409, 409, 409]);
    const stored = await secondStore.read(state => state);
    assert.equal(stored.requests.length, 5);
    assert.equal(new Set(stored.requests.map(request => request.id)).size, 5);
    assert.ok(stored.requests.every(request => request.history.length === 1));
    assert.equal(stored.counters.request, before.request + 1);
    assert.equal(stored.counters.history, before.history + 1, 'Failed creations consume no request IDs or history IDs');
    assert.deepEqual(await firstStore.read(state => state), stored);
  });

  it('serializes competing assignments and starts without failed history or excess technician workload', async () => {
    const requests: ServiceRequest[] = [];
    for (let index = 0; index < 5; index++) requests.push(await create());
    for (const request of requests.slice(0, 2)) assert.equal((await assign(firstUrl, request.id)).status, 200);
    const contenders = requests.slice(2, 4);
    const before = await Promise.all(contenders.map(request => details(secondUrl, request.id)));
    const assigned = await Promise.all(contenders.map((request, index) => assign(index ? firstUrl : secondUrl, request.id)));
    assert.deepEqual(assigned.map(result => result.status).sort(), [200, 409]);
    for (const [index, request] of contenders.entries()) {
      const current = await details(secondUrl, request.id);
      if (assigned[index].status === 409) assert.deepEqual(current, before[index], 'Failed assignment leaves the entire row and history unchanged');
      else assert.equal(current.history.length, before[index].history.length + 1);
    }
    const report = await http(secondUrl, 'GET', '/api/dashboard', 'technician1');
    assert.equal(report.status, 200);
    assert.equal(report.data.workload, 3);
    const target = requests[4];
    const sameRequest = await Promise.all([firstUrl, secondUrl].map(baseUrl =>
      http(baseUrl, 'POST', `/api/requests/${target.id}/assign`, 'dispatcher', { technicianId: 5 })));
    assert.deepEqual(sameRequest.map(result => result.status).sort(), [200, 409]);
    assert.equal((await details(firstUrl, target.id)).history.length, 2);
    const starts = await Promise.all([firstUrl, secondUrl].map(baseUrl =>
      http(baseUrl, 'POST', `/api/requests/${requests[0].id}/start`, 'technician1', {})));
    assert.deepEqual(starts.map(result => result.status).sort(), [200, 409]);
    assert.equal((await details(secondUrl, requests[0].id)).history.length, 3);
  });
});
