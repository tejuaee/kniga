import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useServer } from './harness.js';

const srv = useServer();
const NOTE = 'I review literary fiction for my university paper every month.';

test('critic request: send one, see it pending, and not send a second', async () => {
  const api = await srv.signup('ora_c');
  assert.equal((await srv.client()('/critic-requests/mine')).status, 401);

  let r = await api('/critic-requests/mine');
  assert.deepEqual(r.body, { role: 'reader', request: null, canApply: true });

  r = await api('/critic-requests', 'POST', {
    links: [' https://example.com/reviews/1 ', 'https://blog.example.org/dune'],
    note: NOTE,
  });
  assert.equal(r.status, 201);
  assert.equal(r.body.request.status, 'pending');
  assert.deepEqual(r.body.request.links, ['https://example.com/reviews/1', 'https://blog.example.org/dune']);

  r = await api('/critic-requests/mine');
  assert.equal(r.body.request.status, 'pending');
  assert.equal(r.body.request.note, NOTE);
  assert.equal(r.body.canApply, false);

  r = await api('/critic-requests', 'POST', { links: ['https://example.com/2'], note: NOTE });
  assert.equal(r.status, 409);
});

test('critic request: links and note are checked', async () => {
  const api = await srv.signup('pip_c');
  /** @param {unknown} links @param {unknown} [note] */
  const send = (links, note = NOTE) => api('/critic-requests', 'POST', { links, note });

  for (const links of [
    [],
    ['not a link'],
    ['javascript:alert(1)'],
    ['ftp://example.com/x'],
    Array(6)
      .fill(0)
      .map((_, i) => `https://e.com/${i}`),
    ['https://a.com/x', 'https://a.com/x'],
  ]) {
    const r = await send(links);
    assert.equal(r.status, 400, JSON.stringify(links));
    assert.ok(r.body.fields.links);
  }
  const short = await send(['https://example.com/r'], 'Too short');
  assert.equal(short.status, 400);
  assert.ok(short.body.fields.note);
});

test('critic request: after a rejection a reader can ask again; critics cannot ask', async () => {
  const api = await srv.signup('quin_c');
  await api('/critic-requests', 'POST', { links: ['https://example.com/a'], note: NOTE });
  await srv.db.run(`UPDATE critic_requests SET status = 'rejected', reviewed_at = ? WHERE status = 'pending'`, [
    new Date().toISOString(),
  ]);
  let r = await api('/critic-requests/mine');
  assert.equal(r.body.request.status, 'rejected');
  assert.equal(r.body.canApply, true);
  assert.equal((await api('/critic-requests', 'POST', { links: ['https://example.com/b'], note: NOTE })).status, 201);

  const critic = await srv.signup('ray_c');
  await srv.db.run(`UPDATE users SET role = 'critic' WHERE username = 'ray_c'`);
  r = await critic('/critic-requests/mine');
  assert.equal(r.body.canApply, false);
  assert.equal(
    (await critic('/critic-requests', 'POST', { links: ['https://example.com/c'], note: NOTE })).status,
    409,
  );
});
