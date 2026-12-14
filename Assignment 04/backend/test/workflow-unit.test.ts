import 'reflect-metadata';
import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import { RequestsService } from '../src/requests/requests.service';
import { ReportsService } from '../src/reports/reports.service';
import { CategoriesService } from '../src/categories/categories.service';
import { Actor, Priority, RequestStatus, Role, StoreState } from '../src/storage/models';
import { emptyState, FIXFLOW_STORE, FixFlowStore } from '../src/storage/store';

// A separate test implementation proves services depend only on the injected contract.
class SnapshotFake implements FixFlowStore {
  constructor(public state: StoreState) {}
  async read<T>(reader: (state: StoreState) => T): Promise<T> { return reader(structuredClone(this.state)); }
  async transaction<T>(operation: (draft: StoreState) => T): Promise<T> {
    const draft = structuredClone(this.state);
    const result = operation(draft);
    this.state = structuredClone(draft);
    return structuredClone(result);
  }
}

const requester: Actor = { id: 1, fullName: 'First Requester', email: 'first@example.test', role: Role.REQUESTER, supportedCategoryIds: [] };
const otherRequester: Actor = { ...requester, id: 2, email: 'second@example.test' };
const technician: Actor = { id: 3, fullName: 'First Technician', email: 'tech@example.test', role: Role.TECHNICIAN, supportedCategoryIds: [1] };
const secondTechnician: Actor = { ...technician, id: 4, email: 'tech2@example.test' };
const dispatcher: Actor = { id: 5, fullName: 'Dispatcher User', email: 'dispatch@example.test', role: Role.DISPATCHER, supportedCategoryIds: [] };
const payload = { title: 'Leaking water pipe', description: 'The pipe under the sink leaks continuously.', categoryId: 1, building: 'Main Block', room: '102', priority: Priority.HIGH };

async function fixture() {
  const state = emptyState();
  state.categories = [{ id: 1, name: 'Plumbing', description: 'Water and drainage problems', active: true }];
  state.counters.category = 1;
  state.users = [requester, otherRequester, technician, secondTechnician, dispatcher].map(user => ({ ...user, authId: randomUUID(), passwordHash: 'test-only-unusable-hash' }));
  state.counters.user = 5;
  const store = new SnapshotFake(state);
  const module = await Test.createTestingModule({
    providers: [RequestsService, ReportsService, CategoriesService, { provide: FIXFLOW_STORE, useValue: store }],
  }).compile();
  return { module, store, requests: module.get(RequestsService), reports: module.get(ReportsService), categories: module.get(CategoriesService) };
}

function hasStatus(code: number) {
  return (error: unknown) => typeof error === 'object' && error !== null && 'getStatus' in error && (error as { getStatus(): number }).getStatus() === code;
}

test('reopening clears assignment and feedback credits the final completing technician', async () => {
  const { module, requests, reports } = await fixture();
  try {
    const request = await requests.create(requester, payload);
    await requests.assign(dispatcher, request.id, { technicianId: technician.id });
    await requests.start(technician, request.id);
    await requests.resolve(technician, request.id, { resolutionNote: 'Replaced the broken pipe and checked the seal.' });
    const reopened = await requests.reopen(requester, request.id, { reason: 'Water still leaks from the repaired joint.' });
    assert.equal(reopened.assignment, null);
    assert.equal(reopened.completedByTechnicianId, null);
    assert.equal(reopened.history.length, 5);
    await requests.assign(dispatcher, request.id, { technicianId: secondTechnician.id });
    await requests.start(secondTechnician, request.id);
    await requests.resolve(secondTechnician, request.id, { resolutionNote: 'Replaced the joint and verified there are no leaks.' });
    await requests.close(requester, request.id);
    const feedback = await requests.feedback(requester, request.id, { rating: 5 });
    assert.equal(feedback.technicianId, secondTechnician.id);
    const dashboard = await reports.dashboard(dispatcher);
    assert.equal(dashboard.countsByStatus.CLOSED, 1);
    assert.deepEqual(dashboard.technicians?.map(item => [item.technicianId, item.feedbackCount, item.averageRating]), [[3, 0, null], [4, 1, 5]]);
  } finally { await module.close(); }
});

test('authorization precedes state checks and rejected changes preserve the complete stored request', async () => {
  const { module, requests, store } = await fixture();
  try {
    const request = await requests.create(requester, payload);
    await requests.assign(dispatcher, request.id, { technicianId: technician.id });
    const before = structuredClone(store.state);
    await assert.rejects(() => requests.cancel(otherRequester, request.id), hasStatus(403));
    await assert.rejects(() => requests.resolve(secondTechnician, request.id, { resolutionNote: 'This user cannot resolve this assigned request.' }), hasStatus(403));
    await assert.rejects(() => requests.resolve(technician, request.id, { resolutionNote: 'This job has not been started by the technician.' }), hasStatus(409));
    await assert.rejects(() => requests.update(requester, request.id, { title: 'Changed request title' }), hasStatus(409));
    assert.deepEqual(store.state, before);
  } finally { await module.close(); }
});

test('active request limits include resolved work and reopening obeys the explicit five-active rule', async () => {
  const { module, requests, store } = await fixture();
  try {
    const request = await requests.create(requester, payload);
    await requests.assign(dispatcher, request.id, { technicianId: technician.id });
    await requests.start(technician, request.id);
    await requests.resolve(technician, request.id, { resolutionNote: 'Completed the repair and pressure tested the pipe.' });
    const open = [];
    for (let index = 0; index < 4; index++) open.push(await requests.create(requester, payload));
    const before = structuredClone(store.state);
    await assert.rejects(() => requests.create(requester, payload), hasStatus(409));
    await assert.rejects(() => requests.reopen(requester, request.id, { reason: 'There is still a noticeable leak.' }), hasStatus(409));
    assert.deepEqual(store.state, before);
    await requests.cancel(requester, open[0].id);
    assert.equal((await requests.reopen(requester, request.id, { reason: 'There is still a noticeable leak.' })).status, RequestStatus.OPEN);
  } finally { await module.close(); }
});

test('scoped filters run before totals and inactive categories preserve existing requests', async () => {
  const { module, requests, categories } = await fixture();
  try {
    const first = await requests.create(requester, payload);
    const second = await requests.create(requester, { ...payload, title: 'Leaking second pipe' });
    await requests.create(otherRequester, payload);
    const result = await requests.list(requester, { search: 'LEAKING', categoryId: 1, priority: Priority.HIGH, status: RequestStatus.OPEN, page: 1, limit: 1 });
    assert.equal(result.pagination.total, 2);
    assert.equal(result.pagination.totalPages, 2);
    assert.equal(result.items[0].id, second.id);
    await categories.update(dispatcher, 1, { active: false });
    assert.equal((await categories.list()).length, 0);
    assert.equal((await requests.details(requester, first.id)).id, first.id);
    await assert.rejects(() => requests.create(requester, payload), hasStatus(400));
  } finally { await module.close(); }
});
