// Week 14 (deployment): proxy settings, health check, real email, backup and restore.
import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { useServer } from './harness.js';
import { trustProxySetting, productionProblems } from '../config.js';
import { deliver, mailProviderFromEnv, parseAddress, send, toHtml, outbox } from '../mailer.js';
import { useSsl, createPostgresDb } from '../db/postgres.js';
import { openDb } from '../db/index.js';
import { dumpDb, restoreDb, TABLES } from '../db/backup.js';

const srv = useServer();
// Behind one proxy, with a sign-up limit of 1 per IP, so the limit shows which IP the server saw.
const proxied = useServer({ trustProxy: 1, signupLimit: 1 });

describe('deployment settings', () => {
  test('TRUST_PROXY is read as Express expects', () => {
    assert.equal(trustProxySetting(undefined), 'loopback');
    assert.equal(trustProxySetting(''), 'loopback');
    assert.equal(trustProxySetting('1'), 1);
    assert.equal(trustProxySetting('true'), true);
    assert.equal(trustProxySetting('false'), false);
    assert.equal(trustProxySetting('10.0.0.0/8, 127.0.0.1'), '10.0.0.0/8, 127.0.0.1');
  });

  test('production warnings name every missing setting, and none when all is set', () => {
    const bare = productionProblems({});
    assert.equal(bare.length, 4);
    assert.match(bare.join('\n'), /DB_CLIENT.*APP_URL.*TRUST_PROXY.*email provider/s);
    assert.match(productionProblems({ APP_URL: 'http://kniga.example' }).join(), /https/);
    assert.match(productionProblems({ RESEND_API_KEY: 'k' }).join(), /MAIL_FROM/);
    assert.deepEqual(
      productionProblems({
        DB_CLIENT: 'postgres',
        APP_URL: 'https://kniga.example',
        TRUST_PROXY: '1',
        BREVO_API_KEY: 'k',
        MAIL_FROM: 'Kniga <no-reply@kniga.example>',
      }),
      [],
    );
  });

  test('Postgres uses TLS except on this machine or when turned off', () => {
    assert.equal(useSsl('postgres://u:p@db.supabase.co:5432/k', undefined), true);
    assert.equal(useSsl('postgres://u:p@localhost:5432/k', undefined), false);
    assert.equal(useSsl('postgres://u:p@dpg-abc/k?sslmode=disable', undefined), false);
    assert.equal(useSsl('postgres://u:p@dpg-abc/k', 'false'), false);
    assert.equal(useSsl('postgres://u:p@localhost/k', 'true'), true);
  });

  test('GET /api/health answers without signing in', async () => {
    const res = await fetch(`${srv.base}/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await res.json(), { ok: true, database: 'sqlite' });
  });

  test('behind a trusted proxy, each visitor gets their own rate limit', async () => {
    /** @param {string} name  @param {string} ip */
    const register = (name, ip) =>
      fetch(`${proxied.base}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip },
        body: JSON.stringify({ username: name, email: `${name}@example.com`, password: 'books4ever' }),
      });
    assert.equal((await register('proxa', '203.0.113.1')).status, 201);
    assert.equal((await register('proxb', '203.0.113.2')).status, 201); // a different visitor
    assert.equal((await register('proxc', '203.0.113.1')).status, 429); // the first one again
  });
});

