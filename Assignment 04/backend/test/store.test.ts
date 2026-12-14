import 'reflect-metadata';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Test } from '@nestjs/testing';
import { StorageModule } from '../src/storage/storage.module';
import { FIXFLOW_STORE, FixFlowStore, emptyState } from '../src/storage/store';
import { StoreState } from '../src/storage/models';
import { UsersModule } from '../src/users/users.module';
import { UsersService } from '../src/users/users.service';

process.env.FIXFLOW_STORAGE = 'memory';

test('atomic storage rolls back failed changes and isolates escaped read/write references', async () => {
  const module = await Test.createTestingModule({ imports: [StorageModule] }).compile();
  const store = module.get<FixFlowStore>(FIXFLOW_STORE);
  await store.transaction(s => { s.categories.push({id:1,name:'Electrical',description:'Electrical repairs',active:true}); });
  await assert.rejects(store.transaction(s => { s.categories[0].active=false; throw new Error('rejected'); }), /rejected/);
  assert.equal(await store.read(s => s.categories[0].active), true);
  const escaped = await store.read(s => s.categories);
  escaped[0].name = 'Mutated';
  const result = await store.transaction(s => s.categories[0]);
  result.active=false;
  assert.equal(await store.read(s => s.categories[0].name), 'Electrical');
  assert.equal(await store.read(s => s.categories[0].active), true);
  await assert.rejects(store.transaction((async () => {}) as never), /synchronous/);
  await module.close();
});

// Deliberately separate implementation: token replacement exercises a real business service.
class SmallFakeStore implements FixFlowStore {
  private state: StoreState = emptyState();
  async read<T>(reader: (state: StoreState) => T): Promise<T> { return reader(structuredClone(this.state)); }
  async transaction<T>(operation: (state: StoreState) => T): Promise<T> {
    const draft = structuredClone(this.state);
    const result = operation(draft);
    this.state = structuredClone(draft);
    return structuredClone(result);
  }
}

test('FIXFLOW_STORE replacement runs unchanged UsersService against a second implementation', async () => {
  const module = await Test.createTestingModule({ imports: [UsersModule] })
    .overrideProvider(FIXFLOW_STORE).useClass(SmallFakeStore).compile();
  const users = module.get(UsersService);
  const account = await users.register({fullName:'Fake Store User',email:'FAKE@example.test',password:'ExamplePass123'});
  assert.equal(account.email,'fake@example.test');
  assert.equal(account.role,'REQUESTER');
  assert.equal('passwordHash' in account,false);
  assert.equal((await users.findById(account.id))?.fullName,'Fake Store User');
  assert.equal('authId' in account,false);
  await assert.rejects(users.register({fullName:'Duplicate User',email:' fake@example.test ',password:'ExamplePass123'}), /already/);
  console.log('STORAGE REPLACEMENT: unchanged UsersService registered/read a user and rejected a duplicate using SmallFakeStore.');
  await module.close();
});
