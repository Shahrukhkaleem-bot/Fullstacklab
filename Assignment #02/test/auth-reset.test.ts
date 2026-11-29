import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { AuthModule } from '../src/auth/auth.module';
import { AuthService } from '../src/auth/auth.service';
import { UsersService } from '../src/users/users.service';

test('a token from a previous in-memory server cannot authenticate as a new account reusing its numeric ID', async () => {
  process.env.JWT_SECRET = 'reset-test-only-secret-at-least-thirty-two-characters';
  process.env.JWT_EXPIRES_IN_SECONDS = '3600';
  const first = await Test.createTestingModule({imports:[AuthModule]}).compile();
  const second = await Test.createTestingModule({imports:[AuthModule]}).compile();
  try {
    const original = await first.get(UsersService).register({fullName:'Original Member',email:'original@example.test',password:'OriginalPass123'});
    const oldLogin = await first.get(AuthService).login({email:original.email,password:'OriginalPass123'});
    const replacement = await second.get(UsersService).register({fullName:'Different Member',email:'different@example.test',password:'DifferentPass123'});
    assert.equal(original.id,replacement.id,'The reset reproduces numeric ID reuse');
    assert.equal((await first.get(JwtService).verifyAsync(oldLogin.accessToken)).sub,original.id);
    await assert.rejects(second.get(JwtService).verifyAsync(oldLogin.accessToken));
    const current = await second.get(AuthService).login({email:replacement.email,password:'DifferentPass123'});
    assert.equal((await second.get(JwtService).verifyAsync(current.accessToken)).sub,replacement.id);
  } finally {await first.close();await second.close();}
});
