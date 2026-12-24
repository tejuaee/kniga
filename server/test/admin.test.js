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

test('admin: the new routes are closed to readers', async () => {
  const reader = await srv.signup('nope_ad');
  for (const [path, method] of [
    ['/admin/overview', 'GET'],
    ['/admin/books', 'GET'],
    ['/admin/books', 'POST'],
    ['/admin/books/1', 'PUT'],
    ['/admin/books/1', 'DELETE'],
    ['/admin/reviews', 'GET'],
    ['/admin/reviews/1', 'DELETE'],
    ['/admin/users/1/role', 'PUT'],
    ['/admin/users/1/suspension', 'PUT'],
  ])
    assert.equal((await reader(String(path), method)).status, 403, `${method} ${path}`);
});

test('admin: add, edit and delete a book', async () => {
  const boss = await admin('boss7_ad');
  let r = await boss('/admin/books', 'POST', { title: ' ', isbn: '12', year: 'soon', coverUrl: 'http://x.y/a.jpg' });
  assert.equal(r.status, 400);
  assert.deepEqual(Object.keys(r.body.fields).sort(), ['coverUrl', 'isbn', 'title', 'year']);

  const form = { title: 'Тунгалаг Тамир', author: 'Ч.Лодойдамба', year: '1962', isbn: '978-99929-0-000-1' };
  r = await boss('/admin/books', 'POST', form);
  assert.equal(r.status, 201);
  const { book } = r.body;
  assert.equal(book.year, 1962);
  assert.equal(book.isbn, '9789992900001');
  assert.equal(book.pageCount, null);

  // readers find it, and it can't be added twice
  const reader = await srv.signup('hal_ad');
  assert.equal((await reader(`/books/search?q=${encodeURIComponent('Тунгалаг')}`)).body.results[0].id, book.id);
  assert.ok((await boss('/admin/books', 'POST', { ...form, isbn: '' })).body.fields.title);
  assert.ok((await boss('/admin/books', 'POST', { ...form, title: 'Other' })).body.fields.isbn);

  r = await boss(`/admin/books/${book.id}`, 'PUT', { ...form, pageCount: 512 });
  assert.equal(r.body.book.pageCount, 512);
  assert.equal((await boss('/admin/books/999999', 'PUT', { title: 'Nowhere' })).status, 404);
  assert.equal((await boss('/admin/books?q=9789992900001')).body.books[0].id, book.id);

  // a book someone has logged stays
  const entry = (await reader('/logs', 'POST', { bookId: book.id, readOn: today(), tags: [] })).body.entry;
  assert.equal((await boss(`/admin/books/${book.id}`, 'DELETE')).status, 409);
  assert.equal((await reader(`/entries/${entry.id}`)).status, 200);

  const unused = (await boss('/admin/books', 'POST', { title: 'Typo' })).body.book;
  assert.equal((await boss(`/admin/books/${unused.id}`, 'DELETE')).status, 200);
  assert.equal((await boss(`/admin/books/${unused.id}`, 'DELETE')).status, 404);
});

test('admin: change roles, but never your own', async () => {
  const boss = await admin('boss8_ad');
  const ivy = await srv.signup('ivy_ad');
  const id = (await ivy('/auth/me')).body.user.id;
  assert.equal((await boss(`/admin/users/${id}/role`, 'PUT', { role: 'king' })).status, 400);
  assert.equal((await boss(`/admin/users/${id}/role`, 'PUT', { role: 'admin' })).body.user.role, 'admin');
  assert.equal((await ivy('/admin/overview')).status, 200);
  assert.equal((await boss(`/admin/users/${id}/suspension`, 'PUT')).status, 409, 'not while they are an admin');
  await boss(`/admin/users/${id}/role`, 'PUT', { role: 'reader' });
  assert.equal((await ivy('/admin/overview')).status, 403);
  const me = (await boss('/auth/me')).body.user.id;
  assert.equal((await boss(`/admin/users/${me}/role`, 'PUT', { role: 'reader' })).status, 409);
  assert.equal((await boss(`/admin/users/${me}/suspension`, 'PUT')).status, 409);
});

test('admin: a suspended member is logged out and stays out until it is lifted', async () => {
  const boss = await admin('boss9_ad');
  const jon = await srv.signup('jon_ad');
  const id = (await jon('/auth/me')).body.user.id;
  assert.equal((await boss(`/admin/users/${id}/suspension`, 'PUT')).body.user.suspended, true);
  assert.equal((await jon('/auth/me')).body.user, null);
  const login = { identifier: 'jon_ad', password: 'books4ever' };
  assert.equal((await jon('/auth/login', 'POST', login)).status, 403);
  assert.equal((await jon('/auth/login', 'POST', { ...login, password: 'wrong4ever' })).status, 401);
  assert.equal((await boss(`/admin/users/${id}/suspension`, 'DELETE')).body.user.suspended, false);
  assert.equal((await jon('/auth/login', 'POST', login)).status, 200);
});

test("admin: removing a review's text keeps the diary entry", async () => {
  const boss = await admin('boss10_ad');
  const kim = await srv.signup('kim_ad');
  const bookId = (await kim('/books/search?q=dune')).body.results[0].id;
  const log = { bookId, readOn: today(), rating: 2, review: 'awful wwqz words', tags: [] };
  const { entry } = (await kim('/logs', 'POST', log)).body;
  const found = (await boss('/admin/reviews?q=wwqz')).body.reviews;
  assert.equal(found.length, 1);
  assert.equal(found[0].user.username, 'kim_ad');
  assert.equal((await boss(`/admin/reviews/${entry.id}`, 'DELETE')).status, 200);
  assert.equal((await boss(`/admin/reviews/${entry.id}`, 'DELETE')).status, 404);
  const left = (await kim(`/entries/${entry.id}`)).body.entry;
  assert.equal(left.review, '');
  assert.equal(left.rating, 2);
});

test('admin: overview counts, and real income stays apart from test payments', async () => {
  const boss = await admin('boss11_ad');
  const add = (/** @type {string} */ ref, /** @type {number} */ cents, /** @type {number} */ test, status = 'paid') =>
    srv.db.run(
      `INSERT INTO payments (plan, amount_cents, provider, provider_ref, is_test, status, paid_at)
       VALUES ('month', ?, 'stripe', ?, ?, ?, '2026-12-01T00:00:00.000Z')`,
      [cents, ref, test, status],
    );
  await add('a', 300, 0);
  await add('b', 2400, 1);
  await add('c', 300, 0, 'pending');
  const o = (await boss('/admin/overview')).body;
  assert.equal(o.incomeCents, 300);
  assert.equal(o.testIncomeCents, 2400);
  assert.equal(o.payments.length, 2);
  assert.equal(o.members, (await srv.db.all('SELECT id FROM users')).length);
  assert.equal(o.membersByMonth.length, 12);
  assert.equal(o.membersByMonth.at(-1).n, o.members);
  assert.ok(o.topBooks[0].logs >= o.topBooks.at(-1).logs);
  assert.ok(o.topReaders.length > 0);
});
