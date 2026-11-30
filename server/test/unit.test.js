/**
 * Unit tests for pure helpers and adapters: no HTTP server, no network.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createLimiter } from '../rate-limit.js';
import { HttpError, parseId, errorHandler } from '../http.js';
import { escapeLike, one, count, inList } from '../db/index.js';
import { createSqliteDb } from '../db/sqlite.js';
import { createPostgresDb } from '../db/postgres.js';
import { hashPassword, verifyPassword, validateSignup, parseCookies, toPublicUser } from '../auth.js';
import { normalizeTag } from '../logs.js';
import { searchDocs, coverUrl, workId } from '../open-library.js';

/**
 * @param {() => unknown} fn
 * @param {number} status
 */
const throwsHttp = (fn, status) =>
  assert.throws(fn, (/** @type {unknown} */ err) => err instanceof HttpError && err.status === status);

describe('createLimiter', () => {
  test('allows `max` attempts per window, then answers 429 with minutes left', () => {
    const limiter = createLimiter(2, 10 * 60_000, () => 0);
    limiter.check('ip');
    limiter.check('ip');
    assert.throws(
      () => limiter.check('ip'),
      (/** @type {any} */ err) => err.status === 429 && /10 minutes/.test(err.message),
    );
    limiter.check('other-ip'); // keys are independent
  });

  test('the window resets after windowMs', () => {
    let now = 0;
    const limiter = createLimiter(1, 1000, () => now);
    limiter.check('k');
    throwsHttp(() => limiter.check('k'), 429);
    now = 1000;
    limiter.check('k');
  });

  test('reset() forgets a key (successful login clears failures)', () => {
    const limiter = createLimiter(1, 60_000);
    limiter.check('k');
    limiter.reset('k');
    limiter.check('k');
  });

  test('singular "minute" when under a minute is left', () => {
    const limiter = createLimiter(1, 30_000, () => 0);
    limiter.check('k');
    assert.throws(() => limiter.check('k'), /1 minute\./);
  });
});

describe('parseId', () => {
  test('accepts positive integers in any form a URL can carry', () => {
    assert.equal(parseId('42'), 42);
    assert.equal(parseId(7), 7);
  });
  for (const bad of ['0', '-1', '1.5', 'abc', '', '1e400', undefined, null, String(Number.MAX_SAFE_INTEGER + 2)]) {
    test(`rejects ${JSON.stringify(bad)} with a 404`, () => throwsHttp(() => parseId(bad, 'Book not found.'), 404));
  }
});

describe('errorHandler', () => {
  /** Minimal stand-in for an Express response. */
  const fakeRes = () => {
    const res = {
      statusCode: 0,
      /** @type {unknown} */ payload: undefined,
      /** @param {number} s */ status(s) {
        res.statusCode = s;
        return res;
      },
      /** @param {unknown} p */ json(p) {
        res.payload = p;
        return res;
      },
    };
    return res;
  };
  /** @param {unknown} err */
  const run = (err) => {
    const res = fakeRes();
    errorHandler(err, /** @type {any} */ ({}), /** @type {any} */ (res), () => {});
    return res;
  };

  test('HttpError → its status, message and field errors', () => {
    const res = run(new HttpError(400, 'Fix it.', { title: 'Required.' }));
    assert.equal(res.statusCode, 400);
    assert.deepEqual(res.payload, { error: 'Fix it.', fields: { title: 'Required.' } });
  });

  test('malformed JSON body → 400', () => {
    assert.equal(run(Object.assign(new SyntaxError('bad'), { type: 'entity.parse.failed' })).statusCode, 400);
  });

  test('express client errors (expose: true) keep their 4xx status', () => {
    const err = Object.assign(new Error('Unsupported charset'), { status: 415, expose: true });
    assert.equal(run(err).statusCode, 415);
  });

  test('anything else → 500 without leaking internals', (t) => {
    t.mock.method(console, 'error', () => {});
    const res = run(new Error('SQLITE_CONSTRAINT: secret table detail'));
    assert.equal(res.statusCode, 500);
    assert.doesNotMatch(JSON.stringify(res.payload), /SQLITE|secret/);
  });
});

describe('escapeLike', () => {
  test('escapes %, _ and the escape character itself', () => {
    assert.equal(escapeLike('50%_off\\'), '50\\%\\_off\\\\');
    assert.equal(escapeLike('plain'), 'plain');
  });
});

