import 'reflect-metadata';
import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it, TestContext } from 'node:test';
import { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createApp } from '../src/bootstrap';
import { seedDemo } from '../src/storage/seed-data';
import { FIXFLOW_STORE, FixFlowStore } from '../src/storage/store';
import { ServiceRequest, RequestStatus } from '../src/storage/models';

// These values belong only to this isolated test process. Access tokens are
// generated at runtime and are never written into the submitted test files.
process.env.JWT_SECRET = 'acceptance-test-signing-key-only-at-least-32-characters';
process.env.JWT_EXPIRES_IN_SECONDS = '3600';
process.env.DEMO_PASSWORD = 'TestOnly123!';
process.env.TRACE_LIFECYCLE = 'true';
process.env.JWT_ISSUER = 'fixflow-acceptance';
if (process.env.FIXFLOW_TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.FIXFLOW_TEST_DATABASE_URL;
  process.env.FIXFLOW_STORAGE = 'postgres';
  const host = new URL(process.env.FIXFLOW_TEST_DATABASE_URL).hostname;
  process.env.DB_SSL = ['localhost', '127.0.0.1', '[::1]'].includes(host) ? 'disable' : 'verify';
} else {
  process.env.FIXFLOW_STORAGE = 'memory';
}

type Account = 'requester1' | 'requester2' | 'technician1' | 'technician2' | 'technician3' | 'dispatcher';
type JsonObject = Record<string, any>;
type HttpResult = { status: number; body: JsonObject; data: any; requestId: string };
type LogEntry = { event: string; requestId: string; stage?: string; [key: string]: any };
const accounts: Account[] = ['requester1', 'requester2', 'technician1', 'technician2', 'technician3', 'dispatcher'];
const statusNames = Object.values(RequestStatus);
const resolutionNote = 'Replaced the damaged component and verified normal operation.';
const reopeningReason = 'The same issue returned during the next class.';

