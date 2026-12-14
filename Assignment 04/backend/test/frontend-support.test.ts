import 'reflect-metadata';
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { INestApplication } from '@nestjs/common';
import { createApp } from '../src/bootstrap';
import { seedDemo } from '../src/storage/seed-data';

process.env.JWT_SECRET = 'frontend-support-test-signing-key-at-least-32-characters';
process.env.DEMO_PASSWORD = 'TestOnly123!';
process.env.JWT_ISSUER = 'fixflow-frontend-support';

describe('Endpoints used by the React screens', { concurrency: false }, () => {
  let app: INestApplication;
  let baseUrl: string;
  const tokens: Record<string, string> = {};

  async function get(path: string, account: string) {
    const response = await fetch(`${baseUrl}/api${path}`, { headers: { authorization: `Bearer ${tokens[account]}` } });
    return { status: response.status, data: (await response.json() as any).data };
  }

  before(async () => {
    // Read-only checks: always run in memory so no database is touched.
    const previous = process.env.FIXFLOW_STORAGE;
    process.env.FIXFLOW_STORAGE = 'memory';
    app = await createApp({ logger: false });
    await seedDemo(app);
    process.env.FIXFLOW_STORAGE = previous;
    await app.listen(0, '127.0.0.1');
    baseUrl = await app.getUrl();
    for (const name of ['requester1', 'requester2', 'technician1', 'dispatcher']) {
      const response = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ email: `${name}@fixflow.test`, password: process.env.DEMO_PASSWORD }),
      });
      tokens[name] = (await response.json() as any).data.accessToken;
    }
  });

  after(async () => { await app?.close(); });

  it('returns the signed-in user without secrets', async () => {
    const { status, data } = await get('/users/me', 'requester1');
    assert.equal(status, 200);
    assert.equal(data.email, 'requester1@fixflow.test');
    assert.equal(data.passwordHash, undefined);
    assert.equal(data.authId, undefined);
  });

  it('limits the technician list and full catalogue to dispatchers', async () => {
    const technicians = await get('/users/technicians', 'dispatcher');
    assert.equal(technicians.data.length, 3);
    assert.ok(technicians.data.every((item: any) => item.passwordHash === undefined && Number.isInteger(item.workload)));
    assert.equal((await get('/categories/all', 'dispatcher')).data.length, 4);
    for (const path of ['/users/technicians', '/categories/all']) {
      assert.equal((await get(path, 'requester1')).status, 403);
      assert.equal((await get(path, 'technician1')).status, 403);
    }
  });

  it('names the people on a request only for those allowed to see it', async () => {
    const own = await get('/requests/1/context', 'requester1');
    assert.equal(own.status, 200);
    assert.equal(own.data.categoryName, 'Electrical');
    assert.ok(own.data.people.every((person: any) => person.email === undefined && person.fullName));
    assert.equal((await get('/requests/1/context', 'requester2')).status, 403);
    assert.equal((await get('/requests/999/context', 'dispatcher')).status, 404);
  });
});
