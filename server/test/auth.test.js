import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useServer } from './harness.js';
import { outbox } from '../mailer.js';

const srv = useServer({ devGuest: true });
const client = () => srv.client();

test('sign up validates fields', async () => {
  const api = client();
  const r = await api('/auth/register', 'POST', { username: 'a', email: 'nope', password: 'short' });
  assert.equal(r.status, 400);
  assert.ok(r.body.fields.username && r.body.fields.email && r.body.fields.password);

  const r2 = await api('/auth/register', 'POST', {
    username: 'reader1',
    email: 'r1@example.com',
    password: 'onlyletters',
  });
  assert.equal(r2.status, 400);
  assert.match(r2.body.fields.password, /letter and one number/);
});

test('sign up creates an account, logs in, sends a confirmation email', async () => {
  const api = client();
  const r = await api('/auth/register', 'POST', {
    username: 'Tsegts',
    email: 'Tsegts@Example.com',
    password: 'books4ever',
  });
  assert.equal(r.status, 201);
  assert.equal(r.body.user.email, 'tsegts@example.com');
  assert.equal(r.body.user.emailVerified, false);

  const me = await api('/auth/me');
  assert.equal(me.body.user.username, 'Tsegts');

  const mail = outbox.at(-1);
  assert.ok(mail?.link, 'a confirmation email was sent');
  assert.equal(mail.to, 'tsegts@example.com');
  const token = new URL(mail.link).searchParams.get('token');
  assert.equal((await api('/auth/verify', 'POST', { token })).status, 200);
  assert.equal((await api('/auth/me')).body.user.emailVerified, true);
  assert.equal((await api('/auth/verify', 'POST', { token })).status, 400, 'token is single-use');
});

test('duplicate username / email are rejected (UC-01 4a)', async () => {
  const api = client();
  const r = await api('/auth/register', 'POST', {
    username: 'tsegts',
    email: 'TSEGTS@example.com',
    password: 'books4ever',
  });
  assert.equal(r.status, 409);
  assert.ok(r.body.fields.username);
  assert.ok(r.body.fields.email);
});

test('log in by email or username; wrong password is a generic error; logout ends the session', async () => {
  const api = client();
  const bad = await api('/auth/login', 'POST', { identifier: 'tsegts', password: 'wrong-pass1' });
  assert.equal(bad.status, 401);
  assert.equal(bad.body.error, 'Incorrect email/username or password.');
  const unknown = await api('/auth/login', 'POST', { identifier: 'nobody', password: 'wrong-pass1' });
  assert.equal(unknown.body.error, bad.body.error, "don't reveal which accounts exist");

  assert.equal((await api('/auth/login', 'POST', { identifier: 'TSEGTS', password: 'books4ever' })).status, 200);
  assert.equal(
    (await api('/auth/login', 'POST', { identifier: 'tsegts@example.com', password: 'books4ever' })).status,
    200,
  );
  assert.ok((await api('/auth/me')).body.user);

  await api('/auth/logout', 'POST');
  assert.equal((await api('/auth/me')).body.user, null);
});

test('state-changing requests must be JSON (CSRF guard)', async () => {
  const res = await fetch(srv.base + '/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'identifier=tsegts&password=books4ever',
  });
  assert.equal(res.status, 415);
});

test('dev guest login signs into a reusable dummy account', async () => {
  const api = client();
  const r = await api('/auth/dev-guest', 'POST');
  assert.equal(r.status, 200);
  assert.equal(r.body.user.username, 'dev_guest');
  assert.equal(r.body.user.emailVerified, true);
  assert.equal(r.body.user.patron, true);
  assert.equal((await api('/auth/me')).body.user.username, 'dev_guest');

  const again = await client()('/auth/dev-guest', 'POST');
  assert.equal(again.body.user.id, r.body.user.id);
});

test('without Google settings, Google sign-in is switched off', async () => {
  assert.deepEqual((await client()('/auth/providers')).body, { google: false });
  const r = await fetch(srv.base + '/auth/google', { redirect: 'manual' });
  assert.equal(r.status, 302);
  assert.equal(r.headers.get('location'), '/login?error=google_unavailable');
});