describe('FixFlow executable HTTP acceptance scenarios', { concurrency: false }, () => {
  let app: INestApplication;
  let baseUrl: string;
  let store: FixFlowStore;
  let tokens: Record<Account, string>;
  let titleSequence = 0;
  const requestIds = new Set<string>();
  const logs: LogEntry[] = [];
  const originalLog = console.log;

  before(async () => {
    console.log = (...values: unknown[]) => {
      for (const value of values) {
        if (typeof value !== 'string') continue;
        try {
          const parsed = JSON.parse(value);
          if (parsed && typeof parsed === 'object' && parsed.event) logs.push(parsed);
        } catch { /* Framework output is irrelevant to structured lifecycle evidence. */ }
      }
    };
    app = await createApp({ logger: false });
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
    store = app.get<FixFlowStore>(FIXFLOW_STORE);
  });

  after(async () => {
    try { await app?.close(); } finally { console.log = originalLog; }
  });

  beforeEach(async () => {
    await seedDemo(app, { reset: true });
    // Retain seeded users/categories and monotonically increasing counters.
    // Each scenario controls its requests through HTTP after this atomic reset.
    await store.transaction(state => { state.requests = []; });
    await loginAccounts();
  });

  async function loginAccounts(): Promise<void> {
    tokens = {} as Record<Account, string>;
    for (const account of accounts) {
      const response = await expectHttp(200, 'POST', '/api/auth/login', undefined, {
        email: `${account}@fixflow.test`, password: process.env.DEMO_PASSWORD,
      });
      tokens[account] = response.data.accessToken;
      assert.equal(typeof tokens[account], 'string');
    }
  }

  async function http(method: string, path: string, actor?: Account | null, body?: unknown,
    authorization?: string): Promise<HttpResult> {
    const headers: Record<string, string> = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (actor) headers.Authorization = `Bearer ${tokens[actor]}`;
    if (authorization !== undefined) headers.Authorization = authorization;
    const response = await fetch(`${baseUrl}${path}`, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body),
    });
    const parsed = await response.json() as JsonObject;
    const requestId = response.headers.get('x-request-id');
    assert.ok(requestId, `${method} ${path} must include X-Request-Id`);
    assert.ok(!requestIds.has(requestId), 'Every HTTP request gets a fresh request ID');
    requestIds.add(requestId);
    assert.equal(JSON.stringify(parsed).includes('passwordHash'), false, 'Never disclose password hashes');
    assert.equal(JSON.stringify(parsed).includes('authId'), false, 'Keep account authentication identities private');
    assert.equal(Object.hasOwn(parsed, 'stack'), false, 'Never disclose internal stack traces');
    if (response.ok) {
      assert.equal(parsed.success, true);
      assert.equal(parsed.requestId, requestId);
      assert.deepEqual(Object.keys(parsed).sort(), ['data', 'requestId', 'success']);
      assert.notEqual(parsed.data?.success, true, 'Do not wrap a successful response twice');
    } else {
      assert.equal(parsed.statusCode, response.status);
      assert.equal(Object.hasOwn(parsed, 'success'), false, 'Exceptions remain standard NestJS errors');
      assert.ok(parsed.message, 'Rejected requests explain the failure');
    }
    return { status: response.status, body: parsed, data: parsed.data, requestId };
  }

  async function expectHttp(status: number, method: string, path: string, actor?: Account | null,
    body?: unknown, authorization?: string): Promise<HttpResult> {
    const response = await http(method, path, actor, body, authorization);
    assert.equal(response.status, status, `${method} ${path}: ${JSON.stringify(response.body)}`);
    return response;
  }

  function requestPayload(overrides: JsonObject = {}): JsonObject {
    return {
      title: `Projector repair ${++titleSequence}`,
      description: 'The classroom projector has stopped displaying the connected computer.',
      categoryId: 1, building: 'Academic Block', room: 'A-101', priority: 'MEDIUM', ...overrides,
    };
  }

  async function createRequest(actor: Account = 'requester1', overrides: JsonObject = {}): Promise<ServiceRequest> {
    return (await expectHttp(201, 'POST', '/api/requests', actor, requestPayload(overrides))).data;
  }

  async function detail(id: number, actor: Account = 'dispatcher'): Promise<ServiceRequest> {
    return (await expectHttp(200, 'GET', `/api/requests/${id}`, actor)).data;
  }

  async function action(id: number, name: string, actor: Account, body: JsonObject = {}, status = 200): Promise<HttpResult> {
    return expectHttp(status, 'POST', `/api/requests/${id}/${name}`, actor, body);
  }

  async function resolveRequest(request: ServiceRequest, technician: Account = 'technician1', technicianId = 3): Promise<ServiceRequest> {
    await action(request.id, 'assign', 'dispatcher', { technicianId });
    await action(request.id, 'start', technician);
    return (await action(request.id, 'resolve', technician, { resolutionNote })).data;
  }

  async function closedRequest(technician: Account = 'technician1', technicianId = 3): Promise<ServiceRequest> {
    const request = await createRequest();
    await resolveRequest(request, technician, technicianId);
    return (await action(request.id, 'close', 'requester1')).data;
  }

  async function unchanged(id: number, operation: () => Promise<unknown>): Promise<void> {
    const before = await detail(id);
    await operation();
    assert.deepEqual(await detail(id), before, 'A rejected operation cannot mutate request, assignment, or history');
  }

  async function dashboard(actor: Account): Promise<JsonObject> {
    return (await expectHttp(200, 'GET', '/api/dashboard', actor)).data;
  }

  function assertStatusCounts(counts: JsonObject, expected: Partial<Record<RequestStatus, number>>): void {
    for (const status of statusNames) assert.equal(counts[status], expected[status] ?? 0, `Count for ${status}`);
  }

  it('01 registration and login reject duplicate email, incorrect password, and role escalation', async () => {
    const registration = {
      fullName: '  Campus Test User  ', email: '  NEW.USER@EXAMPLE.TEST  ', password: ' spaces 123 ',
    };
    const created = (await expectHttp(201, 'POST', '/api/auth/register', undefined, registration)).data;
    assert.equal(created.fullName, 'Campus Test User');
    assert.equal(created.email, 'new.user@example.test');
    assert.equal(created.role, 'REQUESTER');
    assert.ok(Number.isInteger(created.id) && created.id > 6);
    assert.equal(Object.hasOwn(created, 'password'), false);
    await expectHttp(409, 'POST', '/api/auth/register', undefined, { ...registration, email: 'new.USER@example.test' });
    const login = (await expectHttp(200, 'POST', '/api/auth/login', undefined, {
      email: ' NEW.USER@EXAMPLE.TEST ', password: registration.password,
    })).data;
    assert.equal(login.user.id, created.id);
    assert.equal(login.expiresIn, 3600);
    assert.equal(login.accessToken.split('.').length, 3);
    await expectHttp(401, 'POST', '/api/auth/login', undefined, { email: created.email, password: 'Incorrect123!' });
    await expectHttp(401, 'POST', '/api/auth/login', undefined, { email: created.email, password: registration.password.trim() });
    await expectHttp(401, 'POST', '/api/auth/login', undefined, { email: 'missing@example.test', password: 'Incorrect123!' });
    for (const prohibited of [{ role: 'DISPATCHER' }, { id: 900 }, { userId: 900 }, { supportedCategoryIds: [1] }]) {
      await expectHttp(400, 'POST', '/api/auth/register', undefined, {
        ...registration, email: 'escalation@example.test', ...prohibited,
      });
    }
    for (const invalid of [
      { fullName: '  ' }, { fullName: 'ab' }, { fullName: 'x'.repeat(81) }, { fullName: null },
      { email: 'not-an-email' }, { email: null }, { password: 'short1' }, { password: 'abcdefgh' },
      { password: '12345678' }, { password: 'a1'.repeat(37) }, { password: null },
    ]) await expectHttp(400, 'POST', '/api/auth/register', undefined, { ...registration, ...invalid });
    await expectHttp(400, 'POST', '/api/auth/login', undefined, { email: created.email, password: registration.password, role: 'DISPATCHER' });
    const stored = await store.read(state => state.users.find(user => user.id === created.id)!);
    assert.ok(stored.passwordHash && stored.passwordHash !== registration.password);
    assert.equal(Object.hasOwn(stored, 'password'), false);
  });

  it('02 JWT, role guards, and ownership reject unauthorized access without revealing state', async () => {
    for (const authorization of [undefined, 'Bearer not-a-jwt', 'Basic abc', 'Bearer']) {
      await expectHttp(401, 'GET', '/api/categories', undefined, undefined, authorization);
    }
    const expired = app.get(JwtService).sign({ sub: 1, role: 'REQUESTER' }, { expiresIn: -1 });
    await expectHttp(401, 'GET', '/api/dashboard', undefined, undefined, `Bearer ${expired}`);
    const request = await createRequest();
    await expectHttp(403, 'GET', `/api/requests/${request.id}`, 'requester2');
    await expectHttp(403, 'GET', `/api/requests/${request.id}`, 'technician1');
    await unchanged(request.id, () => expectHttp(403, 'PATCH', `/api/requests/${request.id}`, 'requester2', { title: 'Cannot edit this request' }));
    for (const operation of ['cancel', 'close', 'reopen', 'feedback']) {
      const body = operation === 'reopen' ? { reason: reopeningReason } : operation === 'feedback' ? { rating: 5 } : {};
      await unchanged(request.id, () => action(request.id, operation, 'requester2', body, 403));
    }
    await expectHttp(403, 'POST', '/api/requests', 'dispatcher', requestPayload());
    await expectHttp(403, 'POST', '/api/requests', 'technician1', requestPayload());
    await action(request.id, 'assign', 'requester1', { technicianId: 3 }, 403);
    await action(request.id, 'assign', 'technician1', { technicianId: 3 }, 403);
    await action(request.id, 'start', 'requester1', {}, 403);
    await action(request.id, 'close', 'dispatcher', {}, 403);
    await expectHttp(403, 'POST', '/api/categories', 'requester1', { name: 'Cleaning', description: 'Campus cleaning services.' });
    await expectHttp(404, 'GET', '/api/requests/999999', 'dispatcher');
    await expectHttp(404, 'PATCH', '/api/categories/999999', 'dispatcher', { active: false });
  });

  it('03 complete OPEN to CLOSED workflow records audit history, feedback, and role dashboards', async () => {
    const created = await createRequest('requester1', { title: '  Classroom projector fault  ', description: '  A classroom projector repeatedly loses its HDMI input signal.  ' });
    assert.equal(created.title, 'Classroom projector fault');
    assert.equal(created.requesterId, 1);
    assert.equal(created.status, 'OPEN');
    assert.equal(created.assignment, null);
    assert.equal(created.history.length, 1);
    assert.equal(created.history[0].oldStatus, null);
    const edited = (await expectHttp(200, 'PATCH', `/api/requests/${created.id}`, 'requester1', {
      title: 'Revised classroom projector fault', room: '  A-102  ', priority: 'HIGH',
    })).data;
    assert.equal(edited.room, 'A-102');
    assert.equal(edited.requesterId, created.requesterId);
    assert.equal(edited.status, created.status);
    assert.deepEqual(edited.assignment, created.assignment);
    assert.deepEqual(edited.history, created.history);
    const assigned = (await action(created.id, 'assign', 'dispatcher', { technicianId: 3 })).data;
    assert.equal(assigned.status, 'ASSIGNED');
    assert.equal(assigned.assignment.technicianId, 3);
    assert.equal(assigned.assignment.assignedBy, 6);
    assert.equal((await dashboard('technician1')).workload, 1);
    assert.equal((await expectHttp(200, 'POST', `/api/requests/${created.id}/start`, 'technician1')).data.status, 'IN_PROGRESS');
    const resolved = (await action(created.id, 'resolve', 'technician1', { resolutionNote: `  ${resolutionNote}  ` })).data;
    assert.equal(resolved.status, 'RESOLVED');
    assert.equal(resolved.completedByTechnicianId, 3);
    assert.equal((await dashboard('technician1')).workload, 0);
    const closed = (await expectHttp(200, 'POST', `/api/requests/${created.id}/close`, 'requester1')).data;
    assert.equal(closed.status, 'CLOSED');
    assert.deepEqual(closed.history.map((event: JsonObject) => event.newStatus), ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']);
    assert.deepEqual(closed.history.map((event: JsonObject) => event.oldStatus), [null, 'OPEN', 'ASSIGNED', 'IN_PROGRESS', 'RESOLVED']);
    assert.deepEqual(closed.history.map((event: JsonObject) => event.actorId), [1, 6, 3, 3, 1]);
    assert.equal(closed.history[3].note, resolutionNote);
    assert.equal(new Set(closed.history.map((event: JsonObject) => event.id)).size, 5);
    const dates = closed.history.map((event: JsonObject) => Date.parse(event.timestamp));
    assert.ok(dates.every((date: number) => Number.isFinite(date)));
    assert.deepEqual(dates, [...dates].sort((a, b) => a - b));
    const feedback = (await action(created.id, 'feedback', 'requester1', { rating: 5, comment: '  Excellent repair.  ' }, 201)).data;
    assert.equal(feedback.rating, 5);
    assert.equal(feedback.comment, 'Excellent repair.');
    assert.equal(feedback.technicianId, 3);
    assert.deepEqual((await detail(created.id)).history, closed.history);
    assertStatusCounts((await dashboard('requester1')).countsByStatus, { CLOSED: 1 });
    assertStatusCounts((await dashboard('requester2')).countsByStatus, {});
    assertStatusCounts((await dashboard('technician1')).countsByStatus, { CLOSED: 1 });
    const dispatch = await dashboard('dispatcher');
    assertStatusCounts(dispatch.countsByStatus, { CLOSED: 1 });
    assert.equal(dispatch.countsByCategory.find((category: JsonObject) => category.categoryId === 1).count, 1);
    const technician = dispatch.technicians.find((user: JsonObject) => user.technicianId === 3);
    assert.equal(technician.feedbackCount, 1);
    assert.equal(technician.averageRating, 5);
    assert.equal(technician.workload, 0);
  });

  it('04 DTOs reject short text, nulls, prohibited fields, malformed IDs, enums, and pagination', async () => {
    for (const invalid of [
      { title: 'abcd' }, { title: ' '.repeat(10) }, { title: 'x'.repeat(101) }, { title: null },
      { description: 'Too short' }, { description: 'x'.repeat(1001) }, { description: null },
      { building: 'x' }, { building: 'x'.repeat(81) }, { room: '' }, { room: 'x'.repeat(31) },
      { categoryId: 0 }, { categoryId: -1 }, { categoryId: 1.5 }, { categoryId: '1abc' },
      { categoryId: null }, { categoryId: true }, { categoryId: [] },
      { priority: 'URGENT' }, { priority: 'low' }, { priority: null },
      { status: 'CLOSED' }, { requesterId: 2 }, { assignedTechnicianId: 3 },
      { createdAt: new Date().toISOString() }, { history: [] }, { unknown: 'value' },
    ]) await expectHttp(400, 'POST', '/api/requests', 'requester1', requestPayload(invalid));
    const request = await createRequest();
    for (const invalid of [
      {}, { title: null }, { description: 'short' }, { building: null }, { room: ' ' },
      { priority: null }, { categoryId: null }, { categoryId: 1.2 }, { requesterId: 2 },
      { status: 'CANCELLED' }, { assignment: null }, { updatedAt: 'now' }, { history: [] },
    ]) await unchanged(request.id, () => expectHttp(400, 'PATCH', `/api/requests/${request.id}`, 'requester1', invalid));
    for (const id of ['abc', '1.5', '1abc', 'NaN', 'Infinity', '0', '-1']) {
      await expectHttp(400, 'GET', `/api/requests/${id}`, 'dispatcher');
      await expectHttp(400, 'PATCH', `/api/categories/${id}`, 'dispatcher', { active: true });
    }
    for (const query of [
      'page=0', 'page=-1', 'page=1.5', 'page=abc', 'page=', 'page=1abc', 'page=Infinity',
      'limit=0', 'limit=51', 'limit=2.5', 'limit=NaN', 'limit=',
      'categoryId=0', 'categoryId=-1', 'categoryId=1.5', 'categoryId=1abc', 'categoryId=',
      'status=DONE', 'priority=URGENT', 'search=%20%20', 'unknown=1',
    ]) await expectHttp(400, 'GET', `/api/requests?${query}`, 'dispatcher');
    for (const invalid of [
      { name: 'ab' }, { name: null }, { description: 'short' }, { description: null },
      { active: 'false' }, { active: null }, { active: 0 }, { unknown: true },
    ]) await expectHttp(400, 'POST', '/api/categories', 'dispatcher', { name: 'Cleaning', description: 'Campus cleaning and sanitation services.', ...invalid });
    for (const invalid of [{}, { active: 'false' }, { active: null }, { name: ' ' }, { id: 50 }]) {
      await expectHttp(400, 'PATCH', '/api/categories/1', 'dispatcher', invalid);
    }
    for (const technicianId of [0, -1, 1.5, '3abc', null, true, []]) {
      await unchanged(request.id, () => action(request.id, 'assign', 'dispatcher', { technicianId }, 400));
    }
    await action(request.id, 'assign', 'dispatcher', { technicianId: 3, status: 'ASSIGNED' }, 400);
    await action(request.id, 'cancel', 'requester1', { status: 'CANCELLED' }, 400);
  });

  it('05 requester and technician capacities reject excess work and unsupported assignments', async () => {
    const owned: ServiceRequest[] = [];
    for (let index = 0; index < 5; index++) owned.push(await createRequest());
    await expectHttp(409, 'POST', '/api/requests', 'requester1', requestPayload());
    assert.equal((await expectHttp(200, 'GET', '/api/requests', 'requester1')).data.pagination.total, 5);
    await expectHttp(200, 'POST', `/api/requests/${owned[4].id}/cancel`, 'requester1');
    assert.equal((await createRequest()).status, 'OPEN');
    await unchanged(owned[0].id, () => action(owned[0].id, 'assign', 'dispatcher', { technicianId: 4 }, 400));
    await unchanged(owned[0].id, () => action(owned[0].id, 'assign', 'dispatcher', { technicianId: 1 }, 400));
    await unchanged(owned[0].id, () => action(owned[0].id, 'assign', 'dispatcher', { technicianId: 999999 }, 404));
    for (const request of owned.slice(0, 3)) await action(request.id, 'assign', 'dispatcher', { technicianId: 3 });
    await action(owned[0].id, 'start', 'technician1');
    await unchanged(owned[3].id, () => action(owned[3].id, 'assign', 'dispatcher', { technicianId: 3 }, 409));
    assert.equal((await dashboard('technician1')).workload, 3);
    await action(owned[0].id, 'resolve', 'technician1', { resolutionNote });
    await action(owned[3].id, 'assign', 'dispatcher', { technicianId: 3 });
    assert.equal((await dashboard('technician1')).workload, 3);
  });

  it('06 invalid transitions, unassigned actors, and post-assignment edits leave records unchanged', async () => {
    const request = await createRequest();
    await unchanged(request.id, () => action(request.id, 'close', 'requester1', {}, 409));
    await action(request.id, 'assign', 'dispatcher', { technicianId: 3 });
    await unchanged(request.id, () => action(request.id, 'resolve', 'technician1', { resolutionNote }, 409));
    await unchanged(request.id, () => action(request.id, 'start', 'technician3', {}, 403));
    await unchanged(request.id, () => action(request.id, 'resolve', 'technician3', { resolutionNote }, 403));
    await unchanged(request.id, () => expectHttp(409, 'PATCH', `/api/requests/${request.id}`, 'requester1', { title: 'Cannot edit assigned work' }));
    await unchanged(request.id, () => action(request.id, 'cancel', 'requester1', {}, 409));
    await unchanged(request.id, () => action(request.id, 'assign', 'dispatcher', { technicianId: 5 }, 409));
    await action(request.id, 'start', 'technician1');
    await unchanged(request.id, () => action(request.id, 'start', 'technician1', {}, 409));
    for (const note of ['', 'Too short', 'x'.repeat(1001), null]) {
      await unchanged(request.id, () => action(request.id, 'resolve', 'technician1', { resolutionNote: note }, 400));
    }
    await action(request.id, 'resolve', 'technician1', { resolutionNote });
    await unchanged(request.id, () => action(request.id, 'resolve', 'technician1', { resolutionNote }, 409));
    await action(request.id, 'close', 'requester1');
    await unchanged(request.id, () => action(request.id, 'close', 'requester1', {}, 409));
    await unchanged(request.id, () => action(request.id, 'reopen', 'requester1', { reason: reopeningReason }, 409));
    await unchanged(request.id, () => action(request.id, 'assign', 'dispatcher', { technicianId: 5 }, 409));
    const cancelled = await createRequest();
    await action(cancelled.id, 'cancel', 'requester1');
    await unchanged(cancelled.id, () => action(cancelled.id, 'cancel', 'requester1', {}, 409));
    await unchanged(cancelled.id, () => action(cancelled.id, 'assign', 'dispatcher', { technicianId: 3 }, 409));
    await unchanged(cancelled.id, () => expectHttp(409, 'PATCH', `/api/requests/${cancelled.id}`, 'requester1', { title: 'Cannot edit cancelled work' }));
  });

  it('07 reopening retains history, clears assignment, and enforces the owner active limit', async () => {
    const request = await createRequest();
    const resolved = await resolveRequest(request);
    for (const reason of ['', 'short', 'x'.repeat(501), null]) {
      await unchanged(request.id, () => action(request.id, 'reopen', 'requester1', { reason }, 400));
    }
    const additional: ServiceRequest[] = [];
    for (let index = 0; index < 4; index++) additional.push(await createRequest());
    // The assignment explicitly counts RESOLVED as active and rejects reopen
    // when five active requests already exist, including this target.
    await unchanged(request.id, () => action(request.id, 'reopen', 'requester1', { reason: reopeningReason }, 409));
    await action(additional[0].id, 'cancel', 'requester1');
    const reopened = (await action(request.id, 'reopen', 'requester1', { reason: `  ${reopeningReason}  ` })).data;
    assert.equal(reopened.status, 'OPEN');
    assert.equal(reopened.assignment, null);
    assert.equal(reopened.completedByTechnicianId, null);
    assert.deepEqual(reopened.history.slice(0, -1), resolved.history);
    assert.deepEqual({ ...reopened.history.at(-1), id: undefined, timestamp: undefined }, {
      id: undefined, timestamp: undefined, oldStatus: 'RESOLVED', newStatus: 'OPEN', actorId: 1, note: reopeningReason,
    });
    await expectHttp(403, 'GET', `/api/requests/${request.id}`, 'technician1');
    await unchanged(request.id, () => action(request.id, 'start', 'technician1', {}, 403));
    await action(request.id, 'assign', 'dispatcher', { technicianId: 5 });
    await expectHttp(200, 'GET', `/api/requests/${request.id}`, 'technician3');
  });

  it('08 feedback rejects early and duplicate submissions and credits the final successful technician', async () => {
    const request = await createRequest();
    await unchanged(request.id, () => action(request.id, 'feedback', 'requester1', { rating: 5 }, 409));
    await resolveRequest(request, 'technician1', 3);
    await action(request.id, 'feedback', 'requester1', { rating: 5 }, 409);
    await action(request.id, 'reopen', 'requester1', { reason: reopeningReason });
    await resolveRequest(request, 'technician3', 5);
    await action(request.id, 'close', 'requester1');
    for (const rating of [0, 6, 1.5, null, true, '5abc']) {
      await unchanged(request.id, () => action(request.id, 'feedback', 'requester1', { rating }, 400));
    }
    for (const invalid of [{ comment: 'x'.repeat(501) }, { comment: null }, { technicianId: 3 }, { rating: 5, unknown: true }]) {
      await unchanged(request.id, () => action(request.id, 'feedback', 'requester1', { rating: 5, ...invalid }, 400));
    }
    await action(request.id, 'feedback', 'requester2', { rating: 5 }, 403);
    const feedback = (await action(request.id, 'feedback', 'requester1', { rating: 5 }, 201)).data;
    assert.equal(feedback.technicianId, 5);
    await unchanged(request.id, () => action(request.id, 'feedback', 'requester1', { rating: 1 }, 409));
    for (const rating of [4, 1]) {
      const closed = await closedRequest('technician3', 5);
      await action(closed.id, 'feedback', 'requester1', { rating }, 201);
    }
    const report = await dashboard('dispatcher');
    const initialTechnician = report.technicians.find((user: JsonObject) => user.technicianId === 3);
    const finalTechnician = report.technicians.find((user: JsonObject) => user.technicianId === 5);
    assert.equal(initialTechnician.feedbackCount, 0);
    assert.equal(initialTechnician.averageRating, null);
    assert.equal(finalTechnician.feedbackCount, 3);
    assert.equal(finalTechnician.averageRating, 3.33);
  });

  it('09 discovery combines filters, scoped totals, stable pagination, category deactivation, and seed reset', async () => {
    const first = await createRequest('requester1', { title: 'Projector signal alpha', categoryId: 1, priority: 'HIGH' });
    const second = await createRequest('requester1', { title: 'PROJECTOR signal beta', categoryId: 1, priority: 'HIGH' });
    await createRequest('requester1', { title: 'Projector network gamma', categoryId: 3, priority: 'HIGH' });
    await createRequest('requester1', { title: 'Projector signal delta', categoryId: 1, priority: 'LOW' });
    const other = await createRequest('requester2', { title: 'Projector signal epsilon', categoryId: 1, priority: 'HIGH' });
    // Force equal creation timestamps only to make the required ID tie-breaker observable.
    await store.transaction(state => { for (const request of state.requests) request.createdAt = '2026-01-01T00:00:00.000Z'; });
    const filter = '/api/requests?search=pRoJeCtOr&categoryId=1&priority=HIGH&status=OPEN&limit=1';
    const page1 = (await expectHttp(200, 'GET', `${filter}&page=1`, 'requester1')).data;
    const page2 = (await expectHttp(200, 'GET', `${filter}&page=2`, 'requester1')).data;
    assert.deepEqual(page1.pagination, { page: 1, limit: 1, total: 2, totalPages: 2 });
    assert.equal(page1.items[0].id, second.id);
    assert.equal(page2.items[0].id, first.id);
    const beyond = (await expectHttp(200, 'GET', `${filter}&page=3`, 'requester1')).data;
    assert.equal(beyond.items.length, 0);
    assert.equal(beyond.pagination.total, 2);
    const dispatcherList = (await expectHttp(200, 'GET', '/api/requests', 'dispatcher')).data;
    assert.deepEqual(dispatcherList.pagination, { page: 1, limit: 10, total: 5, totalPages: 1 });
    assert.equal(dispatcherList.items[0].id, other.id);
    assert.equal((await expectHttp(200, 'GET', filter, 'dispatcher')).data.pagination.total, 3);
    assert.equal((await expectHttp(200, 'GET', filter, 'requester2')).data.pagination.total, 1);
    assert.equal((await expectHttp(200, 'GET', '/api/requests', 'technician1')).data.pagination.total, 0);
    await action(first.id, 'assign', 'dispatcher', { technicianId: 3 });
    await action(second.id, 'assign', 'dispatcher', { technicianId: 5 });
    const assigned = (await expectHttp(200, 'GET', '/api/requests?search=PROJECTOR&categoryId=1&priority=HIGH&status=ASSIGNED&limit=1', 'technician1')).data;
    assert.equal(assigned.pagination.total, 1);
    assert.equal(assigned.items[0].id, first.id);
    const category = (await expectHttp(201, 'POST', '/api/categories', 'dispatcher', {
      name: '  Cleaning  ', description: '  Campus cleaning and sanitation services.  ',
    })).data;
    assert.equal(category.name, 'Cleaning');
    assert.equal(category.active, true);
    await expectHttp(409, 'POST', '/api/categories', 'dispatcher', { name: 'cleaning', description: 'Duplicate campus cleaning services.' });
    await expectHttp(409, 'PATCH', `/api/categories/${category.id}`, 'dispatcher', { name: 'Electrical' });
    await expectHttp(200, 'PATCH', '/api/categories/1', 'dispatcher', { active: false });
    const categories = (await expectHttp(200, 'GET', '/api/categories', 'requester1')).data;
    assert.ok(categories.every((entry: JsonObject) => entry.active && entry.id !== 1));
    await expectHttp(400, 'POST', '/api/requests', 'requester2', requestPayload({ categoryId: 1 }));
    assert.equal((await detail(first.id)).categoryId, 1, 'Deactivation preserves historical requests');
    assert.equal((await dashboard('dispatcher')).countsByCategory.find((entry: JsonObject) => entry.categoryId === 1).count, 4);
    await seedDemo(app, { reset: true });
    const reset = await store.read(state => structuredClone(state));
    assert.equal(reset.users.length, 6);
    assert.equal(reset.categories.length, 4);
    assert.ok(reset.requests.length > 0, 'Seed includes representative requests');
    assert.ok(reset.categories.every(entry => entry.active));
    assert.deepEqual(reset.users.map(user => user.id), [1, 2, 3, 4, 5, 6]);
    await seedDemo(app, { reset: true });
    const resetAgain = await store.read(state => structuredClone(state));
    assert.deepEqual(resetAgain.requests.map(request => [request.id, request.title, request.status]), reset.requests.map(request => [request.id, request.title, request.status]));
    assert.deepEqual(resetAgain.counters, reset.counters, 'Reseeding deterministically resets entity counters');
    await expectHttp(401, 'GET', '/api/categories', 'requester1');
    await loginAccounts();
    const newRequest = await createRequest('requester2');
    assert.ok(!reset.requests.some(request => request.id === newRequest.id), 'New IDs do not collide with seeded IDs');
  });

  it('10 request IDs, single success envelopes, and lifecycle logs cover success, 401, and 400', async (t: TestContext) => {
    const success = await expectHttp(201, 'POST', '/api/requests', 'requester1', requestPayload());
    const unauthenticated = await expectHttp(401, 'POST', '/api/requests', undefined, requestPayload());
    const invalid = await expectHttp(400, 'POST', '/api/requests', 'requester1', requestPayload({ description: 'short' }));
    const malformed = await fetch(`${baseUrl}/api/requests`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokens.requester1}` },
      body: '{"password": SensitiveReviewPass123}',
    });
    assert.equal(malformed.status, 400);
    const malformedRequestId = malformed.headers.get('x-request-id');
    assert.ok(malformedRequestId);
    assert.ok(!requestIds.has(malformedRequestId));
    requestIds.add(malformedRequestId);
    const malformedError = await malformed.json() as JsonObject;
    assert.equal(malformedError.statusCode, 400);
    assert.equal(Object.hasOwn(malformedError, 'success'), false);
    assert.equal(Object.hasOwn(malformedError, 'stack'), false);
    assert.equal(JSON.stringify(malformedError).includes('Sensitive'), false, 'Parser errors must not echo password text');
    // Response finish callbacks may run in the next event-loop turn.
    await new Promise<void>(resolve => setImmediate(resolve));
    const expectedStages = [
      [success, ['middleware', 'auth-guard', 'roles-guard', 'interceptor:enter', 'pipe:enter', 'pipe:return', 'controller', 'service', 'interceptor:return']],
      [unauthenticated, ['middleware', 'auth-guard']],
      [invalid, ['middleware', 'auth-guard', 'roles-guard', 'interceptor:enter', 'pipe:enter', 'pipe:error', 'interceptor:error']],
    ] as const;
    for (const [response, expected] of expectedStages) {
      const matching = logs.filter(entry => entry.requestId === response.requestId);
      const stages = matching.filter(entry => entry.event === 'lifecycle').map(entry => entry.stage);
      assert.deepEqual(stages, expected, `Lifecycle stages for HTTP ${response.status}`);
      const finishes = matching.filter(entry => entry.event === 'http');
      assert.equal(finishes.length, 1, 'Exactly one final response log, including failures');
      assert.equal(finishes[0].method, 'POST');
      assert.equal(finishes[0].path, '/api/requests');
      assert.equal(finishes[0].statusCode, response.status);
      assert.ok(typeof finishes[0].durationMs === 'number' && finishes[0].durationMs >= 0);
      t.diagnostic(`HTTP ${response.status}: ${JSON.stringify({ requestId: response.requestId, stages, finish: finishes[0] })}`);
    }
    const malformedLogs = logs.filter(entry => entry.requestId === malformedRequestId);
    assert.deepEqual(malformedLogs.filter(entry => entry.event === 'lifecycle').map(entry => entry.stage), ['middleware']);
    assert.equal(malformedLogs.filter(entry => entry.event === 'http' && entry.statusCode === 400).length, 1);
    const serializedLogs = JSON.stringify(logs);
    assert.equal(serializedLogs.includes(process.env.DEMO_PASSWORD!), false);
    assert.equal(serializedLogs.includes('Bearer '), false);
    for (const token of Object.values(tokens)) assert.equal(serializedLogs.includes(token), false);
    assert.ok(store, 'The live application resolves its storage through FIXFLOW_STORE');
  });

  it('11 competing HTTP creations and assignments preserve capacities and add no failed history', async () => {
    for (let index = 0; index < 4; index++) await createRequest();
    const creationResults = await Promise.all(Array.from({ length: 6 }, () => http('POST', '/api/requests', 'requester1', requestPayload())));
    assert.deepEqual(creationResults.map(result => result.status).sort(), [201, 409, 409, 409, 409, 409]);
    const requests = (await expectHttp(200, 'GET', '/api/requests', 'requester1')).data.items as ServiceRequest[];
    assert.equal(requests.length, 5);
    assert.equal(new Set(requests.map(request => request.id)).size, 5);
    assert.ok(requests.every(request => request.history.length === 1));
    for (const request of requests.slice(0, 2)) await action(request.id, 'assign', 'dispatcher', { technicianId: 3 });
    const firstContender = requests[2];
    const secondContender = requests[3];
    const beforeFirst = await detail(firstContender.id);
    const beforeSecond = await detail(secondContender.id);
    const competing = await Promise.all([firstContender, secondContender].map(request => http('POST', `/api/requests/${request.id}/assign`, 'dispatcher', { technicianId: 3 })));
    assert.deepEqual(competing.map(result => result.status).sort(), [200, 409]);
    assert.equal((await dashboard('technician1')).workload, 3);
    for (const [index, request] of [firstContender, secondContender].entries()) {
      const after = await detail(request.id);
      const before = index === 0 ? beforeFirst : beforeSecond;
      if (competing[index].status === 409) assert.deepEqual(after, before);
      else assert.equal(after.history.length, before.history.length + 1);
    }
    const sameRequest = requests[4];
    const sameResults = await Promise.all([5, 5].map(technicianId => http('POST', `/api/requests/${sameRequest.id}/assign`, 'dispatcher', { technicianId })));
    assert.deepEqual(sameResults.map(result => result.status).sort(), [200, 409]);
    const assigned = await detail(sameRequest.id);
    assert.equal(assigned.history.length, 2, 'Competing assignment writes only one event');
    assert.equal(assigned.assignment?.technicianId, 5);
    const starts = await Promise.all([1, 2].map(() => http('POST', `/api/requests/${sameRequest.id}/start`, 'technician3', {})));
    assert.deepEqual(starts.map(result => result.status).sort(), [200, 409]);
    assert.equal((await detail(sameRequest.id)).history.length, 3);
  });
});
