import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useServer } from './harness.js';

// The demo guest login is a shared account, so it must stay off unless explicitly enabled.
const srv = useServer();

test('dev guest login is not mounted unless devGuest is enabled', async () => {
  const r = await srv.client()('/auth/dev-guest', 'POST');
  assert.equal(r.status, 404);
});

test('CHRISTMAS_PAID: the free unlock is not mounted unless devGuest is enabled', async (t) => {
  process.env.CHRISTMAS_PAID = 'true';
  t.after(() => delete process.env.CHRISTMAS_PAID);
  const api = await srv.signup('jingle_d');
  assert.equal((await api('/account/christmas-mode/dev-unlock', 'POST', {})).status, 404);
  assert.equal((await api('/account/christmas-mode')).body.devUnlock, false);
  assert.equal((await api('/auth/me')).body.user.christmasUnlocked, false);
});
