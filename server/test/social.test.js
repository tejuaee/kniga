import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useServer, today } from './harness.js';

const srv = useServer();

test('activity feed, likes, comments and notifications', async () => {
  const signup = (/** @type {string} */ username) => srv.signup(username);
  const dan = await signup('dan_s');
  const eve = await signup('eve_s');
  const fay = await signup('fay_s');
  const bookId = (await dan('/books/search?q=dune')).body.results[0].id;
  const log = async (api, review) =>
    (await api('/logs', 'POST', { bookId, readOn: today(), rating: 4, review, tags: [] })).body.entry;

  // feed: only readers you follow, newest first, paged
  const e1 = await log(eve, 'First thoughts');
  await log(fay, 'Fay is not followed');
  let feed = await dan('/feed');
  assert.deepEqual(feed.body, { items: [], nextBefore: null, following: 0 });
  await dan('/users/eve_s/follow', 'PUT');
  const e2 = await log(eve, 'Second read');
  feed = await dan('/feed');
  assert.deepEqual(
    feed.body.items.map((i) => i.id),
    [e2.id, e1.id],
  );
  assert.equal(feed.body.items[0].user.username, 'eve_s');
  assert.deepEqual(feed.body.items[0].social, {
    likes: 0,
    dislikes: 0,
    comments: 0,
    likedByMe: false,
    dislikedByMe: false,
  });
  assert.equal((await dan(`/feed?before=${e2.id}`)).body.items[0].id, e1.id);

  // likes
  assert.equal((await dan('/entries/999999/like', 'PUT')).status, 404);
  let r = await dan(`/entries/${e1.id}/like`, 'PUT');
  assert.deepEqual(r.body, { likes: 1, dislikes: 0, comments: 0, likedByMe: true, dislikedByMe: false });
  r = await dan(`/entries/${e1.id}/like`, 'PUT');
  assert.equal(r.body.likes, 1, 'liking twice changes nothing');
  await fay(`/entries/${e1.id}/like`, 'PUT');
  await eve(`/entries/${e1.id}/like`, 'PUT'); // liking your own review: counted, no notification

  // comments
  assert.equal((await dan(`/entries/${e1.id}/comments`, 'POST', { body: '   ' })).status, 400);
  assert.equal((await dan(`/entries/${e1.id}/comments`, 'POST', { body: 'x'.repeat(1001) })).status, 400);
  const c1 = (await dan(`/entries/${e1.id}/comments`, 'POST', { body: 'Great take!' })).body.comment;
  assert.equal(c1.user.username, 'dan_s');
  const c2 = (await fay(`/entries/${e1.id}/comments`, 'POST', { body: 'Agreed' })).body.comment;

  const page = await dan(`/entries/${e1.id}`);
  assert.equal(page.body.isMine, false);
  assert.deepEqual(page.body.entry.social, {
    likes: 3,
    dislikes: 0,
    comments: 2,
    likedByMe: true,
    dislikedByMe: false,
  });
  assert.deepEqual(
    page.body.comments.map((c) => [c.body, c.canDelete]),
    [
      ['Great take!', true],
      ['Agreed', false],
    ],
  );
  assert.equal((await dan(`/comments/${c2.id}`, 'DELETE')).status, 403, "can't delete someone else's comment");

  // notifications for eve: follow + 2 likes + 2 comments, newest first, none for her own like
  let n = await eve('/notifications');
  assert.equal(n.body.unread, 5);
  assert.deepEqual(
    n.body.notifications.map((x) => `${x.type}:${x.actor.username}`),
    ['comment:fay_s', 'comment:dan_s', 'like:fay_s', 'like:dan_s', 'follow:dan_s'],
  );
  assert.equal(n.body.notifications[0].entry.bookTitle, 'Dune');
  assert.equal(n.body.notifications[0].comment, 'Agreed');
  assert.equal((await eve('/notifications/unread-count')).body.unread, 5);

  // taking things back removes their notifications
  r = await dan(`/entries/${e1.id}/like`, 'DELETE');
  assert.deepEqual(r.body, { likes: 2, dislikes: 0, comments: 2, likedByMe: false, dislikedByMe: false });
  assert.equal((await eve(`/comments/${c2.id}`, 'DELETE')).status, 200, 'review owner can delete comments');
  assert.equal((await dan(`/comments/${c1.id}`, 'DELETE')).status, 200, 'author can delete their comment');
  n = await eve('/notifications');
  assert.deepEqual(
    n.body.notifications.map((x) => `${x.type}:${x.actor.username}`),
    ['like:fay_s', 'follow:dan_s'],
  );

  await eve('/notifications/read', 'POST');
  assert.equal((await eve('/notifications/unread-count')).body.unread, 0);
  assert.ok((await eve('/notifications')).body.notifications.every((x) => x.read));

  // deleting the review clears its likes, comments and notifications
  await dan(`/entries/${e1.id}/comments`, 'POST', { body: 'one more' });
  await eve(`/logs/${e1.id}`, 'DELETE');
  assert.equal((await dan(`/entries/${e1.id}`)).status, 404);
  n = await eve('/notifications');
  assert.deepEqual(
    n.body.notifications.map((x) => x.type),
    ['follow'],
  );
});

test('dislikes: like OR dislike, switching swaps them, no notification for dislikes', async () => {
  const signup = (/** @type {string} */ username) => srv.signup(username);
  const gus = await signup('gus_d');
  const hal = await signup('hal_d');
  const bookId = (await gus('/books/search?q=dune')).body.results[0].id;
  const entry = (await gus('/logs', 'POST', { bookId, readOn: today(), review: 'Hot take', tags: [] })).body.entry;
  const pick = (b) => [b.likes, b.dislikes, b.likedByMe, b.dislikedByMe];

  let r = await hal(`/entries/${entry.id}/dislike`, 'PUT');
  assert.deepEqual(pick(r.body), [0, 1, false, true]);
  assert.equal((await gus('/notifications/unread-count')).body.unread, 0, 'dislikes are silent');

  r = await hal(`/entries/${entry.id}/like`, 'PUT'); // switch to like
  assert.deepEqual(pick(r.body), [1, 0, true, false]);
  assert.equal((await gus('/notifications/unread-count')).body.unread, 1);

  r = await hal(`/entries/${entry.id}/dislike`, 'PUT'); // and back: the like (and its notification) go away
  assert.deepEqual(pick(r.body), [0, 1, false, true]);
  assert.equal((await gus('/notifications/unread-count')).body.unread, 0);

  r = await hal(`/entries/${entry.id}/dislike`, 'DELETE');
  assert.deepEqual(pick(r.body), [0, 0, false, false]);
  assert.deepEqual(pick((await hal(`/entries/${entry.id}`)).body.entry.social), [0, 0, false, false]);
});
