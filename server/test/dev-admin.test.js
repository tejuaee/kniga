import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useServer } from './harness.js';

const srv = useServer({ devGuest: true });

test('dev only: the guest login can also open an admin account', async () => {
  const guest = srv.client();
  assert.equal((await guest('/auth/dev-guest', 'POST')).body.user.role, 'reader');
  assert.equal((await guest('/admin/overview')).status, 403);
  const boss = srv.client();
  assert.equal((await boss('/auth/dev-guest', 'POST', { admin: true })).body.user.role, 'admin');
  assert.equal((await boss('/admin/overview')).status, 200);
});
