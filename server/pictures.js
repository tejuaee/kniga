/** @import { Request, Response, NextFunction } from 'express' */
/** @import { Db } from './types.js' */
import express, { Router } from 'express';
import { now } from './db/index.js';
import { HttpError, h, parseId } from './http.js';
import { requireAuth, currentUser, toPublicUser } from './auth.js';

// Profile photo and Patron cover (week 14).
//
//   PUT    /api/account/avatar | /api/account/cover   body: the picture itself (image/jpeg, png or webp), ≤ 5 MB
//   DELETE /api/account/avatar | /api/account/cover
//   GET    /api/images/:userId/avatar | cover         the picture, cached for a year (the URL changes on upload)
//
// Pictures are stored in the user_images table so they survive restarts on hosts without a disk.
// Only Patrons can set a cover. Anyone can set a profile photo.

export const PICTURE_MAX_BYTES = 5 * 1024 * 1024;
export const PICTURE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const KINDS = /** @type {const} */ (['avatar', 'cover']);
/** @typedef {typeof KINDS[number]} Kind */

const COLUMN = { avatar: 'avatar_url', cover: 'cover_url' };

/**
 * What the file's first bytes say it is, or null if it isn't a picture we take.
 * The Content-Type header is only a claim; this is what's checked.
 * @param {Uint8Array} b
 */
export function sniffImage(b) {
  const at = (/** @type {number} */ i, /** @type {number[]} */ bytes) => bytes.every((x, j) => b[i + j] === x);
  if (at(0, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (at(0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (at(0, [0x52, 0x49, 0x46, 0x46]) && at(8, [0x57, 0x45, 0x42, 0x50])) return 'image/webp';
  return null;
}

/**
 * An error the picture editor shows under the picture.
 * @param {number} status
 * @param {string} message
 */
const pictureError = (status, message) => new HttpError(status, message, { image: message });

// Reads the body as bytes. Too-large uploads get a message the picture editor can show.
const readPicture = express.raw({ type: PICTURE_TYPES, limit: PICTURE_MAX_BYTES });
/**
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
function rawPicture(req, res, next) {
  readPicture(req, res, (/** @type {unknown} */ err) => {
    if (err && typeof err === 'object' && 'type' in err && err.type === 'entity.too.large')
      return next(pictureError(413, 'Pictures can be up to 5 MB.'));
    next(err);
  });
}

/**
 * Uploads take the picture itself as the body, so they're mounted before the API's JSON-only guard.
 * They're still safe from cross-site requests: an image/* content type needs a CORS preflight,
 * which this server never approves.
 * @param {Db} db
 */
export function pictureUploadsRouter(db) {
  const r = Router();

  for (const kind of KINDS) {
    r.put(
      `/account/${kind}`,
      requireAuth,
      rawPicture,
      h(async (req, res) => {
        const user = currentUser(res);
        if (kind === 'cover' && !user.patron) throw pictureError(403, 'Profile covers are for Patrons.');
        if (!Buffer.isBuffer(req.body)) throw pictureError(415, 'Send a JPEG, PNG or WebP picture.');
        if (!req.body.length) throw pictureError(400, 'Choose a picture first.');
        const mime = sniffImage(req.body);
        if (!mime) throw pictureError(415, "That file isn't a JPEG, PNG or WebP picture.");

        const stamp = now();
        const url = `/api/images/${user.id}/${kind}?v=${Date.parse(stamp).toString(36)}`;
        await db.transaction(async (tx) => {
          await tx.run(
            `INSERT INTO user_images (user_id, kind, mime, data, updated_at) VALUES (?, ?, ?, ?, ?)
             ON CONFLICT (user_id, kind) DO UPDATE SET mime = excluded.mime, data = excluded.data,
               updated_at = excluded.updated_at`,
            [user.id, kind, mime, req.body, stamp],
          );
          await tx.run(`UPDATE users SET ${COLUMN[kind]} = ? WHERE id = ?`, [url, user.id]);
        });
        res.json({ user: await freshUser(db, user.id) });
      }),
    );
  }

  // Serving a picture is public: avatars show next to reviews and comments everywhere.
  r.get(
    '/images/:userId/:kind',
    h(async (req, res) => {
      const userId = parseId(req.params.userId, 'Picture not found.');
      const kind = /** @type {Kind} */ (String(req.params.kind));
      if (!KINDS.includes(kind)) throw new HttpError(404, 'Picture not found.');
      const row = await db.get(
        `SELECT i.mime, i.data FROM user_images i JOIN users u ON u.id = i.user_id
         WHERE i.user_id = ? AND i.kind = ? AND (i.kind <> 'cover' OR u.is_patron = 1 OR u.patron_until > ?)`,
        [userId, kind, now()],
      );
      if (!row) throw new HttpError(404, 'Picture not found.');
      res.set({
        'Content-Type': row.mime,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'",
      });
      res.end(Buffer.from(row.data));
    }),
  );

  return r;
}

/**
 * DELETE /api/account/avatar | cover (JSON routes, behind the usual guard).
 * @param {Db} db
 */
export function pictureRemovalRouter(db) {
  const r = Router();
  for (const kind of KINDS) {
    r.delete(
      `/${kind}`,
      requireAuth,
      h(async (_req, res) => {
        const user = currentUser(res);
        await db.transaction(async (tx) => {
          await tx.run('DELETE FROM user_images WHERE user_id = ? AND kind = ?', [user.id, kind]);
          await tx.run(`UPDATE users SET ${COLUMN[kind]} = NULL WHERE id = ?`, [user.id]);
        });
        res.json({ user: await freshUser(db, user.id) });
      }),
    );
  }
  return r;
}

/**
 * @param {Db} db
 * @param {number} id
 */
async function freshUser(db, id) {
  const row = await db.get('SELECT * FROM users WHERE id = ?', [id]);
  if (!row) throw new HttpError(404, 'Account not found.');
  return toPublicUser(row);
}
