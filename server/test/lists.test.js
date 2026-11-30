import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useServer } from './harness.js';

const srv = useServer();
const client = () => srv.client();

test('lists: create, read, edit, reorder, remove books, delete (owner only)', async () => {
  const signup = (/** @type {string} */ username) => srv.signup(username);
  const ivy = await signup('ivy_l');
  const jon = await signup('jon_l');
  const [b1, b2, b3] = [1, 2, 3];

  // validation
  assert.equal((await ivy('/lists', 'POST', { title: '  ' })).status, 400);
  assert.equal((await client()('/lists', 'POST', { title: 'Nope' })).status, 401);

  // create with starting books
  let r = await ivy('/lists', 'POST', { title: 'Classics', description: 'Old and good', bookIds: [b1, b2] });
  assert.equal(r.status, 201);
  const list = r.body.list;
  assert.equal(list.title, 'Classics');
  assert.equal(list.isPublic, true);
  assert.equal(list.isMine, true);
  assert.deepEqual(
    list.books.map((b) => b.id),
    [b1, b2],
  );

  // add, duplicate, unknown book
  r = await ivy(`/lists/${list.id}/items`, 'POST', { bookId: b3 });
  assert.equal(r.status, 201);
  assert.deepEqual(
    r.body.list.books.map((b) => b.id),
    [b1, b2, b3],
  );
  assert.equal((await ivy(`/lists/${list.id}/items`, 'POST', { bookId: b3 })).status, 409);
  assert.equal((await ivy(`/lists/${list.id}/items`, 'POST', { bookId: 999999 })).status, 404);

  // reorder: must be exactly the books in the list
  assert.equal((await ivy(`/lists/${list.id}/order`, 'PUT', { bookIds: [b3, b1] })).status, 400);
  r = await ivy(`/lists/${list.id}/order`, 'PUT', { bookIds: [b3, b1, b2] });
  assert.equal(r.status, 200);
  assert.deepEqual(
    r.body.list.books.map((b) => b.id),
    [b3, b1, b2],
  );

  // remove a book; order of the rest is kept
  r = await ivy(`/lists/${list.id}/items/${b1}`, 'DELETE');
  assert.deepEqual(
    r.body.list.books.map((b) => b.id),
    [b3, b2],
  );

  // edit
  r = await ivy(`/lists/${list.id}`, 'PATCH', { title: 'Old classics', isPublic: false });
  assert.equal(r.body.list.title, 'Old classics');
  assert.equal(r.body.list.isPublic, false);

  // someone else can't see a private list, or touch it at all
  assert.equal((await jon(`/lists/${list.id}`)).status, 404);
  assert.equal((await client()(`/lists/${list.id}`)).status, 404);
  await ivy(`/lists/${list.id}`, 'PATCH', { isPublic: true });
  r = await jon(`/lists/${list.id}`);
  assert.equal(r.status, 200);
  assert.equal(r.body.list.isMine, false);
  assert.equal(r.body.list.owner.username, 'ivy_l');
  assert.equal((await jon(`/lists/${list.id}`, 'PATCH', { title: 'Mine now' })).status, 403);
  assert.equal((await jon(`/lists/${list.id}/items`, 'POST', { bookId: b1 })).status, 403);
  assert.equal((await jon(`/lists/${list.id}/items/${b2}`, 'DELETE')).status, 403);
  assert.equal((await jon(`/lists/${list.id}/order`, 'PUT', { bookIds: [b2, b3] })).status, 403);
  assert.equal((await jon(`/lists/${list.id}`, 'DELETE')).status, 403);
  assert.equal((await jon(`/lists/${list.id}`)).body.list.title, 'Old classics');

  // delete
  assert.equal((await ivy(`/lists/${list.id}`, 'DELETE')).status, 200);
  assert.equal((await ivy(`/lists/${list.id}`)).status, 404);
});

test('lists: a reader sees all their own lists, others see only public ones', async () => {
  const api = client();
  await api('/auth/register', 'POST', { username: 'kim_l', email: 'kim_l@example.com', password: 'books4ever' });
  await api('/lists', 'POST', { title: 'Public one', bookIds: [1] });
  await api('/lists', 'POST', { title: 'Secret one', isPublic: false });

  let r = await api('/lists?user=kim_l');
  assert.deepEqual(r.body.lists.map((l) => l.title).sort(), ['Public one', 'Secret one']);
  assert.equal(r.body.lists.find((l) => l.title === 'Public one').bookCount, 1);

  r = await client()('/lists?user=kim_l');
  assert.deepEqual(
    r.body.lists.map((l) => l.title),
    ['Public one'],
  );

  // ?book= marks which of my lists already hold that book (for "Add to list")
  r = await api('/lists?user=kim_l&book=1');
  const byTitle = Object.fromEntries(r.body.lists.map((l) => [l.title, l.hasBook]));
  assert.deepEqual(byTitle, { 'Public one': true, 'Secret one': false });

  assert.equal((await api('/lists?user=nobody_here')).status, 404);
});
