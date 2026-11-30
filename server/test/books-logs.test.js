import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useServer, today } from './harness.js';

const srv = useServer();
const client = () => srv.client();

test('logging requires a session', async () => {
  const api = client();
  assert.equal((await api('/logs', 'POST', { bookId: 1 })).status, 401);
});

test('log entries: create, validate, re-read, edit, delete', async () => {
  const api = client();
  await api('/auth/register', 'POST', { username: 'sukhbat', email: 'sukhbat@example.com', password: 'readmore1' });

  const search = await api('/books/search?q=hail%20mary');
  assert.equal(search.body.source, 'catalog');
  const book = search.body.results[0];
  assert.equal(book.title, 'Project Hail Mary');

  // Want to read first; logging should remove it (UC-10)
  await api(`/books/${book.id}/status`, 'PUT', { wantToRead: true });

  // validation
  const future = await api('/logs', 'POST', { bookId: book.id, readOn: '2999-01-01' });
  assert.equal(future.status, 400);
  assert.ok(future.body.fields.readOn);
  const badRating = await api('/logs', 'POST', { bookId: book.id, rating: 4.3 });
  assert.ok(badRating.body.fields.rating);
  const noBook = await api('/logs', 'POST', { bookId: 99999 });
  assert.ok(noBook.body.fields.bookId);

  const created = await api('/logs', 'POST', {
    bookId: book.id,
    readOn: today(),
    rating: 4.5,
    review: 'Rocky is the best.',
    hasSpoiler: false,
    liked: true,
    tags: ['Sci-Fi', ' sci-fi ', 'Space  Opera'],
  });
  assert.equal(created.status, 201);
  assert.deepEqual(created.body.entry.tags, ['sci-fi', 'space opera']);
  assert.equal(created.body.entry.rating, 4.5);

  let page = await api(`/books/${book.id}`);
  assert.equal(page.body.me.read, true);
  assert.equal(page.body.me.liked, true);
  assert.equal(page.body.me.wantToRead, false);
  assert.equal(page.body.me.rating, 4.5);
  assert.equal(page.body.stats.average, 4.5);

  // re-read: second entry, first one stays (UC-05 3b); active rating = latest
  const reread = await api('/logs', 'POST', { bookId: book.id, readOn: today(), rating: 5, isReread: true });
  assert.equal(reread.body.entry.isReread, true);
  page = await api(`/books/${book.id}`);
  assert.equal(page.body.me.entries.length, 2);
  assert.equal(page.body.me.rating, 5);
  assert.equal(page.body.stats.ratings, 1, 'one active rating per reader');

  // spoiler flag needs a review
  const edited = await api(`/logs/${reread.body.entry.id}`, 'PATCH', { readOn: today(), rating: 3, hasSpoiler: true });
  assert.equal(edited.body.entry.rating, 3);
  assert.equal(edited.body.entry.hasSpoiler, false);

  // tag suggestions
  const tags = await api('/logs/tags?q=sp');
  assert.deepEqual(tags.body.tags, ['space opera']);

  // diary
  const diary = await api('/logs');
  assert.equal(diary.body.entries.length, 2);
  assert.deepEqual(diary.body.years, [new Date().getUTCFullYear()]);

  // other users can't touch it
  const other = client();
  await other('/auth/register', 'POST', { username: 'temuujin', email: 't@example.com', password: 'readmore2' });
  assert.equal((await other(`/logs/${created.body.entry.id}`, 'DELETE')).status, 404);

  // delete keeps "Read" (UC-06 1a) but can't un-read while entries exist
  assert.equal((await api(`/books/${book.id}/status`, 'PUT', { read: false })).status, 409);
  await api(`/logs/${created.body.entry.id}`, 'DELETE');
  await api(`/logs/${reread.body.entry.id}`, 'DELETE');
  page = await api(`/books/${book.id}`);
  assert.equal(page.body.me.entries.length, 0);
  assert.equal(page.body.me.read, true);
  assert.equal(page.body.stats.ratings, 0);
});

test('search falls back gracefully when Open Library is down (UC-02 2c)', async () => {
  const api = client();
  const r = await api('/books/search?q=zzzz-not-a-real-book');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.results, []);
  assert.ok(r.body.warning);
});
