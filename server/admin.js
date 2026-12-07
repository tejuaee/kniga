/** @import { Db, Row, SqlParam } from './types.js' */
import { Router } from 'express';
import { now, escapeLike, count } from './db/index.js';
import { HttpError, h, parseId } from './http.js';
import { requireAdmin, currentUser } from './auth.js';
import { notify } from './social.js';

// Admin page (/api/admin, week 14). Only users with role 'admin' get in; `npm run make-admin -- <username>`
// gives someone that role.
//
//   GET    /critic-requests?status=pending|approved|rejected   requests with who sent them
//   POST   /critic-requests/:id/approve | /reject              decide; the reader gets a notification
//   GET    /comments?q=&before=                                newest comments, to find inappropriate ones
//   DELETE /comments/:id                                       remove any comment
//   GET    /users?q=                                           find readers
//   PUT    /users/:id/patron, DELETE /users/:id/patron         make someone a Patron, or stop

const STATUSES = ['pending', 'approved', 'rejected'];
const REQUEST_PAGE = 100;
const COMMENT_PAGE = 50;
const USER_PAGE = 30;

/** @param {Row} r */
const toRequest = (r) => ({
  id: r.id,
  user: { id: r.user_id, username: r.username, avatarUrl: r.avatar_url, role: r.role },
  links: /** @type {string[]} */ (JSON.parse(r.links)),
  note: r.note,
  status: r.status,
  createdAt: r.created_at,
  reviewedAt: r.reviewed_at,
});

/** @param {Row} u */
const toAdminUser = (u) => ({
  id: u.id,
  username: u.username,
  email: u.email,
  avatarUrl: u.avatar_url,
  role: u.role,
  patron: Boolean(u.is_patron),
  createdAt: u.created_at,
});

/**
 * @param {Db} db
 */
