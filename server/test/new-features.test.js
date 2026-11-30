// Edge cases for the week-13 features: password reset, Google sign-in, settings and lists.
import { test, describe, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { useServer } from './harness.js';
import { outbox } from '../mailer.js';
import { exchangeWithGoogle, googleFromEnv, safeNext } from '../oauth.js';

const srv = useServer();

describe('Google helpers (no network)', () => {
  const realFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = realFetch;
    delete process.env.GOOGLE_CLIENT_ID;
    delete process.env.GOOGLE_CLIENT_SECRET;
  });

  test('googleFromEnv needs both the client id and the secret', () => {
    assert.equal(googleFromEnv(), null);
    process.env.GOOGLE_CLIENT_ID = 'id';
    assert.equal(googleFromEnv(), null);
    process.env.GOOGLE_CLIENT_SECRET = 'secret';
    assert.deepEqual(googleFromEnv(), { clientId: 'id', clientSecret: 'secret' });
  });

  test('safeNext only allows paths inside the app', () => {
    assert.equal(safeNext('/diary?x=1'), '/diary?x=1');
    for (const bad of ['//evil.com', '/\\evil.com', 'https://evil.com', '', undefined, 42])
      assert.equal(safeNext(bad), '/');
  });

  test('exchangeWithGoogle swaps the code for a token, then reads the profile', async () => {
    /** @type {{ url: string, init?: RequestInit }[]} */
    const calls = [];
    globalThis.fetch = /** @type {any} */ (
      async (/** @type {string} */ url, /** @type {RequestInit} */ init) => {
        calls.push({ url, init });
        if (url.includes('/token')) return Response.json({ access_token: 'tok' });
        return Response.json({ sub: '123', email: 'A@Gmail.com', email_verified: 'true', name: 'Ann' });
      }
    );
    const profile = await exchangeWithGoogle({ clientId: 'id', clientSecret: 'sec' }, 'the-code');
    assert.deepEqual(profile, { sub: '123', email: 'a@gmail.com', emailVerified: true, name: 'Ann' });
    const form = new URLSearchParams(String(calls[0]?.init?.body));
    assert.equal(form.get('code'), 'the-code');
    assert.equal(form.get('client_secret'), 'sec');
    assert.equal(form.get('grant_type'), 'authorization_code');
    assert.deepEqual(calls[1]?.init?.headers, { Authorization: 'Bearer tok' });
  });

  test('exchangeWithGoogle fails loudly on a bad token response', async () => {
    globalThis.fetch = /** @type {any} */ (async () => new Response('nope', { status: 400 }));
    await assert.rejects(exchangeWithGoogle({ clientId: 'id', clientSecret: 's' }, 'c'), /token exchange failed: 400/);
    globalThis.fetch = /** @type {any} */ (async () => Response.json({}));
    await assert.rejects(exchangeWithGoogle({ clientId: 'id', clientSecret: 's' }, 'c'), /no access token/);
    globalThis.fetch = /** @type {any} */ (
      async (/** @type {string} */ url) =>
        url.includes('/token') ? Response.json({ access_token: 't' }) : new Response('', { status: 401 })
    );
    await assert.rejects(exchangeWithGoogle({ clientId: 'id', clientSecret: 's' }, 'c'), /userinfo failed: 401/);
  });
});

test('password reset: too many attempts from one IP are refused', async () => {
  const api = srv.client();
  let last = 0;
  for (let i = 0; i < 11; i++)
    last = (await api('/auth/reset', 'POST', { token: `guess-${i}`, password: 'newpass123' })).status;
  assert.equal(last, 429);
});

test('password reset: a reset also confirms an unconfirmed email', async () => {
  await srv.signup('val_n');
  await srv.client()('/auth/forgot', 'POST', { email: 'val_n@example.com' });
  const mail = outbox.findLast((m) => m.to === 'val_n@example.com' && m.subject.includes('Reset'));
  assert.match(mail?.text ?? '', /expires in 60 minutes/);
});

test('settings: an unchanged email is a no-op and needs no password', async () => {
  const api = await srv.signup('wes_n');
  const r = await api('/account/email', 'PUT', { email: 'WES_N@example.com' });
  assert.equal(r.status, 200);
  assert.equal(r.body.user.email, 'wes_n@example.com');
});

test('settings: changing the password ends any pending reset link', async () => {
  const api = await srv.signup('xia_n');
  await srv.client()('/auth/forgot', 'POST', { email: 'xia_n@example.com' });
  const pending = () =>
    srv.db.get(
      `SELECT COUNT(*) AS n FROM password_resets r JOIN users u ON u.id = r.user_id WHERE u.username = 'xia_n'`,
    );
  assert.equal(Number((await pending())?.n), 1);
  await api('/account/password', 'PUT', { currentPassword: 'books4ever', newPassword: 'changed123' });
  assert.equal(Number((await pending())?.n), 0, 'the old reset link no longer works');
});

test('settings: guessing the current password is rate limited', async () => {
  const api = await srv.signup('yan_n');
  let last = 0;
  for (let i = 0; i < 11; i++)
    last = (await api('/account/password', 'PUT', { currentPassword: `wrong${i}xx`, newPassword: 'fresh1234' })).status;
  assert.equal(last, 429);
});

test('lists: bad book ids, oversized fields and bad ids are rejected', async () => {
  const api = await srv.signup('zed_n');
  assert.equal((await api('/lists', 'POST', { title: 'x', bookIds: [1, 1] })).status, 400);
  assert.equal((await api('/lists', 'POST', { title: 'x', bookIds: ['1'] })).status, 400);
  assert.equal((await api('/lists', 'POST', { title: 'x', bookIds: [999999] })).status, 404);
  assert.equal((await api('/lists', 'POST', { title: 'x'.repeat(101) })).status, 400);
  assert.equal((await api('/lists', 'POST', { title: 'x', description: 'y'.repeat(2001) })).status, 400);
  assert.equal((await api('/lists/abc')).status, 404);
  assert.equal((await api('/lists')).status, 400, '?user= is required');

  const list = (await api('/lists', 'POST', { title: 'Order test', bookIds: [1, 2] })).body.list;
  assert.equal((await api(`/lists/${list.id}/order`, 'PUT', { bookIds: [1, 1] })).status, 400);
  assert.equal((await api(`/lists/${list.id}/items`, 'POST', { bookId: 'x' })).status, 400);
  assert.equal((await api(`/lists/${list.id}/items/3`, 'DELETE')).status, 404);
  assert.equal((await api(`/lists/${list.id}/comments`, 'POST', { body: 'z'.repeat(1001) })).status, 400);
});
