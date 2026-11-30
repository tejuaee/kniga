import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useServer } from './harness.js';

// The demo guest login is a shared account, so it must stay off unless explicitly enabled.
const srv = useServer();

test('dev guest login is not mounted unless devGuest is enabled', async () => {
  const r = await srv.client()('/auth/dev-guest', 'POST');
  assert.equal(r.status, 404);
});
