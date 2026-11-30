import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useServer, today } from './harness.js';

const srv = useServer();
const client = () => srv.client();

test('profile: stats, ratings histogram, tags, Top 4, bio', async () => {
  const api = client();
  await api('/auth/register', 'POST', { username: 'profiler', email: 'profiler@example.com', password: 'readmore3' });
  const find = async (q) => (await api(`/books/search?q=${encodeURIComponent(q)}`)).body.results[0];
  const dune = await find('Dune');
  const hobbit = await find('The Hobbit');
  const gatsby = await find('Great Gatsby');

  await api('/logs', 'POST', { bookId: dune.id, readOn: today(), rating: 4.5, review: 'Spice.', tags: ['sci-fi'] });
  await api('/logs', 'POST', { bookId: dune.id, readOn: today(), rating: 5, isReread: true, tags: ['sci-fi'] });
  await api('/logs', 'POST', { bookId: hobbit.id, readOn: today(), rating: 4, tags: ['fantasy'] });
  await api(`/books/${gatsby.id}/status`, 'PUT', { liked: true });

  let p = await api('/users/PROFILER');
  assert.equal(p.status, 200);
  assert.equal(p.body.user.username, 'profiler');
  assert.equal(p.body.user.email, undefined, "profiles don't leak email");
  assert.equal(p.body.isMe, true);
  assert.deepEqual(p.body.stats, {
    books: 3,
    thisYear: 2,
    reviews: 1,
    liked: 1,
    wantToRead: 0,
    followers: 0,
    following: 0,
  });
  // one bar per book, using its latest rating: Dune → 5, Hobbit → 4
  assert.deepEqual(p.body.ratings, [0, 0, 0, 0, 0, 0, 0, 1, 0, 1]);
  assert.deepEqual(p.body.tags, [
    { name: 'sci-fi', count: 2 },
    { name: 'fantasy', count: 1 },
  ]);
  assert.equal(p.body.recent.length, 3);
  assert.equal(p.body.reviews.length, 1);
  assert.deepEqual(p.body.favorites, [null, null, null, null]);

  // Top 4
  assert.equal((await api('/users/me/favorites', 'PUT', { bookIds: [dune.id] })).status, 400);
  assert.equal((await api('/users/me/favorites', 'PUT', { bookIds: [dune.id, dune.id, null, null] })).status, 400);
  assert.equal((await api('/users/me/favorites', 'PUT', { bookIds: [99999, null, null, null] })).status, 404);
  const fav = await api('/users/me/favorites', 'PUT', { bookIds: [hobbit.id, null, dune.id, null] });
  assert.equal(fav.status, 200);
  assert.deepEqual(
    fav.body.favorites.map((b) => b?.id ?? null),
    [hobbit.id, null, dune.id, null],
  );

  // bio
  assert.equal((await api('/users/me', 'PATCH', { bio: 'x'.repeat(301) })).status, 400);
  assert.equal((await api('/users/me', 'PATCH', { bio: '  Reading everything.  ' })).body.bio, 'Reading everything.');

  // someone else's view
  const other = client();
  await other('/auth/register', 'POST', { username: 'visitor', email: 'visitor@example.com', password: 'readmore4' });
  p = await other('/users/profiler');
  assert.equal(p.body.isMe, false);
  assert.equal(p.body.user.bio, 'Reading everything.');
  assert.equal(p.body.favorites[0].title, 'The Hobbit');
  assert.equal((await other('/users/nobody-here')).status, 404);
  assert.equal((await client()('/users/profiler')).status, 401);
});

test('member search: login required, prefix matches first, LIKE wildcards are literal', async () => {
  assert.equal((await client()('/users?q=ab')).status, 401);
  const api = client();
  for (const username of ['zed_reader', 'reader_zed', 'zedd']) {
    await client()('/auth/register', 'POST', { username, email: `${username}@example.com`, password: 'books4ever' });
  }
  await api('/auth/register', 'POST', { username: 'searcher', email: 'searcher@example.com', password: 'books4ever' });

  const r = await api('/users?q=zed');
  assert.equal(r.status, 200);
  assert.deepEqual(
    r.body.results.map((u) => u.username),
    ['zedd', 'zed_reader', 'reader_zed'],
  );
  assert.equal(r.body.results[0].books, 0);
  assert.equal(r.body.results[0].email, undefined, 'never leaks email');

  assert.deepEqual((await api('/users?q=z')).body.results, [], 'one character is too short');
  assert.deepEqual((await api('/users?q=%25%25')).body.results, [], '% is not a wildcard');
  assert.deepEqual(
    (await api('/users?q=_r')).body.results.map((u) => u.username),
    ['zed_reader'],
  );
});

test('follow / unfollow: counts, lists, search and profile show it', async () => {
  const signup = (/** @type {string} */ username) => srv.signup(username);
  const ann = await signup('ann_f');
  const bob = await signup('bob_f');
  const cat = await signup('cat_f');

  assert.equal((await client()('/users/bob_f/follow', 'PUT')).status, 401, 'login required');
  assert.equal((await ann('/users/ann_f/follow', 'PUT')).status, 400, "can't follow yourself");
  assert.equal((await ann('/users/nobody_here/follow', 'PUT')).status, 404);

  let r = await ann('/users/BOB_F/follow', 'PUT'); // usernames are case-insensitive
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { following: true, followers: 1 });
  r = await ann('/users/bob_f/follow', 'PUT');
  assert.equal(r.body.followers, 1, 'following twice changes nothing');
  await cat('/users/bob_f/follow', 'PUT');
  await ann('/users/cat_f/follow', 'PUT');

  const bobProfile = await ann('/users/bob_f');
  assert.equal(bobProfile.body.isFollowing, true);
  assert.equal(bobProfile.body.stats.followers, 2);
  assert.equal(bobProfile.body.stats.following, 0);
  assert.equal((await bob('/users/bob_f')).body.isFollowing, false);
  assert.equal((await ann('/users/ann_f')).body.stats.following, 2);

  const followers = await bob('/users/bob_f/followers');
  assert.deepEqual(followers.body.results.map((u) => u.username).sort(), ['ann_f', 'cat_f']);
  assert.ok(
    followers.body.results.every((u) => u.isFollowing === false),
    "bob doesn't follow them back",
  );
  const following = await ann('/users/ann_f/following');
  assert.deepEqual(following.body.results.map((u) => u.username).sort(), ['bob_f', 'cat_f']);
  assert.ok(following.body.results.every((u) => u.isFollowing === true));

  const search = await ann('/users?q=_f');
  const byName = Object.fromEntries(search.body.results.map((u) => [u.username, u.isFollowing]));
  assert.deepEqual(byName, { ann_f: false, bob_f: true, cat_f: true });

  r = await ann('/users/bob_f/follow', 'DELETE');
  assert.deepEqual(r.body, { following: false, followers: 1 });
  assert.equal((await ann('/users/bob_f')).body.isFollowing, false);
  assert.deepEqual(
    (await bob('/users/bob_f/followers')).body.results.map((u) => u.username),
    ['cat_f'],
  );
});
