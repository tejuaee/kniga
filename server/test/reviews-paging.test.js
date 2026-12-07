import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { useServer, today } from './harness.js';
import { createSqliteDb } from '../db/sqlite.js';

const srv = useServer();

/** @param {string} title */
async function newBook(title) {
  const row = await srv.db.get('INSERT INTO books (title, author) VALUES (?, ?) RETURNING id', [title, 'Test Author']);
  return /** @type {number} */ (row?.id);
}

test('book page: critics and members are averaged separately', async () => {
  const bookId = await newBook('Averages Test');
  const critic = await srv.signup('cora_rv');
  await srv.db.run(`UPDATE users SET role = 'critic' WHERE username = 'cora_rv'`);
  const m1 = await srv.signup('max_rv');
  const m2 = await srv.signup('mo_rv');
  for (const [api, rating] of /** @type {const} */ ([
    [critic, 2],
    [m1, 4],
    [m2, 5],
  ]))
    await api('/logs', 'POST', { bookId, readOn: today(), rating, tags: [] });

  const { stats } = (await m1(`/books/${bookId}`)).body;
  assert.equal(stats.ratings, 3);
  assert.ok(Math.abs(stats.average - 11 / 3) < 1e-9);
  assert.deepEqual(stats.critics, { ratings: 1, average: 2 });
  assert.deepEqual(stats.members, { ratings: 2, average: 4.5 });

  const empty = (await m1(`/books/${await newBook('No Ratings')}`)).body.stats;
  assert.deepEqual(empty.critics, { ratings: 0, average: null });
  assert.deepEqual(empty.members, { ratings: 0, average: null });
});

test('book reviews: newest or most liked first, ten at a time', async () => {
  const bookId = await newBook('Reviews Test');
  const writers = [];
  for (let i = 0; i < 12; i++) writers.push(await srv.signup(`rev${i}_rv`));
  await srv.db.run(`UPDATE users SET role = 'critic' WHERE username = 'rev3_rv'`);
  /** @type {number[]} */
  const ids = [];
  for (const [i, api] of writers.entries()) {
    const r = await api('/logs', 'POST', {
      bookId,
      readOn: today(),
      rating: 3,
      review: `Review number ${i}`,
      tags: [],
    });
    ids.push(r.body.entry.id);
  }
  // logs without a review aren't reviews
  await writers[0]?.('/logs', 'POST', { bookId, readOn: today(), rating: 5, tags: [] });

  // likes: review 3 gets three, review 7 gets one
  for (const api of writers.slice(0, 3)) await api(`/entries/${ids[3]}/like`, 'PUT');
  await writers[0]?.(`/entries/${ids[7]}/like`, 'PUT');

  const viewer = writers[0];
  assert.ok(viewer);
  let r = await viewer(`/books/${bookId}/reviews`);
  assert.equal(r.status, 200);
  assert.equal(r.body.sort, 'new');
  assert.equal(r.body.total, 12);
  assert.equal(r.body.reviews.length, 10);
  assert.equal(r.body.hasMore, true);
  assert.deepEqual(
    r.body.reviews.map((/** @type {any} */ e) => e.id),
    [...ids].reverse().slice(0, 10),
  );
  const first = r.body.reviews[0];
  assert.equal(first.user.username, 'rev11_rv');
  assert.equal(first.review, 'Review number 11');
  assert.ok(first.social);

  r = await viewer(`/books/${bookId}/reviews?page=2`);
  assert.equal(r.body.reviews.length, 2);
  assert.equal(r.body.hasMore, false);

  r = await viewer(`/books/${bookId}/reviews?sort=popular`);
  assert.equal(r.body.sort, 'popular');
  assert.deepEqual(
    r.body.reviews.slice(0, 3).map((/** @type {any} */ e) => e.id),
    [ids[3], ids[7], ids[11]],
  );
  assert.equal(r.body.reviews[0].user.role, 'critic');
  assert.equal(r.body.reviews[0].social.likes, 3);
  assert.equal(r.body.reviews[0].social.likedByMe, true);

  // odd page numbers fall back to page 1; unknown books are a 404
  assert.equal((await viewer(`/books/${bookId}/reviews?page=abc`)).body.page, 1);
  assert.equal((await viewer('/books/999999/reviews')).status, 404);
});