describe('email', () => {
  const resend = {
    name: /** @type {const} */ ('resend'),
    apiKey: 're_123',
    from: { name: 'Kniga', email: 'no-reply@kniga.example' },
  };
  const mail = {
    to: 'a@example.com',
    subject: 'Reset your Kniga password',
    text: 'Hi a,\n\nOpen:\nhttps://x/reset?t=1&u=2\n\nBye',
    link: 'https://x/reset?t=1&u=2',
  };

  /**
   * A fetch that records the request and answers with `status`.
   * @param {number} status
   */
  function fakeFetch(status = 200) {
    /** @type {{ url: string, init: RequestInit }[]} */
    const calls = [];
    const fetch = async (/** @type {string} */ url, /** @type {RequestInit} */ init) => {
      calls.push({ url, init });
      return new Response(status === 200 ? '{"id":"x"}' : '{"message":"domain not verified"}', { status });
    };
    return { fetch, calls };
  }

  test('MAIL_FROM is parsed with or without a display name', () => {
    assert.deepEqual(parseAddress('Kniga <no-reply@kniga.example>'), {
      name: 'Kniga',
      email: 'no-reply@kniga.example',
    });
    assert.deepEqual(parseAddress('"Kniga Books" <hi@k.mn>'), { name: 'Kniga Books', email: 'hi@k.mn' });
    assert.deepEqual(parseAddress('hi@k.mn'), { name: 'Kniga', email: 'hi@k.mn' });
    assert.equal(parseAddress('not an address'), null);
  });

  test('the provider comes from the environment; Resend wins if both keys are set', () => {
    assert.equal(mailProviderFromEnv({}), null);
    assert.equal(mailProviderFromEnv({ BREVO_API_KEY: 'b', MAIL_FROM: 'x@y.z' })?.name, 'brevo');
    assert.equal(mailProviderFromEnv({ BREVO_API_KEY: 'b', RESEND_API_KEY: 'r', MAIL_FROM: 'x@y.z' })?.name, 'resend');
    assert.throws(() => mailProviderFromEnv({ RESEND_API_KEY: 'r' }), /MAIL_FROM/);
  });

  test('Resend: one POST with text and HTML parts', async () => {
    const { fetch, calls } = fakeFetch();
    await deliver(resend, mail, fetch);
    assert.equal(calls.length, 1);
    assert.equal(calls[0]?.url, 'https://api.resend.com/emails');
    const headers = /** @type {Record<string, string>} */ (calls[0]?.init.headers);
    assert.equal(headers.Authorization, 'Bearer re_123');
    const body = JSON.parse(String(calls[0]?.init.body));
    assert.deepEqual(body.to, ['a@example.com']);
    assert.equal(body.from, 'Kniga <no-reply@kniga.example>');
    assert.equal(body.text, mail.text);
    assert.match(body.html, /href="https:\/\/x\/reset\?t=1&amp;u=2"/);
  });

  test('Brevo: its own URL, header and field names', async () => {
    const { fetch, calls } = fakeFetch();
    await deliver({ ...resend, name: 'brevo', apiKey: 'xkeysib' }, mail, fetch);
    assert.equal(calls[0]?.url, 'https://api.brevo.com/v3/smtp/email');
    const headers = /** @type {Record<string, string>} */ (calls[0]?.init.headers ?? {});
    assert.equal(headers['api-key'], 'xkeysib');
    const body = JSON.parse(String(calls[0]?.init.body));
    assert.deepEqual(body.sender, resend.from);
    assert.deepEqual(body.to, [{ email: 'a@example.com' }]);
    assert.equal(body.textContent, mail.text);
  });

  test('a provider error says why', async () => {
    await assert.rejects(deliver(resend, mail, fakeFetch(403).fetch), /HTTP 403: .*domain not verified/);
  });

  test('send() logs a failed delivery instead of throwing, and still keeps the mail', async (t) => {
    const errors = t.mock.method(console, 'error', () => {});
    const before = outbox.length;
    const env = { RESEND_API_KEY: 'r', MAIL_FROM: 'x@y.z' };
    await send(mail, { env, fetch: fakeFetch(500).fetch });
    await send(mail, { env: { RESEND_API_KEY: 'r' }, fetch: fakeFetch().fetch }); // no MAIL_FROM
    assert.equal(outbox.length, before + 2);
    assert.equal(errors.mock.callCount(), 2);
    assert.match(String(errors.mock.calls[0]?.arguments[0]), /failed \(resend\): HTTP 500/);
    assert.match(String(errors.mock.calls[1]?.arguments[0]), /MAIL_FROM/);
  });

  test('send() without a provider prints the mail', async (t) => {
    const logs = t.mock.method(console, 'log', () => {});
    await send(mail, { env: {} });
    assert.match(String(logs.mock.calls[0]?.arguments[0]), /Email to a@example\.com/);
  });

  test('the HTML part escapes what it shows', () => {
    const html = toHtml({ to: 'a@b.c', subject: 'Hi', text: 'Hi <script>alert(1)</script>' });
    assert.ok(!html.includes('<script>'));
    assert.match(html, /&lt;script&gt;/);
  });
});