test('inList makes one placeholder per value', () => {
  assert.equal(inList([1, 2, 3]), '?,?,?');
  assert.equal(inList([]), '');
});

describe('SQLite adapter', () => {
  const fresh = () => createSqliteDb(':memory:');

  test('one() / count() return the row / number, and one() throws on no row', async () => {
    const db = fresh();
    assert.equal(await count(db, 'SELECT COUNT(*) AS n FROM users'), 0);
    assert.deepEqual({ ...(await one(db, 'SELECT 1 AS x')) }, { x: 1 });
    await assert.rejects(one(db, 'SELECT * FROM users WHERE id = ?', [1]), /returned no row/);
    await db.close();
  });

  test('transaction rolls back everything when the callback throws', async () => {
    const db = fresh();
    await assert.rejects(
      db.transaction(async (tx) => {
        await tx.run("INSERT INTO books (title, author) VALUES ('A', 'B')");
        throw new Error('boom');
      }),
      /boom/,
    );
    assert.equal(await count(db, 'SELECT COUNT(*) AS n FROM books'), 0);
    await db.close();
  });

  test('nested transactions join the outer one (inner rollback = outer rollback)', async () => {
    const db = fresh();
    await assert.rejects(
      db.transaction(async () => {
        await db.transaction(async (tx) => tx.run("INSERT INTO books (title, author) VALUES ('A', 'B')"));
        throw new Error('outer fails');
      }),
    );
    assert.equal(await count(db, 'SELECT COUNT(*) AS n FROM books'), 0);
    await db.close();
  });

  test('foreign keys are enforced', async () => {
    const db = fresh();
    await assert.rejects(
      db.run('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', ['t', 999, 'x']),
    );
    await db.close();
  });
});

describe('Postgres adapter (fake pool)', () => {
  /** Records every query; returns canned results. */
  function fakePool() {
    /** @type {{ sql: string, params?: unknown[] }[]} */
    const calls = [];
    const query = async (/** @type {string} */ sql, /** @type {unknown[]} */ params) => {
      calls.push({ sql, params });
      if (sql.includes('FAIL')) throw new Error('pg error');
      return { rows: [{ id: 1 }], rowCount: 3 };
    };
    let released = 0;
    const pool = {
      query,
      async connect() {
        return { query, release: () => void released++ };
      },
      async end() {},
    };
    return { pool, calls, released: () => released };
  }

  test('rewrites ? placeholders to $1, $2, … and maps results', async () => {
    const { pool, calls } = fakePool();
    const db = await createPostgresDb(undefined, { pool: /** @type {any} */ (pool) });
    assert.deepEqual(await db.get('SELECT * FROM t WHERE a = ? AND b = ?', [1, 2]), { id: 1 });
    assert.deepEqual(await db.run('DELETE FROM t'), { changes: 3 });
    assert.equal(calls.at(-2)?.sql, 'SELECT * FROM t WHERE a = $1 AND b = $2');
    assert.equal(db.client, 'postgres');
  });

  test('transaction: BEGIN/COMMIT on success, ROLLBACK on error, connection always released', async () => {
    const { pool, calls, released } = fakePool();
    const db = await createPostgresDb(undefined, { pool: /** @type {any} */ (pool) });
    await db.transaction((tx) => tx.run('UPDATE t SET a = ?', [1]));
    await assert.rejects(
      db.transaction((tx) => tx.run('FAIL')),
      /pg error/,
    );
    const verbs = calls.map((c) => c.sql).filter((s) => /^(BEGIN|COMMIT|ROLLBACK)$/.test(s));
    assert.deepEqual(verbs, ['BEGIN', 'COMMIT', 'BEGIN', 'ROLLBACK']);
    assert.equal(released(), 2);
  });

  test('without a pool or URL it explains what to set', async () => {
    await assert.rejects(createPostgresDb(undefined), /DATABASE_URL/);
  });
});

describe('passwords', () => {
  test('hash → verify round-trip; wrong password fails; hashes are salted', async () => {
    const a = await hashPassword('books4ever');
    const b = await hashPassword('books4ever');
    assert.notEqual(a, b);
    assert.match(a, /^scrypt\$16384\$8\$1\$/);
    assert.equal(await verifyPassword('books4ever', a), true);
    assert.equal(await verifyPassword('books4ever!', a), false);
  });

  test('NFKC-normalises so the same visible password always matches', async () => {
    const stored = await hashPassword('ﬁle1234'); // "ﬁ" ligature
    assert.equal(await verifyPassword('file1234', stored), true);
  });

  test('unknown or truncated hash formats are rejected, not thrown', async () => {
    assert.equal(await verifyPassword('x', 'bcrypt$whatever'), false);
    assert.equal(await verifyPassword('x', 'scrypt$1$2'), false);
  });
});

