import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useServer } from './harness.js';
import { sniffImage } from '../pictures.js';

const srv = useServer();

// Smallest files each format's sniffer accepts (only the first bytes are checked).
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 2, 3]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const WEBP = Buffer.from('RIFF\x10\x00\x00\x00WEBPVP8 ', 'latin1');

/**
 * A signed-up reader, with their session cookie for raw uploads.
 * @param {string} username
 */
async function reader(username) {
  const res = await fetch(`${srv.base}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, email: `${username}@example.com`, password: 'books4ever' }),
  });
  assert.equal(res.status, 201);
  const cookie = (res.headers.get('set-cookie') ?? '').split(';')[0] ?? '';
  const api = srv.client(cookie);
  /**
   * @param {string} path
   * @param {Uint8Array | string} body
   * @param {string} [type]
   */
  const upload = async (path, body, type = 'image/jpeg') => {
    const r = await fetch(srv.base + path, { method: 'PUT', headers: { 'Content-Type': type, cookie }, body });
    return { status: r.status, body: /** @type {any} */ (await r.json()) };
  };
  return { api, upload };
}

test('sniffImage tells pictures from other files', () => {
  assert.equal(sniffImage(JPEG), 'image/jpeg');
  assert.equal(sniffImage(PNG), 'image/png');
  assert.equal(sniffImage(WEBP), 'image/webp');
  assert.equal(sniffImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')), null);
  assert.equal(sniffImage(Buffer.from('GIF89a')), null);
  assert.equal(sniffImage(new Uint8Array()), null);
});

test('profile photo: upload, view, replace, remove', async () => {
  const { api, upload } = await reader('hal_pic');
  let r = await upload('/account/avatar', JPEG);
  assert.equal(r.status, 200);
  const url = r.body.user.avatarUrl;
  assert.match(url, /^\/api\/images\/\d+\/avatar\?v=/);
  assert.equal((await api('/auth/me')).body.user.avatarUrl, url);

  // anyone can see it, with the right type and a long cache (the URL changes on every upload)
  const img = await fetch(srv.base.replace('/api', '') + url);
  assert.equal(img.status, 200);
  assert.equal(img.headers.get('content-type'), 'image/jpeg');
  assert.match(img.headers.get('cache-control') ?? '', /immutable/);
  assert.equal(img.headers.get('x-content-type-options'), 'nosniff');
  assert.deepEqual(Buffer.from(await img.arrayBuffer()), JPEG);

  // the stored type comes from the bytes, not the header
  r = await upload('/account/avatar', PNG, 'image/jpeg');
  assert.equal(r.status, 200);
  const png = await fetch(srv.base.replace('/api', '') + r.body.user.avatarUrl);
  assert.equal(png.headers.get('content-type'), 'image/png');

  r = await api('/account/avatar', 'DELETE');
  assert.equal(r.body.user.avatarUrl, null);
  const id = (await api('/auth/me')).body.user.id;
  assert.equal((await fetch(`${srv.base}/images/${id}/avatar`)).status, 404);
  assert.equal((await fetch(`${srv.base}/images/${id}/banner`)).status, 404);
});

test('pictures: only real images up to 5 MB, only when signed in', async () => {
  const { upload } = await reader('ida_pic');
  let r = await upload('/account/avatar', Buffer.from('<svg onload="alert(1)"/>'), 'image/png');
  assert.equal(r.status, 415);
  assert.ok(r.body.fields.image);
  r = await upload('/account/avatar', 'hello', 'text/plain');
  assert.equal(r.status, 415);
  r = await upload('/account/avatar', Buffer.alloc(0));
  assert.equal(r.status, 400);
  const big = Buffer.concat([JPEG, Buffer.alloc(5 * 1024 * 1024)]);
  r = await upload('/account/avatar', big);
  assert.equal(r.status, 413);
  assert.equal(r.body.fields.image, 'Pictures can be up to 5 MB.');

  const anon = await fetch(`${srv.base}/account/avatar`, {
    method: 'PUT',
    headers: { 'Content-Type': 'image/jpeg' },
    body: JPEG,
  });
  assert.equal(anon.status, 401);
});

test('Patron cover: only Patrons can set one, and it shows on their profile', async () => {
  const { api, upload } = await reader('jo_pic');
  let r = await upload('/account/cover', JPEG);
  assert.equal(r.status, 403);
  assert.equal(r.body.fields.image, 'Profile covers are for Patrons.');

  const me = (await api('/auth/me')).body.user;
  await srv.db.run('UPDATE users SET is_patron = 1 WHERE id = ?', [me.id]);
  r = await upload('/account/cover', WEBP, 'image/webp');
  assert.equal(r.status, 200);
  const cover = r.body.user.coverUrl;
  assert.match(cover, /^\/api\/images\/\d+\/cover\?v=/);

  // others see it on the profile
  const { api: other } = await reader('kai_pic');
  let profile = (await other('/users/jo_pic')).body.user;
  assert.equal(profile.coverUrl, cover);
  assert.equal(profile.patron, true);
  assert.equal((await fetch(srv.base.replace('/api', '') + cover)).status, 200);

  // no longer a Patron: the cover is hidden (and kept, in case they come back)
  await srv.db.run('UPDATE users SET is_patron = 0 WHERE id = ?', [me.id]);
  profile = (await other('/users/jo_pic')).body.user;
  assert.equal(profile.coverUrl, null);
  assert.equal((await api('/auth/me')).body.user.coverUrl, null);
  assert.equal((await fetch(`${srv.base}/images/${me.id}/cover`)).status, 404);

  await srv.db.run('UPDATE users SET is_patron = 1 WHERE id = ?', [me.id]);
  assert.equal((await other('/users/jo_pic')).body.user.coverUrl, cover);
  r = await api('/account/cover', 'DELETE');
  assert.equal(r.body.user.coverUrl, null);
});

test('deleting an account deletes its pictures', async () => {
  const { api, upload } = await reader('lu_pic');
  await upload('/account/avatar', JPEG);
  const id = (await api('/auth/me')).body.user.id;
  await api('/account', 'DELETE', { confirm: 'lu_pic', currentPassword: 'books4ever' });
  const left = await srv.db.get('SELECT COUNT(*) AS n FROM user_images WHERE user_id = ?', [id]);
  assert.equal(Number(left?.n), 0);
});
