import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useServer } from './harness.js';
import { outbox } from '../mailer.js';

const srv = useServer();

test('settings need a signed-in user', async () => {
  const api = srv.client();
  assert.equal((await api('/account/password', 'PUT', {})).status, 401);
  assert.equal((await api('/account', 'DELETE', {})).status, 401);
});

test('change password: asks for the current one, checks the new one, logs out other sessions', async () => {
  const api = await srv.signup('ana_s');
  const laptop = srv.client();
  await laptop('/auth/login', 'POST', { identifier: 'ana_s', password: 'books4ever' });

  let r = await api('/account/password', 'PUT', { newPassword: 'fresh1234' });
  assert.equal(r.status, 400);
  assert.ok(r.body.fields.currentPassword, 'current password is required');

  r = await api('/account/password', 'PUT', { currentPassword: 'wrong1234', newPassword: 'fresh1234' });
  assert.equal(r.status, 400);
  assert.match(r.body.fields.currentPassword, /isn't your current password/);

  r = await api('/account/password', 'PUT', { currentPassword: 'books4ever', newPassword: 'short' });
  assert.equal(r.status, 400);
  assert.ok(r.body.fields.newPassword);

  r = await api('/account/password', 'PUT', { currentPassword: 'books4ever', newPassword: 'fresh1234' });
  assert.equal(r.status, 200);
  assert.equal((await api('/auth/me')).body.user.username, 'ana_s', 'this session stays');
  assert.equal((await laptop('/auth/me')).body.user, null, 'other sessions are logged out');

  const anon = srv.client();
  assert.equal((await anon('/auth/login', 'POST', { identifier: 'ana_s', password: 'books4ever' })).status, 401);
  assert.equal((await anon('/auth/login', 'POST', { identifier: 'ana_s', password: 'fresh1234' })).status, 200);
});

test('change email: needs the password, must be free, and has to be confirmed again', async () => {
  const api = await srv.signup('ben_s');
  await srv.signup('cat_s');
  const token = new URL(outbox.findLast((m) => m.to === 'ben_s@example.com')?.link ?? '').searchParams.get('token');
  await api('/auth/verify', 'POST', { token });
  assert.equal((await api('/auth/me')).body.user.emailVerified, true);

  let r = await api('/account/email', 'PUT', { email: 'ben.new@example.com', currentPassword: 'nope1234' });
  assert.equal(r.status, 400);
  r = await api('/account/email', 'PUT', { email: 'not-an-email', currentPassword: 'books4ever' });
  assert.equal(r.status, 400);
  assert.ok(r.body.fields.email);
  r = await api('/account/email', 'PUT', { email: 'CAT_S@example.com', currentPassword: 'books4ever' });
  assert.equal(r.status, 409);

  r = await api('/account/email', 'PUT', { email: 'Ben.New@example.com', currentPassword: 'books4ever' });
  assert.equal(r.status, 200);
  assert.equal(r.body.user.email, 'ben.new@example.com');
  assert.equal(r.body.user.emailVerified, false);
  assert.equal(outbox.at(-1)?.to, 'ben.new@example.com', 'a confirmation link goes to the new address');

  assert.equal(
    (await srv.client()('/auth/login', 'POST', { identifier: 'ben.new@example.com', password: 'books4ever' })).status,
    200,
  );
});

test('change username: validated, unique, and the profile moves with it', async () => {
  const api = await srv.signup('dan_s');
  await srv.signup('eve_s');

  assert.equal((await api('/account/username', 'PUT', { username: 'a b' })).status, 400);
  assert.equal((await api('/account/username', 'PUT', { username: 'EVE_S' })).status, 409);

  let r = await api('/account/username', 'PUT', { username: 'Dan_S' });
  assert.equal(r.status, 200, 'changing only the capitals is fine');
  r = await api('/account/username', 'PUT', { username: 'daniel_s' });
  assert.equal(r.body.user.username, 'daniel_s');
  assert.equal((await api('/users/daniel_s')).status, 200);
  assert.equal((await api('/users/dan_s')).status, 404);
});

test('delete account: confirm with username and password; everything goes, including others’ comments on it', async () => {
  const fay = await srv.signup('fay_s');
  const gus = await srv.signup('gus_s');
  const entry = (await fay('/logs', 'POST', { bookId: 1, rating: 4, review: 'Lovely' })).body.entry;
  await gus('/users/fay_s/follow', 'PUT');
  await gus(`/entries/${entry.id}/like`, 'PUT');
  await gus(`/entries/${entry.id}/comments`, 'POST', { body: 'Agreed!' });
  const list = (await fay('/lists', 'POST', { title: 'Faves', bookIds: [1] })).body.list;

  assert.equal((await fay('/account', 'DELETE', { confirm: 'someone', currentPassword: 'books4ever' })).status, 400);
  assert.equal((await fay('/account', 'DELETE', { confirm: 'fay_s', currentPassword: 'wrong1234' })).status, 400);

  const r = await fay('/account', 'DELETE', { confirm: 'FAY_S', currentPassword: 'books4ever' });
  assert.equal(r.status, 200);
  assert.equal((await fay('/auth/me')).body.user, null);
  assert.equal(
    (await srv.client()('/auth/login', 'POST', { identifier: 'fay_s', password: 'books4ever' })).status,
    401,
  );
  assert.equal((await gus('/users/fay_s')).status, 404);
  assert.equal((await gus(`/entries/${entry.id}`)).status, 404);
  assert.equal((await gus(`/lists/${list.id}`)).status, 404);
  const left = await srv.db.get(
    `SELECT (SELECT COUNT(*) FROM comments WHERE target_type = 'entry' AND target_id = ?) +
            (SELECT COUNT(*) FROM likes WHERE target_type = 'entry' AND target_id = ?) AS n`,
    [entry.id, entry.id],
  );
  assert.equal(Number(left?.n), 0, 'no orphaned likes or comments');
});

test('themes: Christmas is free for everyone', async () => {
  const api = await srv.signup('carol_s');
  assert.equal((await api('/auth/me')).body.user.christmasUnlocked, true);
  let r = await api('/account/theme', 'PUT', { theme: 'christmas' });
  assert.equal(r.status, 200);
  assert.equal(r.body.user.theme, 'christmas');
  assert.equal((await api('/account/christmas-mode/checkout', 'POST', {})).status, 409, 'nothing to buy');
  r = await api('/account/theme', 'PUT', { theme: 'dark' });
  assert.equal(r.body.user.theme, 'dark', 'one theme at a time');
});

test('CHRISTMAS_PAID: locked until a verified purchase, never unlocked by checkout alone', async (t) => {
  process.env.CHRISTMAS_PAID = 'true';
  t.after(() => delete process.env.CHRISTMAS_PAID);
  const api = await srv.signup('noel_s');
  let r = await api('/account/christmas-mode');
  assert.equal(r.status, 200);
  assert.deepEqual(
    { price: r.body.priceCents, unlocked: r.body.unlocked, enabled: r.body.enabled },
    { price: 100, unlocked: false, enabled: false },
  );
  assert.equal((await api('/account/theme', 'PUT', { theme: 'christmas' })).status, 403);
  r = await api('/account/christmas-mode/checkout', 'POST', {});
  assert.equal(r.status, 501, 'no payment provider: checkout refuses instead of pretending');
  const me = (await api('/auth/me')).body.user;
  assert.equal(me.christmasUnlocked, false);
  assert.equal(me.theme, 'light');
  assert.equal((await srv.client()('/account/christmas-mode')).status, 401);
});

test('themes: dark is free for everyone, saved on the account', async () => {
  const api = await srv.signup('ink_s');
  assert.equal((await api('/auth/me')).body.user.theme, 'light');
  assert.equal((await api('/account/theme', 'PUT', { theme: 'sepia' })).status, 400);
  let r = await api('/account/theme', 'PUT', { theme: 'dark' });
  assert.equal(r.status, 200);
  assert.equal(r.body.user.theme, 'dark');
  const phone = srv.client();
  await phone('/auth/login', 'POST', { identifier: 'ink_s', password: 'books4ever' });
  assert.equal((await phone('/auth/me')).body.user.theme, 'dark', 'follows the reader to other devices');
  r = await api('/account/theme', 'PUT', { theme: 'light' });
  assert.equal(r.body.user.theme, 'light');
});

test('CHRISTMAS_PAID: Christmas once unlocked server-side; switching away keeps it bought', async (t) => {
  process.env.CHRISTMAS_PAID = 'true';
  t.after(() => delete process.env.CHRISTMAS_PAID);
  const api = await srv.signup('holly_s');
  const { id } = (await api('/auth/me')).body.user;
  // What a verified payment webhook will do.
  await srv.db.run('UPDATE users SET christmas_unlocked_at = ? WHERE id = ?', [new Date().toISOString(), id]);
  let r = await api('/account/theme', 'PUT', { theme: 'christmas' });
  assert.equal(r.status, 200);
  assert.equal(r.body.user.theme, 'christmas');
  assert.equal((await api('/account/christmas-mode/checkout', 'POST', {})).status, 409, 'never charged twice');
  r = await api('/account/theme', 'PUT', { theme: 'dark' });
  assert.equal(r.body.user.theme, 'dark');
  assert.equal(r.body.user.christmasUnlocked, true);
  r = await api('/account/theme', 'PUT', { theme: 'christmas' });
  assert.equal(r.body.user.theme, 'christmas');
});
