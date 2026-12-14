import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AppValidationPipe } from '../src/common/validation';
import { RegisterDto } from '../src/auth/auth.dto';

test('raw reserved JSON properties cannot evade the registration whitelist during transformation', async () => {
  const pipe = new AppValidationPipe();
  const valid = {fullName:'Example Member',email:'member@example.test',password:'ExamplePass123'};
  for (const key of ['constructor','__proto__','prototype']) {
    const body = JSON.parse(JSON.stringify(valid).replace(/}$/, `,"${key}":{"role":"DISPATCHER"}}`));
    await assert.rejects(pipe.transform(body,{type:'body',metatype:RegisterDto}),
      (error: any) => error.getStatus() === 400, `${key} must be rejected before transformation`);
  }
});
