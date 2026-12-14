/**
 * Deployment pieces: the email providers (with a fake fetch, no network), the proxy setting and the health check.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { pickTransport, sendWithResend, sendWithBrevo, parseAddress } from '../mailer.js';
import { trustProxy, createApp } from '../app.js';
import { createSqliteDb } from '../db/sqlite.js';

const mail = { to: 'reader@example.com', subject: 'Hello', text: 'Body text' };

/**
 * A fetch that records its calls and answers with `status`.
 * @param {number} [status]
 */
function fakeFetch(status = 200) {
  /** @type {{ url: string, init: RequestInit }[]} */
  const calls = [];
  const fn = /** @type {typeof fetch} */ (
    /** @type {unknown} */ (
      async (/** @type {string} */ url, /** @type {RequestInit} */ init) => {
        calls.push({ url, init });
        return new Response('provider says no', { status });
      }
    )
  );
  return { fn, calls };
}

describe('mailer', () => {
  test('picks the provider from whichever key is set', () => {
    assert.equal(pickTransport({}), undefined);
    assert.equal(pickTransport({ RESEND_API_KEY: 'k' }), sendWithResend);
    assert.equal(pickTransport({ BREVO_API_KEY: 'k' }), sendWithBrevo);
  });

  test('Resend gets the key, sender and message', async () => {
    const { fn, calls } = fakeFetch();
    await sendWithResend(mail, { RESEND_API_KEY: 're_123', MAIL_FROM: 'Kniga <hi@kniga.app>' }, fn);
    assert.equal(calls[0].url, 'https://api.resend.com/emails');
    assert.equal(/** @type {Record<string, string>} */ (calls[0].init.headers).Authorization, 'Bearer re_123');
    assert.deepEqual(JSON.parse(String(calls[0].init.body)), {
      from: 'Kniga <hi@kniga.app>',
      to: ['reader@example.com'],
      subject: 'Hello',
      text: 'Body text',
    });
  });

  test('Brevo gets the key and a split sender name and address', async () => {
    const { fn, calls } = fakeFetch();
    await sendWithBrevo(mail, { BREVO_API_KEY: 'xkeysib', MAIL_FROM: 'Kniga <me@gmail.com>' }, fn);
    assert.equal(calls[0].url, 'https://api.brevo.com/v3/smtp/email');
    assert.equal(/** @type {Record<string, string>} */ (calls[0].init.headers)['api-key'], 'xkeysib');
    const body = JSON.parse(String(calls[0].init.body));
    assert.deepEqual(body.sender, { name: 'Kniga', email: 'me@gmail.com' });
    assert.deepEqual(body.to, [{ email: 'reader@example.com' }]);
    assert.equal(body.textContent, 'Body text');
  });

  test('a provider error is thrown with its status', async () => {
    const { fn } = fakeFetch(401);
    await assert.rejects(sendWithResend(mail, { RESEND_API_KEY: 'bad', MAIL_FROM: 'a@b.c' }, fn), /401/);
  });

  test('a missing MAIL_FROM is reported, not sent', async () => {
    const { fn, calls } = fakeFetch();
    await assert.rejects(sendWithBrevo(mail, { BREVO_API_KEY: 'k' }, fn), /MAIL_FROM/);
    assert.equal(calls.length, 0);
  });

  test('parseAddress handles names, quotes and bare addresses', () => {
    assert.deepEqual(parseAddress('Kniga <hi@kniga.app>'), { name: 'Kniga', email: 'hi@kniga.app' });
    assert.deepEqual(parseAddress('"Kniga Team" <hi@kniga.app>'), { name: 'Kniga Team', email: 'hi@kniga.app' });
    assert.deepEqual(parseAddress(' hi@kniga.app '), { name: '', email: 'hi@kniga.app' });
  });
});

describe('trustProxy', () => {
  test('reads hop counts, booleans and names', () => {
    assert.equal(trustProxy(undefined), 'loopback');
    assert.equal(trustProxy('1'), 1);
    assert.equal(trustProxy('true'), true);
    assert.equal(trustProxy('false'), false);
    assert.equal(trustProxy('uniquelocal'), 'uniquelocal');
  });
});

test('GET /api/health answers when the database does', async () => {
  const db = createSqliteDb(':memory:');
  const server = createApp(db, { google: null }).listen(0);
  try {
    const { port } = /** @type {import('node:net').AddressInfo} */ (server.address());
    const res = await fetch(`http://localhost:${port}/api/health`);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
  } finally {
    server.close();
    await db.close?.();
  }
});
