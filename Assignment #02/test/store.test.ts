import 'reflect-metadata';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Test } from '@nestjs/testing';
import { StorageModule } from '../src/storage/storage.module';
import { FIXFLOW_STORE, FixFlowStore, emptyState } from '../src/storage/store';
import { StoreState } from '../src/storage/models';
import { UsersModule } from '../src/users/users.module';
import { UsersService } from '../src/users/users.service';

test('atomic storage rolls back failed changes and isolates escaped read/write references', async () => {
  const module = await Test.createTestingModule({ imports: [StorageModule] }).compile();
  const store = module.get<FixFlowStore>(FIXFLOW_STORE);
  store.transaction(s => { s.categories.push({id:1,name:'Electrical',description:'Electrical repairs',active:true}); });
  assert.throws(() => store.transaction(s => { s.categories[0].active=false; throw new Error('rejected'); }));
  assert.equal(store.read(s => s.categories[0].active), true);
  const escaped = store.read(s => s.categories);
  escaped[0].name = 'Mutated';
  const result = store.transaction(s => s.categories[0]);
  result.active=false;
  assert.equal(store.read(s => s.categories[0].name), 'Electrical');
  assert.equal(store.read(s => s.categories[0].active), true);
  assert.throws(() => store.transaction((async () => {}) as never), /synchronous/);
  await module.close();
});

// Deliberately separate implementation: token replacement exercises a real business service.
class SmallFakeStore implements FixFlowStore {
  private state: StoreState = emptyState();
  read<T>(reader: (state: StoreState) => T): T { return reader(structuredClone(this.state)); }
  transaction<T>(operation: (state: StoreState) => T): T {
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
  assert.equal(users.findById(account.id)?.fullName,'Fake Store User');
  await assert.rejects(users.register({fullName:'Duplicate User',email:' fake@example.test ',password:'ExamplePass123'}), /already/);
  console.log('STORAGE REPLACEMENT: unchanged UsersService registered/read a user and rejected a duplicate using SmallFakeStore.');
  await module.close();
});