describe('backup and restore', () => {
  test('lists every table, parents before children', () => {
    assert.equal(TABLES.length, 20);
    assert.ok(TABLES.indexOf('users') < TABLES.indexOf('log_entries'));
    assert.ok(TABLES.indexOf('comments') < TABLES.indexOf('notifications'));
    assert.equal(TABLES.at(-1), 'user_images');
  });

  test('a backup restores into an empty database exactly, pictures included', async () => {
    const api = await srv.signup('backupper');
    const book = await srv.db.get('SELECT id FROM books ORDER BY id LIMIT 1');
    const log = await api('/logs', 'POST', { bookId: book?.id, rating: 4.5, review: 'Kept safe', tags: ['backup'] });
    assert.equal(log.status, 201);
    const me = await srv.db.get('SELECT id FROM users WHERE username = ?', ['backupper']);
    const picture = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0, 1, 2, 255]);
    await srv.db.run('INSERT INTO user_images (user_id, kind, mime, data, updated_at) VALUES (?, ?, ?, ?, ?)', [
      me?.id,
      'avatar',
      'image/png',
      picture,
      '2026-12-14T00:00:00.000Z',
    ]);

    const backup = JSON.parse(JSON.stringify(await dumpDb(srv.db))); // as if written to a file and read back
    const copy = await openDb({ client: 'sqlite', path: ':memory:' });
    try {
      const counts = await restoreDb(copy, backup);
      assert.ok(counts.users && counts.users >= 1);
      for (const table of TABLES) {
        const order = table === 'user_images' ? 'user_id, kind' : '1';
        assert.deepEqual(
          await copy.all(`SELECT * FROM ${table} ORDER BY ${order}`),
          await srv.db.all(`SELECT * FROM ${table} ORDER BY ${order}`),
          table,
        );
      }
      const image = await copy.get('SELECT data FROM user_images WHERE user_id = ?', [me?.id]);
      assert.deepEqual(Buffer.from(image?.data), picture);
      // New rows still get fresh ids after a restore.
      const next = await copy.get('INSERT INTO tags (name) VALUES (?) RETURNING id', ['after-restore']);
      const max = await srv.db.get('SELECT MAX(id) AS id FROM tags');
      assert.ok(next?.id > max?.id);
    } finally {
      await copy.close();
    }
  });

  test('restore is all or nothing, and refuses files that are not backups', async () => {
    const db = await openDb({ client: 'sqlite', path: ':memory:' });
    try {
      const books = await db.all('SELECT * FROM books');
      await assert.rejects(restoreDb(db, { hello: 1 }), /not a Kniga backup/);
      await assert.rejects(restoreDb(db, { format: 'kniga-backup', version: 9, tables: {} }), /version 9/);
      await assert.rejects(
        restoreDb(db, { format: 'kniga-backup', version: 1, tables: { secrets: [] } }),
        /unknown table "secrets"/,
      );
      // The second user breaks a NOT NULL column, after the books were already deleted.
      const bad = {
        format: 'kniga-backup',
        version: 1,
        tables: {
          users: [
            { id: 1, username: 'a', email: 'a@x.y', password_hash: 'h' },
            { id: 2, username: null },
          ],
        },
      };
      await assert.rejects(restoreDb(db, bad));
      assert.deepEqual(await db.all('SELECT * FROM books'), books);
      assert.equal((await db.all('SELECT * FROM users')).length, 0);
    } finally {
      await db.close();
    }
  });

  test('on Postgres, restore moves each id counter past the restored rows', async () => {
    /** @type {string[]} */
    const sql = [];
    const query = async (/** @type {string} */ text) => {
      sql.push(text);
      return { rows: [], rowCount: 0 };
    };
    const pool = { query, connect: async () => ({ query, release() {} }), end: async () => {} };
    const db = await createPostgresDb(undefined, { pool: /** @type {any} */ (pool) });
    await restoreDb(db, {
      format: 'kniga-backup',
      version: 1,
      tables: { users: [{ id: 7, username: 'a', email: 'a@x.y', password_hash: 'h', bio: '' }] },
    });
    assert.ok(sql.includes('INSERT INTO users (id, username, email, password_hash, bio) VALUES ($1, $2, $3, $4, $5)'));
    assert.ok(sql.some((s) => s.includes(`setval(pg_get_serial_sequence('users', 'id')`)));
    assert.ok(sql.some((s) => s.includes(`setval(pg_get_serial_sequence('log_entries', 'id')`)));
    assert.ok(!sql.some((s) => s.includes(`pg_get_serial_sequence('sessions'`))); // no id column
    assert.equal(sql.at(-1), 'COMMIT');
  });
});
