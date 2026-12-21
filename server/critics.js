/** @import { Db, Row } from './types.js' */
import { Router } from 'express';
import { now } from './db/index.js';
import { HttpError, h } from './http.js';
import { requireAuth, currentUser } from './auth.js';

// Critic verification requests (/api/critic-requests).
// A reader sends links to reviews they've published elsewhere and a short note; the request waits as
// 'pending' until an admin approves or rejects it. A reader can have one pending request at a time,
// and critics and admins don't need to ask.

export const CRITIC_LINKS_MAX = 5;
export const CRITIC_NOTE_MIN = 20;
export const CRITIC_NOTE_MAX = 2000;
const LINK_MAX = 500;

/**
 * @param {Record<string, unknown>} body
 * @returns {{ links: string[], note: string }}
 */
export function validateCriticRequest(body) {
  /** @type {Record<string, string>} */
  const fields = {};
  const raw = Array.isArray(body.links) ? body.links : [];
  const links = raw.map((l) => (typeof l === 'string' ? l.trim() : '')).filter(Boolean);
  if (!links.length) fields.links = 'Add at least one link to a review you wrote.';
  else if (links.length > CRITIC_LINKS_MAX) fields.links = `Add up to ${CRITIC_LINKS_MAX} links.`;
  else if (new Set(links).size !== links.length) fields.links = 'Each link only once, please.';
  else if (!links.every(isWebLink)) fields.links = 'Links must be full web addresses, starting with https://';

  const note = typeof body.note === 'string' ? body.note.trim() : '';
  if (note.length < CRITIC_NOTE_MIN)
    fields.note = `Tell us a little about your writing (at least ${CRITIC_NOTE_MIN} characters).`;
  else if (note.length > CRITIC_NOTE_MAX) fields.note = `Keep it under ${CRITIC_NOTE_MAX} characters.`;

  if (Object.keys(fields).length) throw new HttpError(400, 'Please fix the highlighted fields.', fields);
  return { links, note };
}

/** @param {string} s */
function isWebLink(s) {
  if (s.length > LINK_MAX) return false;
  try {
    const u = new URL(s);
    return (u.protocol === 'https:' || u.protocol === 'http:') && u.hostname.includes('.');
  } catch {
    return false;
  }
}

/** @param {Row} r */
const toRequest = (r) => ({
  id: r.id,
  links: /** @type {string[]} */ (JSON.parse(r.links)),
  note: r.note,
  status: r.status,
  createdAt: r.created_at,
  reviewedAt: r.reviewed_at,
});

/**
 * @param {Db} db
 */
export function criticsRouter(db) {
  const r = Router();
  r.use(requireAuth);

  /** @param {number} userId */
  const latest = async (userId) =>
    db.get('SELECT * FROM critic_requests WHERE user_id = ? ORDER BY id DESC LIMIT 1', [userId]);

  // My latest request (or null), and whether I can send a new one.
  r.get(
    '/mine',
    h(async (_req, res) => {
      const user = currentUser(res);
      const row = await latest(user.id);
      res.json({
        role: user.role,
        request: row ? toRequest(row) : null,
        canApply: user.role === 'reader' && row?.status !== 'pending',
      });
    }),
  );

  r.post(
    '/',
    h(async (req, res) => {
      const user = currentUser(res);
      if (user.role !== 'reader') throw new HttpError(409, "You're already verified.");
      const { links, note } = validateCriticRequest(req.body ?? {});
      if ((await latest(user.id))?.status === 'pending')
        throw new HttpError(409, 'You already have a request waiting for review.');
      const row = await db.get(
        `INSERT INTO critic_requests (user_id, links, note, status, created_at) VALUES (?, ?, ?, 'pending', ?) RETURNING *`,
        [user.id, JSON.stringify(links), note, now()],
      );
      if (!row) throw new Error('INSERT ... RETURNING returned no row');
      res.status(201).json({ request: toRequest(row) });
    }),
  );

  return r;
}
