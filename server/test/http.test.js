import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useServer } from './harness.js';

// Cross-cutting HTTP behaviour: routing, body parsing, id validation.
const srv = useServer();

test('unknown API routes are a JSON 404', async () => {
  const r = await srv.client()('/nope');
  assert.equal(r.status, 404);
  assert.equal(r.body.error, 'Not found.');
});

test('malformed JSON is a 400, not a 500', async () => {
  const res = await fetch(srv.base + '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{"identifier": ',
  });
  assert.equal(res.status, 400);
  assert.match(/** @type {any} */ (await res.json()).error, /not valid JSON/);
});

test('oversized bodies are refused', async () => {
  const res = await fetch(srv.base + '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier: 'x'.repeat(200_000) }),
  });
  assert.equal(res.status, 413);
  assert.match(/** @type {any} */ (await res.json()).error, /too large/);
});

test('non-numeric ids are a 404 everywhere, never a 500', async () => {
  const api = await srv.signup('id_prober');
  for (const path of ['/books/abc', '/books/0', '/lists/-3', '/entries/1.5', '/logs/xyz']) {
    assert.equal((await api(path)).status, 404, path);
  }
});

test('no x-powered-by header', async () => {
  const res = await fetch(srv.base + '/auth/me');
  assert.equal(res.headers.get('x-powered-by'), null);
});

test('the login limiter kicks in after 10 failed attempts', async () => {
  const api = srv.client();
  for (let i = 0; i < 10; i++) await api('/auth/login', 'POST', { identifier: 'ghost', password: 'wrong1234' });
  assert.equal((await api('/auth/login', 'POST', { identifier: 'ghost', password: 'wrong1234' })).status, 429);
});
