import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useServer } from './harness.js';

// Local development (npm run dev passes --dev-guest): with CHRISTMAS_PAID=true, Christmas Mode can be unlocked for free to try it.
const srv = useServer({ devGuest: true });

test('CHRISTMAS_PAID in dev mode: Christmas Mode unlocks for free, then turns on and off', async (t) => {
  process.env.CHRISTMAS_PAID = 'true';
  t.after(() => delete process.env.CHRISTMAS_PAID);
  const api = await srv.signup('tinsel_d');
  assert.equal((await api('/account/christmas-mode')).body.devUnlock, true);
  let r = await api('/account/christmas-mode/dev-unlock', 'POST', {});
  assert.equal(r.status, 200);
  assert.equal(r.body.user.christmasUnlocked, true);
  assert.equal(r.body.user.theme, 'light', 'unlocking does not switch it on by itself');
  r = await api('/account/theme', 'PUT', { theme: 'christmas' });
  assert.equal(r.body.user.theme, 'christmas');
  assert.equal((await srv.client()('/account/christmas-mode/dev-unlock', 'POST', {})).status, 401);
});
