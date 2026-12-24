import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { useServer } from './harness.js';
import { cached } from '../open-library.js';
import { applyVercelDefaults } from '../config.js';
import { createPostgresDb } from '../db/postgres.js';

// Week 15 hardening: request log, comment limit, Open Library cache, and running on Vercel.

/** @type {any[]} */
const lines = [];
/** @type {string[]} */
const asked = [];
const srv = useServer({
  commentLimit: 3,
  log: (line) => void lines.push(JSON.parse(line)),
  openLibrary: async (db, q) => {
    asked.push(q);
    return db.all("SELECT * FROM books WHERE title = 'Dune'");
  },
});

test('comments are rate limited per reader, across reviews and lists', async () => {
  const ana = await srv.signup('ana');
  const bob = await srv.signup('bob');
  const list = (await ana('/lists', 'POST', { title: 'Mine' })).body.list;
  const log = await ana('/logs', 'POST', { bookId: 1, review: 'Good' });
  assert.equal(log.status, 201, JSON.stringify(log.body));
  const entry = log.body.entry;
  for (const path of [`/lists/${list.id}`, `/entries/${entry.id}`, `/entries/${entry.id}`])
    assert.equal((await bob(`${path}/comments`, 'POST', { body: 'Hi' })).status, 201);
  assert.equal((await bob(`/entries/${entry.id}/comments`, 'POST', { body: 'Hi' })).status, 429);
  assert.equal((await bob(`/lists/${list.id}/comments`, 'POST', { body: 'Hi' })).status, 429);
  assert.equal((await ana(`/lists/${list.id}/comments`, 'POST', { body: 'Hi' })).status, 201);
});

test("another reader's diary entry can't be edited or deleted", async () => {
  const cat = await srv.signup('cat');
  const eve = await srv.signup('eve');
  const { entry } = (await cat('/logs', 'POST', { bookId: 2, review: 'Mine' })).body;
  for (const method of ['PATCH', 'PUT', 'DELETE']) {
    const { status } = await eve(`/logs/${entry.id}`, method, { bookId: 2, review: 'Hacked' });
    assert.ok(status === 403 || status === 404, `${method} ${status}`);
  }
  assert.equal((await cat(`/entries/${entry.id}`)).body.entry.review, 'Mine');
});

test('confirmation emails can be asked for 5 times an hour', async () => {
  const api = await srv.signup('resender');
  for (let i = 0; i < 5; i++) assert.equal((await api('/auth/resend-verification', 'POST')).status, 200);
  assert.equal((await api('/auth/resend-verification', 'POST')).status, 429);
});

test('search: source=openlibrary asks Open Library even when the catalog has matches', async () => {
  const api = srv.client();
  assert.equal((await api('/books/search?q=dune')).body.source, 'catalog');
  assert.deepEqual(asked, []);
  const r = await api('/books/search?q=dune&source=openlibrary');
  assert.equal(r.body.source, 'openlibrary');
  assert.deepEqual(asked, ['dune']);
});

test('the request log has a line per request, without query strings', async () => {
  lines.length = 0;
  const res = await fetch(`${srv.base}/books/search?q=secret-words`);
  await res.json();
  await fetch(`${srv.base}/health`).then((r) => r.json());
  assert.equal(lines.length, 1);
  assert.equal(lines[0].path, '/api/books/search');
  assert.equal(lines[0].status, 200);
  assert.equal(lines[0].id, res.headers.get('x-request-id'));
  assert.doesNotMatch(JSON.stringify(lines), /secret-words/);
});

describe('cached()', () => {
  test('reuses answers until they expire, drops the oldest, and never keeps a failure', async () => {
    let time = 0;
    /** @type {string[]} */
    const calls = [];
    const find = cached(
      async (key) => {
        calls.push(key);
        if (key === 'bad') throw new Error('down');
        return key.toUpperCase();
      },
      { ttlMs: 100, max: 2, clock: () => time },
    );
    assert.deepEqual(await Promise.all([find('a'), find('a')]), ['A', 'A']);
    assert.deepEqual(calls, ['a']);
    time = 101;
    await find('a');
    assert.deepEqual(calls, ['a', 'a']);
    await find('b');
    await find('c'); // pushes 'a' out
    await find('a');
    assert.deepEqual(calls, ['a', 'a', 'b', 'c', 'a']);
    await assert.rejects(find('bad'));
    await assert.rejects(find('bad'));
    assert.equal(calls.filter((c) => c === 'bad').length, 2);
  });
});

describe('Vercel', () => {
  test('defaults come from Vercel, and settings made by hand win', () => {
    /** @type {NodeJS.ProcessEnv} */
    const env = { VERCEL_ENV: 'production', VERCEL_PROJECT_PRODUCTION_URL: 'kniga.example', VERCEL_URL: 'x.example' };
    applyVercelDefaults(env);
    assert.equal(env.APP_URL, 'https://kniga.example');
    assert.equal(env.DB_CLIENT, 'postgres');
    assert.equal(env.TRUST_PROXY, '1');
    const preview = { VERCEL_ENV: 'preview', VERCEL_URL: 'x.example', TRUST_PROXY: '2', APP_URL: undefined };
    applyVercelDefaults(preview);
    assert.equal(preview.APP_URL, 'https://x.example');
    assert.equal(preview.TRUST_PROXY, '2');
  });

  test('the schema is only applied when it changed', async () => {
    /** @type {string[]} */
    const sql = [];
    let version = '';
    const query = async (/** @type {string} */ text) => {
      sql.push(text);
      version = text.match(/COMMENT ON TABLE users IS '([^']+)'/)?.[1] ?? version;
      return { rows: [{ version }], rowCount: 1 };
    };
    const pool = /** @type {any} */ ({ query });
    await createPostgresDb(undefined, { pool });
    assert.equal(sql.length, 2);
    assert.match(sql[1] ?? '', /pg_advisory_xact_lock[\s\S]*CREATE TABLE IF NOT EXISTS users/);
    await createPostgresDb(undefined, { pool });
    assert.equal(sql.length, 3);
  });
});

test('every `npm run` command in the docs exists', () => {
  const { scripts } = JSON.parse(readFileSync('package.json', 'utf8'));
  for (const file of ['README.md', '.github/CONTRIBUTING.md', 'docs/DEPLOY.md', 'docs/TEST-CHECKLIST.md'])
    for (const [, name] of readFileSync(file, 'utf8').matchAll(/npm run ([a-z][\w:-]*)/g))
      assert.ok(name && scripts[name], `${file}: npm run ${name}`);
});