test('diary pages: limit, offset and hasMore', async () => {
  const api = await srv.signup('dia_rv');
  const bookId = await newBook('Diary Paging');
  for (let i = 0; i < 5; i++) await api('/logs', 'POST', { bookId, readOn: today(), tags: [] });
  let r = await api('/logs?limit=2');
  assert.equal(r.body.entries.length, 2);
  assert.equal(r.body.hasMore, true);
  r = await api('/logs?limit=2&offset=4');
  assert.equal(r.body.entries.length, 1);
  assert.equal(r.body.hasMore, false);
  const all = await api('/logs');
  assert.equal(all.body.entries.length, 5);
  assert.equal(all.body.hasMore, false);
});

test('search pages: books and readers', async () => {
  for (let i = 0; i < 25; i++) await newBook(`Zebrafish Paging ${String(i).padStart(2, '0')}`);
  const api = await srv.signup('sea_rv');
  let r = await api('/books/search?q=zebrafish paging');
  assert.equal(r.body.results.length, 20);
  assert.equal(r.body.hasMore, true);
  r = await api('/books/search?q=zebrafish paging&page=2');
  assert.equal(r.body.results.length, 5);
  assert.equal(r.body.hasMore, false);
  assert.equal(r.body.source, 'catalog');

  for (let i = 0; i < 21; i++) await srv.signup(`pgx${i}_rv`);
  r = await api('/users?q=pgx');
  assert.equal(r.body.results.length, 20);
  assert.equal(r.body.hasMore, true);
  r = await api('/users?q=pgx&page=2');
  assert.equal(r.body.results.length, 1);
  assert.equal(r.body.hasMore, false);
});

test('feed and comments carry the author role for the critic badge', async () => {
  const fan = await srv.signup('fan_rv');
  const crit = await srv.signup('crit_rv');
  await srv.db.run(`UPDATE users SET role = 'critic' WHERE username = 'crit_rv'`);
  await fan('/users/crit_rv/follow', 'PUT');
  const bookId = await newBook('Badge Test');
  const entry = (await crit('/logs', 'POST', { bookId, readOn: today(), review: 'Fine.', tags: [] })).body.entry;
  assert.equal((await fan('/feed')).body.items[0].user.role, 'critic');
  const c = (await crit(`/entries/${entry.id}/comments`, 'POST', { body: 'Thanks' })).body.comment;
  assert.equal(c.user.role, 'critic');
  assert.equal((await fan(`/entries/${entry.id}`)).body.comments[0].user.role, 'critic');
});

test('an older SQLite database is brought up to date', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'kniga-migrate-'));
  const path = join(dir, 'old.db');
  try {
    // users and notifications as they were before week 14
    const old = new DatabaseSync(path);
    old.exec(`
      CREATE TABLE users (
        id INTEGER PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
        password_hash TEXT NOT NULL, bio TEXT NOT NULL DEFAULT '', avatar_url TEXT,
        role TEXT NOT NULL DEFAULT 'reader' CHECK (role IN ('reader', 'critic', 'admin')),
        email_verified_at TEXT, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
      CREATE TABLE comments (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, target_type TEXT NOT NULL,
        target_id INTEGER NOT NULL, body TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT '');
      CREATE TABLE notifications (
        id INTEGER PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        actor_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        type TEXT NOT NULL CHECK (type IN ('follow', 'like', 'comment')),
        target_type TEXT, target_id INTEGER, comment_id INTEGER REFERENCES comments(id) ON DELETE CASCADE,
        read_at TEXT, created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
      INSERT INTO users (id, username, email, password_hash) VALUES (1, 'a', 'a@x.io', 'h'), (2, 'b', 'b@x.io', 'h');
      INSERT INTO notifications (user_id, actor_id, type) VALUES (1, 2, 'follow');
    `);
    old.close();

    const db = createSqliteDb(path);
    const user = await db.get('SELECT cover_url, is_patron FROM users WHERE id = 1');
    assert.deepEqual({ ...user }, { cover_url: null, is_patron: 0 });
    const kept = await db.all('SELECT type FROM notifications');
    assert.deepEqual(
      kept.map((n) => n.type),
      ['follow'],
    );
    await db.run(`INSERT INTO notifications (user_id, actor_id, type) VALUES (1, 2, 'critic_approved')`);
    await db.close();

    // a second start changes nothing
    const again = createSqliteDb(path);
    assert.equal(Number((await again.get('SELECT COUNT(*) AS n FROM notifications'))?.n), 2);
    await again.close();
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
