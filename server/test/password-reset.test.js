import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useServer } from './harness.js';
import { outbox } from '../mailer.js';

const srv = useServer();

/** The token from the last reset email sent to `to`. */
function lastResetToken(/** @type {string} */ to) {
  const mail = outbox.findLast((m) => m.to === to && m.subject.includes('Reset'));
  assert.ok(mail?.link, `a reset email was sent to ${to}`);
  return new URL(mail.link).searchParams.get('token') ?? '';
}

test('forgot password: same answer for known and unknown emails; only real accounts get mail', async () => {
  await srv.signup('rosa_r');
  const api = srv.client();
  const before = outbox.length;

  const known = await api('/auth/forgot', 'POST', { email: 'ROSA_R@example.com' });
  const unknown = await api('/auth/forgot', 'POST', { email: 'nobody@example.com' });
  assert.equal(known.status, 200);
  assert.deepEqual(unknown.body, known.body, "don't reveal which emails have accounts");
  assert.equal(outbox.length, before + 1);
  assert.match(outbox.at(-1)?.link ?? '', /\/reset\?token=/);

  assert.equal((await api('/auth/forgot', 'POST', { email: 'not-an-email' })).status, 400);
});

test('reset password: changes the password, ends every session, and the link works once', async () => {
  const oldSession = await srv.signup('sam_r');
  const other = srv.client();
  assert.equal((await other('/auth/login', 'POST', { identifier: 'sam_r', password: 'books4ever' })).status, 200);

  await srv.client()('/auth/forgot', 'POST', { email: 'sam_r@example.com' });
  const token = lastResetToken('sam_r@example.com');
  const api = srv.client();

  // the new password must pass the sign-up rules
  const weak = await api('/auth/reset', 'POST', { token, password: 'short' });
  assert.equal(weak.status, 400);
  assert.ok(weak.body.fields.password);

  assert.equal((await api('/auth/reset', 'POST', { token, password: 'newpass123' })).status, 200);

  // both old sessions are gone
  assert.equal((await oldSession('/auth/me')).body.user, null);
  assert.equal((await other('/auth/me')).body.user, null);

  // old password no longer works, new one does
  assert.equal((await api('/auth/login', 'POST', { identifier: 'sam_r', password: 'books4ever' })).status, 401);
  const login = await api('/auth/login', 'POST', { identifier: 'sam_r', password: 'newpass123' });
  assert.equal(login.status, 200);
  assert.equal(login.body.user.emailVerified, true, 'opening the emailed link confirms the address');

  // single use
  assert.equal((await srv.client()('/auth/reset', 'POST', { token, password: 'another123' })).status, 400);
});

test('reset password: a newer link replaces the old one; expired and made-up links fail', async () => {
  await srv.signup('tia_r');
  const api = srv.client();

  await api('/auth/forgot', 'POST', { email: 'tia_r@example.com' });
  const first = lastResetToken('tia_r@example.com');
  await api('/auth/forgot', 'POST', { email: 'tia_r@example.com' });
  const second = lastResetToken('tia_r@example.com');
  assert.notEqual(first, second);
  assert.equal((await api('/auth/reset', 'POST', { token: first, password: 'newpass123' })).status, 400);

  // after an hour the link stops working
  await srv.db.run(`UPDATE password_resets SET expires_at = ?`, [new Date(Date.now() - 1000).toISOString()]);
  const expired = await api('/auth/reset', 'POST', { token: second, password: 'newpass123' });
  assert.equal(expired.status, 400);
  assert.match(expired.body.error, /invalid or has expired/);

  assert.equal((await api('/auth/reset', 'POST', { token: 'made-up', password: 'newpass123' })).status, 400);
});

test('forgot password is rate limited per email address', async () => {
  await srv.signup('uma_r');
  const api = srv.client();
  for (let i = 0; i < 3; i++)
    assert.equal((await api('/auth/forgot', 'POST', { email: 'uma_r@example.com' })).status, 200);
  const r = await api('/auth/forgot', 'POST', { email: 'uma_r@example.com' });
  assert.equal(r.status, 429);
  assert.match(r.body.error, /Too many attempts/);
});