export function adminRouter(db) {
  const r = Router();
  r.use(requireAdmin);

  const SELECT_REQUEST = `SELECT cr.*, u.username, u.avatar_url, u.role FROM critic_requests cr
    JOIN users u ON u.id = cr.user_id`;

  r.get(
    '/critic-requests',
    h(async (req, res) => {
      const status = String(req.query.status ?? 'pending');
      if (!STATUSES.includes(status)) throw new HttpError(400, 'Unknown status.');
      // Waiting requests oldest first (first come, first served); decided ones newest first.
      const order = status === 'pending' ? 'cr.id' : 'cr.reviewed_at DESC, cr.id DESC';
      const rows = await db.all(`${SELECT_REQUEST} WHERE cr.status = ? ORDER BY ${order} LIMIT ${REQUEST_PAGE}`, [
        status,
      ]);
      const pending = await count(db, `SELECT COUNT(*) AS n FROM critic_requests WHERE status = 'pending'`);
      res.json({ requests: rows.map(toRequest), pending });
    }),
  );

  for (const [action, status] of /** @type {const} */ ([
    ['approve', 'approved'],
    ['reject', 'rejected'],
  ])) {
    r.post(
      `/critic-requests/:id/${action}`,
      h(async (req, res) => {
        const admin = currentUser(res);
        const id = parseId(req.params.id, 'Request not found.');
        const row = await db.transaction(async (tx) => {
          const { changes } = await tx.run(
            `UPDATE critic_requests SET status = ?, reviewed_at = ? WHERE id = ? AND status = 'pending'`,
            [status, now(), id],
          );
          const found = await tx.get(`${SELECT_REQUEST} WHERE cr.id = ?`, [id]);
          if (!found) throw new HttpError(404, 'Request not found.');
          if (!changes) throw new HttpError(409, `This request was already ${found.status}.`);
          // Admins stay admins; only readers become critics.
          if (status === 'approved')
            await tx.run(`UPDATE users SET role = 'critic' WHERE id = ? AND role = 'reader'`, [found.user_id]);
          await notify(tx, { to: found.user_id, actor: admin.id, type: `critic_${status}` });
          return tx.get(`${SELECT_REQUEST} WHERE cr.id = ?`, [id]);
        });
        res.json({ request: toRequest(/** @type {Row} */ (row)) });
      }),
    );
  }

  // Newest comments first, optionally only those containing some text. Page with ?before=<last id>.
  r.get(
    '/comments',
    h(async (req, res) => {
      const q = String(req.query.q ?? '')
        .trim()
        .slice(0, 100);
      const before = Number(req.query.before);
      const where = [];
      /** @type {SqlParam[]} */
      const params = [];
      if (q) {
        where.push(`(lower(c.body) LIKE lower(?) ESCAPE '\\' OR lower(u.username) LIKE lower(?) ESCAPE '\\')`);
        params.push(`%${escapeLike(q)}%`, `%${escapeLike(q)}%`);
      }
      if (Number.isSafeInteger(before) && before > 0) {
        where.push('c.id < ?');
        params.push(before);
      }
      const rows = await db.all(
        `SELECT c.id, c.body, c.created_at, c.target_type, c.target_id,
           u.username, u.avatar_url, u.role, b.title AS book_title, l.title AS list_title
         FROM comments c JOIN users u ON u.id = c.user_id
         LEFT JOIN log_entries e ON c.target_type = 'entry' AND e.id = c.target_id
         LEFT JOIN books b ON b.id = e.book_id
         LEFT JOIN lists l ON c.target_type = 'list' AND l.id = c.target_id
         ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
         ORDER BY c.id DESC LIMIT ${COMMENT_PAGE + 1}`,
        params,
      );
      const more = rows.length > COMMENT_PAGE;
      const comments = rows.slice(0, COMMENT_PAGE).map((c) => ({
        id: c.id,
        body: c.body,
        createdAt: c.created_at,
        user: { username: c.username, avatarUrl: c.avatar_url, role: c.role },
        on:
          c.target_type === 'entry'
            ? { type: 'entry', id: c.target_id, title: c.book_title }
            : { type: 'list', id: c.target_id, title: c.list_title },
      }));
      res.json({ comments, nextBefore: more ? (comments.at(-1)?.id ?? null) : null });
    }),
  );

  r.delete(
    '/comments/:id',
    h(async (req, res) => {
      const id = parseId(req.params.id, 'Comment not found.');
      const removed = await db.transaction(async (tx) => {
        await tx.run('DELETE FROM notifications WHERE comment_id = ?', [id]);
        return (await tx.run('DELETE FROM comments WHERE id = ?', [id])).changes;
      });
      if (!removed) throw new HttpError(404, 'Comment not found.');
      res.json({ ok: true });
    }),
  );

  r.get(
    '/users',
    h(async (req, res) => {
      const q = String(req.query.q ?? '')
        .trim()
        .slice(0, 100);
      const like = `%${escapeLike(q)}%`;
      const rows = await db.all(
        `SELECT * FROM users
         ${q ? `WHERE lower(username) LIKE lower(?) ESCAPE '\\' OR lower(email) LIKE lower(?) ESCAPE '\\'` : ''}
         ORDER BY ${q ? 'length(username), username' : 'id DESC'} LIMIT ${USER_PAGE}`,
        q ? [like, like] : [],
      );
      res.json({ users: rows.map(toAdminUser) });
    }),
  );

  for (const [method, value] of /** @type {const} */ ([
    ['put', 1],
    ['delete', 0],
  ])) {
    r[method](
      '/users/:id/patron',
      h(async (req, res) => {
        const id = parseId(req.params.id, 'No reader with that id.');
        await db.run('UPDATE users SET is_patron = ? WHERE id = ?', [value, id]);
        const row = await db.get('SELECT * FROM users WHERE id = ?', [id]);
        if (!row) throw new HttpError(404, 'No reader with that id.');
        res.json({ user: toAdminUser(row) });
      }),
    );
  }

  return r;
}
