import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useServer } from './harness.js';
import { userForGoogle } from '../oauth.js';

/** @type {Record<string, import('../types.js').GoogleProfile>} */
const PROFILES = {
  'code-new': { sub: 'g-100', email: 'new.reader@gmail.com', emailVerified: true, name: 'Nomin Bat' },
  'code-same-email': { sub: 'g-200', email: 'linda_o@example.com', emailVerified: true, name: 'Linda' },
  'code-unverified': { sub: 'g-300', email: 'shady@example.com', emailVerified: false, name: 'Shady' },
  'code-taken-name': { sub: 'g-400', email: 'other@gmail.com', emailVerified: true, name: 'Nomin Bat' },
};

const srv = useServer({
  google: {
    clientId: 'test-client',
    clientSecret: 'test-secret',
    exchange: async (code) => {
      const p = PROFILES[code];
      if (!p) throw new Error('bad code');
      return p;
    },
  },
});

/**
 * Runs the whole browser round trip: /google → (Google) → /google/callback?code=…
 * Returns where the app finally sends the browser, and a client signed in with the session it set (if any).
 * @param {string} code
 * @param {{ next?: string, state?: string }} [opts]
 */
async function googleSignIn(code, opts = {}) {
  const start = await fetch(`${srv.base}/auth/google${opts.next ? `?next=${encodeURIComponent(opts.next)}` : ''}`, {
    redirect: 'manual',
  });
  assert.equal(start.status, 302);
  const google = new URL(start.headers.get('location') ?? '');
  assert.equal(google.host, 'accounts.google.com');
  assert.equal(google.searchParams.get('client_id'), 'test-client');
  assert.match(google.searchParams.get('redirect_uri') ?? '', /\/api\/auth\/google\/callback$/);
  const stateCookie = (start.headers.getSetCookie().find((c) => c.startsWith('kniga_oauth=')) ?? '').split(';')[0];

  const state = opts.state ?? google.searchParams.get('state') ?? '';
  const back = await fetch(`${srv.base}/auth/google/callback?code=${code}&state=${encodeURIComponent(state)}`, {
    redirect: 'manual',
    headers: { cookie: stateCookie ?? '' },
  });
  assert.equal(back.status, 302);
  const session = back.headers.getSetCookie().find((c) => c.startsWith('kniga_session='));
  return {
    location: back.headers.get('location'),
    api: session ? srv.client(session.split(';')[0]) : null,
  };
}

test('the log-in page is told Google sign-in is available', async () => {
  assert.deepEqual((await srv.client()('/auth/providers')).body, { google: true });
});

test('Google: first sign-in creates an account; signing in again finds the same one', async () => {
  const first = await googleSignIn('code-new', { next: '/diary' });
  assert.equal(first.location, '/diary');
  assert.ok(first.api);
  const me = (await first.api('/auth/me')).body.user;
  assert.equal(me.email, 'new.reader@gmail.com');
  assert.equal(me.username, 'nomin_bat');
  assert.equal(me.emailVerified, true);

  const again = await googleSignIn('code-new');
  assert.equal(again.location, '/');
  assert.equal((await again.api?.('/auth/me'))?.body.user.id, me.id);

  // the new account has no password, so the password form can't get in
  const r = await srv.client()('/auth/login', 'POST', { identifier: 'nomin_bat', password: '' });
  assert.equal(r.status, 400);
});

test('Google: an existing account with the same email is linked, not duplicated', async () => {
  const pw = await srv.signup('linda_o');
  const mine = (await pw('/auth/me')).body.user;
  assert.equal(mine.emailVerified, false);

  const g = await googleSignIn('code-same-email');
  const me = (await g.api?.('/auth/me'))?.body.user;
  assert.equal(me.id, mine.id);
  assert.equal(me.emailVerified, true, 'Google vouches for the address');

  // the password still works too
  const login = await srv.client()('/auth/login', 'POST', { identifier: 'linda_o', password: 'books4ever' });
  assert.equal(login.status, 200);
});

test('Google: a taken username gets a number on the end', async () => {
  const g = await googleSignIn('code-taken-name');
  assert.equal((await g.api?.('/auth/me'))?.body.user.username, 'nomin_bat_2');
});

test('Google: refuses unverified emails, wrong state, and bad codes', async () => {
  const unverified = await googleSignIn('code-unverified');
  assert.equal(unverified.location, '/login?error=google_unverified');
  assert.equal(unverified.api, null);

  const forged = await googleSignIn('code-new', { state: 'not-the-state' });
  assert.equal(forged.location, '/login?error=google_state');
  assert.equal(forged.api, null);

  const bad = await googleSignIn('no-such-code');
  assert.equal(bad.location, '/login?error=google_failed');
});

test('Google: ?next= can only point inside the app', async () => {
  for (const next of ['//evil.example', 'https://evil.example', '/\\evil.example']) {
    assert.equal((await googleSignIn('code-new', { next })).location, '/');
  }
});

test('Google: an account without a password can set one in settings without a current password', async () => {
  const g = await googleSignIn('code-new');
  assert.ok(g.api);
  assert.equal((await g.api('/auth/me')).body.user.hasPassword, false);
  const r = await g.api('/account/password', 'PUT', { newPassword: 'mypass123' });
  assert.equal(r.status, 200);
  assert.equal(r.body.user.hasPassword, true);
  const login = await srv.client()('/auth/login', 'POST', {
    identifier: 'new.reader@gmail.com',
    password: 'mypass123',
  });
  assert.equal(login.status, 200);
});

test('Google: cancelling on Google’s page comes back with a clear error', async () => {
  const start = await fetch(`${srv.base}/auth/google`, { redirect: 'manual' });
  const state = new URL(start.headers.get('location') ?? '').searchParams.get('state');
  const cookie = (start.headers.getSetCookie()[0] ?? '').split(';')[0] ?? '';
  const back = await fetch(`${srv.base}/auth/google/callback?error=access_denied&state=${state}`, {
    redirect: 'manual',
    headers: { cookie },
  });
  assert.equal(back.headers.get('location'), '/login?error=google_cancelled');
  const noCookie = await fetch(`${srv.base}/auth/google/callback?code=code-new&state=${state}`, { redirect: 'manual' });
  assert.equal(noCookie.headers.get('location'), '/login?error=google_state', 'state must come with its cookie');
});

test('Google: a Google-only account can be deleted with just the username', async () => {
  const g = await googleSignIn('code-taken-name');
  assert.ok(g.api);
  const me = (await g.api('/auth/me')).body.user;
  if (me.hasPassword) return; // an earlier test may have set one
  assert.equal((await g.api('/account', 'DELETE', { confirm: me.username })).status, 200);
  assert.equal((await g.api('/auth/me')).body.user, null);
});

test('Google: creating an account only queries through its own transaction', async () => {
  let inTransaction = false;
  /** @type {any} */
  const tx = {
    get: async (/** @type {string} */ sql) => (sql.startsWith('INSERT') ? { id: 1 } : undefined),
    run: async () => ({ changes: 1 }),
  };
  /** @type {any} */
  const db = {
    get: async () => {
      assert.equal(inTransaction, false, 'queried outside the transaction');
    },
    transaction: async (/** @type {(q: any) => unknown} */ fn) => {
      inTransaction = true;
      return fn(tx);
    },
  };
  await userForGoogle(db, { sub: 'g-500', email: 'n@gmail.com', emailVerified: true, name: 'Nomin' });
});