describe('validateSignup', () => {
  test('trims and lower-cases email, keeps username case', () => {
    assert.deepEqual(validateSignup({ username: ' Reader_1 ', email: ' A@B.CO ', password: 'abc12345' }), {
      username: 'Reader_1',
      email: 'a@b.co',
      password: 'abc12345',
    });
  });

  test('reports every bad field at once', () => {
    try {
      validateSignup({ username: 'x!', email: 'nope', password: 'short' });
      assert.fail('should throw');
    } catch (err) {
      assert.ok(err instanceof HttpError);
      assert.deepEqual(Object.keys(err.fields ?? {}).sort(), ['email', 'password', 'username']);
    }
  });

  test('password bounds: 8–128 chars with a letter and a digit', () => {
    const ok = { username: 'abc', email: 'a@b.co' };
    throwsHttp(() => validateSignup({ ...ok, password: 'a1'.repeat(65) }), 400);
    throwsHttp(() => validateSignup({ ...ok, password: '12345678' }), 400);
    validateSignup({ ...ok, password: 'a1234567' });
  });

  test('non-string inputs are treated as empty, not crashed on', () => {
    throwsHttp(() => validateSignup({ username: 123, email: {}, password: [] }), 400);
  });
});

describe('parseCookies', () => {
  test('parses, trims and decodes', () => {
    assert.deepEqual(parseCookies('a=1; kniga_session=x%2By ;b='), { a: '1', kniga_session: 'x+y', b: '' });
  });
  test('missing header and junk parts are fine', () => {
    assert.deepEqual(parseCookies(undefined), {});
    assert.deepEqual(parseCookies('novalue; ;'), {});
  });
  test('malformed %-encoding in one cookie does not throw or hide the others', () => {
    assert.deepEqual(parseCookies('bad=%E0%A4%A; kniga_session=ok'), { kniga_session: 'ok' });
  });
});

test('toPublicUser exposes camelCase fields and never the password hash', () => {
  const u = toPublicUser({
    id: 1,
    username: 'u',
    email: 'e',
    bio: null,
    avatar_url: null,
    role: 'reader',
    email_verified_at: null,
    created_at: 't',
    password_hash: 'scrypt$secret',
  });
  assert.equal(u.emailVerified, false);
  assert.ok(!JSON.stringify(u).includes('secret'));
});

test('normalizeTag lower-cases, trims and collapses whitespace', () => {
  assert.equal(normalizeTag('  Sci   FI\tClassics '), 'sci fi classics');
});

describe('Open Library client', () => {
  /** @param {unknown} json @param {number} [status] */
  const fakeFetch = (json, status = 200) => {
    /** @type {URL[]} */
    const urls = [];
    /** @type {typeof fetch} */
    const impl = async (input) => {
      urls.push(new URL(String(input)));
      return new Response(JSON.stringify(json), { status });
    };
    return { impl, urls };
  };

  test('sends the query plus our field list and returns docs', async () => {
    const { impl, urls } = fakeFetch({ docs: [{ key: '/works/OL1W', title: 'Dune' }] });
    const docs = await searchDocs({ q: 'dune', limit: '3' }, { fetchImpl: impl });
    assert.equal(docs[0]?.title, 'Dune');
    assert.equal(urls[0]?.searchParams.get('q'), 'dune');
    assert.match(urls[0]?.searchParams.get('fields') ?? '', /cover_i/);
  });

  test('non-2xx responses throw; a body without docs is an empty list', async () => {
    await assert.rejects(searchDocs({ q: 'x' }, { fetchImpl: fakeFetch({}, 503).impl }), /503/);
    assert.deepEqual(await searchDocs({ q: 'x' }, { fetchImpl: fakeFetch({ nope: 1 }).impl }), []);
  });

  test('coverUrl / workId helpers', () => {
    assert.equal(coverUrl(123), 'https://covers.openlibrary.org/b/id/123-M.jpg');
    assert.equal(coverUrl(undefined), null);
    assert.equal(workId('/works/OL45W'), 'OL45W');
  });
});
