import assert from 'node:assert/strict';
import { test } from 'node:test';
import { allowedActions, passwordError, requestErrors } from '../src/rules.js';
import { query } from '../src/api/client.js';

const requester = { id: 1, role: 'REQUESTER' };
const technician = { id: 3, role: 'TECHNICIAN' };
const dispatcher = { id: 6, role: 'DISPATCHER' };
const request = (status, extra = {}) => ({ status, requesterId: 1, assignment: { technicianId: 3 }, feedback: null, ...extra });

test('each role is offered only the workflow actions the API allows', () => {
  assert.deepEqual(allowedActions(requester, request('OPEN')), ['edit', 'cancel']);
  assert.deepEqual(allowedActions(requester, request('RESOLVED')), ['close', 'reopen']);
  assert.deepEqual(allowedActions(requester, request('CLOSED')), ['feedback']);
  assert.deepEqual(allowedActions(requester, request('CLOSED', { feedback: { rating: 5 } })), []);
  assert.deepEqual(allowedActions(requester, request('OPEN', { requesterId: 2 })), []);
  assert.deepEqual(allowedActions(dispatcher, request('OPEN')), ['assign']);
  assert.deepEqual(allowedActions(dispatcher, request('ASSIGNED')), []);
  assert.deepEqual(allowedActions(technician, request('ASSIGNED')), ['start']);
  assert.deepEqual(allowedActions(technician, request('IN_PROGRESS')), ['resolve']);
  assert.deepEqual(allowedActions(technician, request('ASSIGNED', { assignment: { technicianId: 4 } })), []);
});

test('form rules match the API limits', () => {
  assert.equal(passwordError('abcd1234'), '');
  assert.notEqual(passwordError('abcdefgh'), '');
  const valid = { title: 'Fan is broken', description: 'The ceiling fan does not rotate at all.', building: 'Main', room: '1', categoryId: '1' };
  assert.deepEqual(requestErrors(valid), {});
  assert.deepEqual(Object.keys(requestErrors({ ...valid, title: '    a    ', categoryId: '' })), ['title', 'categoryId']);
});

test('query strings skip empty filters', () => {
  assert.equal(query({ search: '', status: 'OPEN', page: 2 }), '?status=OPEN&page=2');
  assert.equal(query({ search: '' }), '');
});
