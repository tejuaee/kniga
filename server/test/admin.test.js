import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useServer, today } from './harness.js';

const srv = useServer();
const NOTE = 'I review literary fiction for my university paper every month.';

/** A signed-in admin. @param {string} username */
async function admin(username) {
  const api = await srv.signup(username);
  await srv.db.run(`UPDATE users SET role = 'admin' WHERE username = ?`, [username]);
  return api;
}

test('admin: only admins get in', async () => {
  assert.equal((await srv.client()('/admin/critic-requests')).status, 401);
  const reader = await srv.signup('ann_ad');
  for (const path of ['/admin/critic-requests', '/admin/comments', '/admin/users']) {
    const r = await reader(path);
    assert.equal(r.status, 403, path);
  }
  assert.equal((await reader('/admin/users/1/patron', 'PUT')).status, 403);
  const boss = await admin('boss_ad');
  assert.equal((await boss('/admin/critic-requests')).status, 200);
});

test('admin: approving a critic request makes the reader a critic and tells them', async () => {
  const boss = await admin('boss2_ad');
  const bea = await srv.signup('bea_ad');
  await bea('/critic-requests', 'POST', { links: ['https://example.com/r/1'], note: NOTE });

  let r = await boss('/admin/critic-requests');
  const mine = r.body.requests.find((/** @type {any} */ x) => x.user.username === 'bea_ad');
  assert.ok(mine);
  assert.equal(mine.status, 'pending');
  assert.deepEqual(mine.links, ['https://example.com/r/1']);
  assert.ok(r.body.pending >= 1);

  r = await boss(`/admin/critic-requests/${mine.id}/approve`, 'POST');
  assert.equal(r.status, 200);
  assert.equal(r.body.request.status, 'approved');
  assert.ok(r.body.request.reviewedAt);
  assert.equal(r.body.request.user.role, 'critic');
  assert.equal((await bea('/auth/me')).body.user.role, 'critic');

  // deciding twice is refused
  assert.equal((await boss(`/admin/critic-requests/${mine.id}/reject`, 'POST')).status, 409);
  assert.equal((await boss('/admin/critic-requests/999999/approve', 'POST')).status, 404);

  // it moved from the pending list to the approved one
  assert.ok(!(await boss('/admin/critic-requests')).body.requests.some((/** @type {any} */ x) => x.id === mine.id));
  assert.ok(
    (await boss('/admin/critic-requests?status=approved')).body.requests.some(
      (/** @type {any} */ x) => x.id === mine.id,
    ),
  );
  assert.equal((await boss('/admin/critic-requests?status=nope')).status, 400);

  const n = (await bea('/notifications')).body;
  assert.equal(n.notifications[0].type, 'critic_approved');
  assert.equal(n.notifications[0].actor.username, 'boss2_ad');
  assert.equal(n.unread, 1);
});

test('admin: rejecting leaves the reader a reader, who can ask again', async () => {
  const boss = await admin('boss3_ad');
  const cy = await srv.signup('cy_ad');
  const sent = (await cy('/critic-requests', 'POST', { links: ['https://example.com/c'], note: NOTE })).body.request;

  const r = await boss(`/admin/critic-requests/${sent.id}/reject`, 'POST');
  assert.equal(r.body.request.status, 'rejected');
  const me = await cy('/critic-requests/mine');
  assert.equal(me.body.role, 'reader');
  assert.equal(me.body.request.status, 'rejected');
  assert.equal(me.body.canApply, true);
  assert.equal((await cy('/notifications')).body.notifications[0].type, 'critic_rejected');
});

test('admin: find and delete inappropriate comments', async () => {
  const boss = await admin('boss4_ad');
  const dee = await srv.signup('dee_ad');
  const eli = await srv.signup('eli_ad');
  const bookId = (await dee('/books/search?q=dune')).body.results[0].id;
  const entry = (await dee('/logs', 'POST', { bookId, readOn: today(), rating: 4, review: 'Loved it', tags: [] })).body
    .entry;
  const bad = (await eli(`/entries/${entry.id}/comments`, 'POST', { body: 'something rude zzqx' })).body.comment;
  await eli(`/entries/${entry.id}/comments`, 'POST', { body: 'A kind word' });

  const r = await boss('/admin/comments?q=zzqx');
  assert.equal(r.body.comments.length, 1);
  assert.equal(r.body.comments[0].id, bad.id);
  assert.equal(r.body.comments[0].user.username, 'eli_ad');
  assert.deepEqual(r.body.comments[0].on, { type: 'entry', id: entry.id, title: r.body.comments[0].on.title });
  assert.ok(r.body.comments[0].on.title);
  assert.equal((await boss('/admin/comments?q=eli_ad')).body.comments.length, 2);

  // the author of the review was notified about the comment; deleting it takes that back too
  assert.ok(
    (await dee('/notifications')).body.notifications.some((/** @type {any} */ n) => n.comment?.includes('zzqx')),
  );
  assert.equal((await boss(`/admin/comments/${bad.id}`, 'DELETE')).status, 200);
  assert.equal((await boss(`/admin/comments/${bad.id}`, 'DELETE')).status, 404);
  assert.equal((await boss('/admin/comments?q=zzqx')).body.comments.length, 0);
  assert.ok(
    !(await dee('/notifications')).body.notifications.some((/** @type {any} */ n) => n.comment?.includes('zzqx')),
  );
  const page = (await dee(`/entries/${entry.id}`)).body;
  assert.deepEqual(
    page.comments.map((/** @type {any} */ c) => c.body),
    ['A kind word'],
  );
});

test('admin: comments come a page at a time', async () => {
  const boss = await admin('boss5_ad');
  const fin = await srv.signup('fin_ad');
  const bookId = (await fin('/books/search?q=dune')).body.results[0].id;
  const entry = (await fin('/logs', 'POST', { bookId, readOn: today(), review: 'x', tags: [] })).body.entry;
  for (let i = 0; i < 55; i++) await fin(`/entries/${entry.id}/comments`, 'POST', { body: `pagetest ${i}` });
  const first = (await boss('/admin/comments?q=pagetest')).body;
  assert.equal(first.comments.length, 50);
  assert.ok(first.nextBefore);
  const second = (await boss(`/admin/comments?q=pagetest&before=${first.nextBefore}`)).body;
  assert.equal(second.comments.length, 5);
  assert.equal(second.nextBefore, null);
});

test('admin: make a reader a Patron, and stop', async () => {
  const boss = await admin('boss6_ad');
  const gus = await srv.signup('gus_ad');
  assert.equal((await gus('/auth/me')).body.user.patron, false);

  const found = (await boss('/admin/users?q=gus_ad')).body.users;
  assert.equal(found.length, 1);
  assert.equal(found[0].email, 'gus_ad@example.com');
  assert.equal(found[0].patron, false);

  let r = await boss(`/admin/users/${found[0].id}/patron`, 'PUT');
  assert.equal(r.body.user.patron, true);
  assert.equal((await gus('/auth/me')).body.user.patron, true);
  assert.equal((await gus('/users/gus_ad')).body.user.patron, true);

  r = await boss(`/admin/users/${found[0].id}/patron`, 'DELETE');
  assert.equal(r.body.user.patron, false);
  assert.equal((await boss('/admin/users/999999/patron', 'PUT')).status, 404);
  assert.ok((await boss('/admin/users')).body.users.length >= 2);
});
