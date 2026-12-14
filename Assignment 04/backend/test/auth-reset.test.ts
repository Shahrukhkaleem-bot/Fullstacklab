import 'reflect-metadata';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { AuthModule } from '../src/auth/auth.module';
import { AuthService } from '../src/auth/auth.service';
import { JwtAuthGuard } from '../src/auth/guards';
import { UsersService } from '../src/users/users.service';

process.env.FIXFLOW_STORAGE = 'memory';

function authenticatedContext(token: string) {
  const request: { headers: { authorization: string }; user?: Record<string, unknown> } = {
    headers: { authorization: `Bearer ${token}` },
  };
  const context = {
    getHandler: () => authenticatedContext,
    getClass: () => JwtAuthGuard,
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
  return { context, request };
}

test('a valid token cannot authenticate as a different account reusing its numeric ID', async () => {
  process.env.JWT_SECRET = 'reset-test-only-secret-at-least-thirty-two-characters';
  process.env.JWT_EXPIRES_IN_SECONDS = '3600';
  process.env.JWT_ISSUER = 'fixflow-test';
  const first = await Test.createTestingModule({ imports: [AuthModule] }).compile();
  const second = await Test.createTestingModule({ imports: [AuthModule] }).compile();
  try {
    const original = await first.get(UsersService).register({ fullName: 'Original Member', email: 'original@example.test', password: 'OriginalPass123' });
    const oldLogin = await first.get(AuthService).login({ email: original.email, password: 'OriginalPass123' });
    const replacement = await second.get(UsersService).register({ fullName: 'Different Member', email: 'different@example.test', password: 'DifferentPass123' });
    assert.equal(original.id, replacement.id, 'The reset reproduces numeric ID reuse');
    const originalUser = await first.get(UsersService).findById(original.id);
    const replacementUser = await second.get(UsersService).findById(replacement.id);
    assert.ok(originalUser?.authId && replacementUser?.authId);
    assert.notEqual(originalUser.authId, replacementUser.authId, 'Account identities never depend on reusable numeric IDs');

    // Issuer and signing key remain stable between instances. Authentication must
    // still match the signed account identity against the user in this store.
    const claims = await second.get(JwtService).verifyAsync(oldLogin.accessToken);
    assert.equal(claims.sub, original.id);
    assert.equal(claims.aid, originalUser.authId);
    const firstGuard = new JwtAuthGuard(new Reflector(), first.get(JwtService), first.get(UsersService));
    const secondGuard = new JwtAuthGuard(new Reflector(), second.get(JwtService), second.get(UsersService));
    assert.equal(await firstGuard.canActivate(authenticatedContext(oldLogin.accessToken).context), true);
    await assert.rejects(secondGuard.canActivate(authenticatedContext(oldLogin.accessToken).context),
      (error: any) => error.getStatus() === 401);

    const current = await second.get(AuthService).login({ email: replacement.email, password: 'DifferentPass123' });
    const currentContext = authenticatedContext(current.accessToken);
    assert.equal(await secondGuard.canActivate(currentContext.context), true);
    assert.equal(currentContext.request.user?.email, replacement.email);
    assert.equal(Object.hasOwn(currentContext.request.user!, 'authId'), false);
    assert.equal(Object.hasOwn(currentContext.request.user!, 'passwordHash'), false);
  } finally { await first.close(); await second.close(); }
});
