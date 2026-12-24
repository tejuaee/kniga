/** @import { Db, Row, SqlParam } from './types.js' */
import { Router } from 'express';
import { now, escapeLike, count, one } from './db/index.js';
import { HttpError, h, parseId, isId } from './http.js';
import { requireAdmin, currentUser, isPatron, endSessions, str } from './auth.js';
import { notify } from './social.js';
import { toBook, pageParam } from './books.js';
import { fillMonths, lastTwelveMonths } from './months.js';

// Admin page (/api/admin, week 14). Only users with role 'admin' get in; `npm run make-admin -- <username>`
// gives someone that role.
//
//   GET    /overview                                           totals, 12-month charts, top books and readers, income
//   GET    /critic-requests?status=pending|approved|rejected   requests with who sent them
//   POST   /critic-requests/:id/approve | /reject              decide; the reader gets a notification
//   GET    /comments?q=&before=                                newest comments, to find inappropriate ones
//   DELETE /comments/:id                                       remove any comment
//   GET    /users?q=                                           find readers
//   PUT    /users/:id/patron, DELETE /users/:id/patron         make someone a Patron, or stop
//   PUT    /users/:id/role                                     { role: reader | critic | admin }
//   PUT    /users/:id/suspension, DELETE …                     lock an account and log it out, or let it back in
//   GET    /reviews?q=&before=, DELETE /reviews/:id            newest reviews; remove one's text (the diary entry stays)
//   GET    /books?q=&page=, POST /books                        the catalog; add a book
//   PUT    /books/:id, DELETE /books/:id                       edit a book; delete one nobody has used

const STATUSES = ['pending', 'approved', 'rejected'];
const REQUEST_PAGE = 100;
const COMMENT_PAGE = 50;
const USER_PAGE = 30;
const BOOK_PAGE = 20;
const ROLES = ['reader', 'critic', 'admin'];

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
  patron: isPatron(u),
  /** End date of a bought membership; null when it was given by an admin or there is none. */
  patronUntil: !u.is_patron && isPatron(u) ? u.patron_until : null,
  suspended: Boolean(u.suspended_at),
  createdAt: u.created_at,
});

/**
 * The add / edit book form, checked and cleaned.
 * @param {Record<string, unknown>} body
 * @throws {HttpError} 400 with per-field messages
 */
export function validateBook(body) {
  /** @type {Record<string, string>} */
  const fields = {};
  const text = (/** @type {string} */ key) => str(body[key]).trim();
  /** An optional whole number: '' and null are "not given". */
  const whole = (/** @type {string} */ key, /** @type {number} */ min, /** @type {number} */ max) => {
    const raw = String(body[key] ?? '').trim();
    if (!raw) return null;
    const n = Number(raw);
    if (Number.isInteger(n) && n >= min && n <= max) return n;
    fields[key] = `Enter a whole number from ${min} to ${max}.`;
    return null;
  };

  const title = text('title');
  if (!title) fields.title = 'Enter the title.';
  else if (title.length > 300) fields.title = 'Use 300 characters or fewer.';
  const author = text('author');
  if (author.length > 200) fields.author = 'Use 200 characters or fewer.';
  const isbn = text('isbn').replace(/[-\s]/g, '').toUpperCase();
  if (isbn && !/^(\d{9}[\dX]|\d{13})$/.test(isbn)) fields.isbn = 'An ISBN has 10 or 13 digits.';
  const coverUrl = text('coverUrl');
  if (coverUrl && !(coverUrl.length <= 500 && coverUrl.startsWith('https://') && URL.canParse(coverUrl)))
    fields.coverUrl = 'Enter a link that starts with https://';
  const description = text('description');
  if (description.length > 2000) fields.description = 'Use 2000 characters or fewer.';
  const year = whole('year', 1, new Date().getFullYear() + 2);
  const pageCount = whole('pageCount', 1, 20000);

  if (Object.keys(fields).length) throw new HttpError(400, 'Please fix the highlighted fields.', fields);
  return {
    title,
    author,
    isbn: isbn || null,
    coverUrl: coverUrl || null,
    description: description || null,
    year,
    pageCount,
  };
}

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
      if (isId(before)) {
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
        // Stopping also ends a bought membership.
        await db.run(`UPDATE users SET is_patron = ?${value ? '' : ', patron_until = NULL'} WHERE id = ?`, [value, id]);
        const row = await db.get('SELECT * FROM users WHERE id = ?', [id]);
        if (!row) throw new HttpError(404, 'No reader with that id.');
        res.json({ user: toAdminUser(row) });
      }),
    );
  }

  /**
   * The member a role or suspension change is about. Never yourself, so there is always an admin left.
   * @param {unknown} idParam
   * @param {number} adminId
   */
  async function otherMember(idParam, adminId) {
    const id = parseId(idParam, 'No reader with that id.');
    if (id === adminId) throw new HttpError(409, "You can't do that to your own account.");
    const row = await db.get('SELECT * FROM users WHERE id = ?', [id]);
    if (!row) throw new HttpError(404, 'No reader with that id.');
    return row;
  }

  r.put(
    '/users/:id/role',
    h(async (req, res) => {
      const role = req.body?.role;
      if (!ROLES.includes(role)) throw new HttpError(400, 'Choose reader, critic or admin.');
      const member = await otherMember(req.params.id, currentUser(res).id);
      if (role === 'admin' && member.suspended_at) throw new HttpError(409, 'Lift the suspension first.');
      await db.run('UPDATE users SET role = ? WHERE id = ?', [role, member.id]);
      res.json({ user: toAdminUser({ ...member, role }) });
    }),
  );

  r.put(
    '/users/:id/suspension',
    h(async (req, res) => {
      const member = await otherMember(req.params.id, currentUser(res).id);
      if (member.role === 'admin') throw new HttpError(409, 'Take away their admin role first.');
      const suspended_at = now();
      await db.transaction(async (tx) => {
        await tx.run('UPDATE users SET suspended_at = ? WHERE id = ?', [suspended_at, member.id]);
        await endSessions(tx, member.id);
      });
      res.json({ user: toAdminUser({ ...member, suspended_at }) });
    }),
  );

  r.delete(
    '/users/:id/suspension',
    h(async (req, res) => {
      const member = await otherMember(req.params.id, currentUser(res).id);
      await db.run('UPDATE users SET suspended_at = NULL WHERE id = ?', [member.id]);
      res.json({ user: toAdminUser({ ...member, suspended_at: null }) });
    }),
  );

  // ---------- overview
  r.get(
    '/overview',
    h(async (_req, res) => {
      const weekAgo = new Date(Date.now() - 7 * 864e5).toISOString();
      const income = async (/** @type {0 | 1} */ test) =>
        count(db, `SELECT COALESCE(SUM(amount_cents), 0) AS n FROM payments WHERE status = 'paid' AND is_test = ?`, [
          test,
        ]);
      const months = lastTwelveMonths();
      /**
       * Rows per month.
       * @param {'users' | 'log_entries'} table
       * @param {string} date  the column (or expression) with the date
       */
      const perMonth = async (table, date) =>
        fillMonths(
          months,
          await db.all(
            `SELECT substr(${date}, 1, 7) AS month, COUNT(*) AS n FROM ${table}
             WHERE ${date} >= ? GROUP BY substr(${date}, 1, 7)`,
            [`${months[0]}-01`],
          ),
        );
      const topBooks = await db.all(
        `SELECT b.id, b.title, b.author, COUNT(*) AS n, AVG(e.rating) AS average
         FROM log_entries e JOIN books b ON b.id = e.book_id
         GROUP BY b.id, b.title, b.author ORDER BY COUNT(*) DESC, b.title LIMIT 5`,
      );
      const topReaders = await db.all(
        `SELECT u.username, COUNT(*) AS n FROM log_entries e JOIN users u ON u.id = e.user_id
         GROUP BY u.id, u.username ORDER BY COUNT(*) DESC, u.username LIMIT 5`,
      );
      const payments = await db.all(
        `SELECT p.id, p.plan, p.amount_cents, p.is_test, p.paid_at, u.username
         FROM payments p LEFT JOIN users u ON u.id = p.user_id
         WHERE p.status = 'paid' ORDER BY p.paid_at DESC, p.id DESC LIMIT 10`,
      );
      res.json({
        members: await count(db, 'SELECT COUNT(*) AS n FROM users'),
        newMembers: await count(db, 'SELECT COUNT(*) AS n FROM users WHERE created_at >= ?', [weekAgo]),
        patrons: await count(db, 'SELECT COUNT(*) AS n FROM users WHERE is_patron = 1 OR patron_until > ?', [now()]),
        books: await count(db, 'SELECT COUNT(*) AS n FROM books'),
        entries: await count(db, 'SELECT COUNT(*) AS n FROM log_entries'),
        newEntries: await count(db, 'SELECT COUNT(*) AS n FROM log_entries WHERE created_at >= ?', [weekAgo]),
        pendingCritics: await count(db, `SELECT COUNT(*) AS n FROM critic_requests WHERE status = 'pending'`),
        reviews: await count(db, `SELECT COUNT(*) AS n FROM log_entries WHERE review_text <> ''`),
        comments: await count(db, 'SELECT COUNT(*) AS n FROM comments'),
        lists: await count(db, 'SELECT COUNT(*) AS n FROM lists'),
        membersByMonth: await perMonth('users', 'created_at'),
        // by the day it was read, or the day it was added when the reader gave no date
        entriesByMonth: await perMonth('log_entries', 'COALESCE(read_on, created_at)'),
        topBooks: topBooks.map((b) => ({
          id: b.id,
          title: b.title,
          author: b.author,
          logs: Number(b.n),
          average: b.average,
        })),
        topReaders: topReaders.map((u) => ({ username: u.username, logs: Number(u.n) })),
        incomeCents: await income(0),
        testIncomeCents: await income(1),
        payments: payments.map((p) => ({
          id: p.id,
          username: p.username,
          plan: p.plan,
          amountCents: p.amount_cents,
          test: Boolean(p.is_test),
          paidAt: p.paid_at,
        })),
      });
    }),
  );

  // ---------- reviews. Same answer shape as /comments, so the page shows both the same way.
  r.get(
    '/reviews',
    h(async (req, res) => {
      const q = String(req.query.q ?? '')
        .trim()
        .slice(0, 100);
      const before = Number(req.query.before);
      const where = [`e.review_text <> ''`];
      /** @type {SqlParam[]} */
      const params = [];
      if (q) {
        const like = `%${escapeLike(q)}%`;
        where.push(`(lower(e.review_text) LIKE lower(?) ESCAPE '\\' OR lower(u.username) LIKE lower(?) ESCAPE '\\'
          OR lower(b.title) LIKE lower(?) ESCAPE '\\')`);
        params.push(like, like, like);
      }
      if (isId(before)) {
        where.push('e.id < ?');
        params.push(before);
      }
      const rows = await db.all(
        `SELECT e.id, e.review_text, e.created_at, u.username, u.avatar_url, u.role, b.title
         FROM log_entries e JOIN users u ON u.id = e.user_id JOIN books b ON b.id = e.book_id
         WHERE ${where.join(' AND ')} ORDER BY e.id DESC LIMIT ${COMMENT_PAGE + 1}`,
        params,
      );
      const reviews = rows.slice(0, COMMENT_PAGE).map((e) => ({
        id: e.id,
        body: e.review_text,
        createdAt: e.created_at,
        user: { username: e.username, avatarUrl: e.avatar_url, role: e.role },
        on: { type: 'entry', id: e.id, title: e.title },
      }));
      res.json({ reviews, nextBefore: rows.length > COMMENT_PAGE ? (reviews.at(-1)?.id ?? null) : null });
    }),
  );

  r.delete(
    '/reviews/:id',
    h(async (req, res) => {
      const id = parseId(req.params.id, 'Review not found.');
      const { changes } = await db.run(
        `UPDATE log_entries SET review_text = '', has_spoiler = 0, updated_at = ? WHERE id = ? AND review_text <> ''`,
        [now(), id],
      );
      if (!changes) throw new HttpError(404, 'Review not found.');
      res.json({ ok: true });
    }),
  );

  // ---------- books
  r.get(
    '/books',
    h(async (req, res) => {
      const q = String(req.query.q ?? '')
        .trim()
        .slice(0, 200);
      const page = pageParam(req.query.page);
      const like = `%${escapeLike(q)}%`;
      const rows = await db.all(
        `SELECT * FROM books
         ${q ? `WHERE lower(title) LIKE lower(?) ESCAPE '\\' OR lower(author) LIKE lower(?) ESCAPE '\\' OR isbn = ?` : ''}
         ORDER BY id DESC LIMIT ${BOOK_PAGE + 1} OFFSET ${(page - 1) * BOOK_PAGE}`,
        q ? [like, like, q.replace(/[-\s]/g, '')] : [],
      );
      res.json({ books: rows.slice(0, BOOK_PAGE).map(toBook), hasMore: rows.length > BOOK_PAGE });
    }),
  );

  /**
   * The same book twice would split its reviews and ratings.
   * @param {ReturnType<typeof validateBook>} b
   * @param {number} exceptId  the book being edited (0: a new one)
   */
  async function refuseDuplicate(b, exceptId) {
    if (b.isbn && (await db.get('SELECT 1 FROM books WHERE isbn = ? AND id <> ?', [b.isbn, exceptId])))
      throw new HttpError(409, 'Please fix the highlighted fields.', { isbn: 'A book with this ISBN already exists.' });
    const same = await db.get(
      'SELECT 1 FROM books WHERE lower(title) = lower(?) AND lower(author) = lower(?) AND id <> ?',
      [b.title, b.author, exceptId],
    );
    if (same)
      throw new HttpError(409, 'Please fix the highlighted fields.', {
        title: 'This book by this author is already in the catalog.',
      });
  }

  r.post(
    '/books',
    h(async (req, res) => {
      const b = validateBook(req.body ?? {});
      await refuseDuplicate(b, 0);
      const row = await one(
        db,
        `INSERT INTO books (title, author, cover_url, published_year, isbn, description, page_count)
         VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING *`,
        [b.title, b.author, b.coverUrl, b.year, b.isbn, b.description, b.pageCount],
      );
      res.status(201).json({ book: toBook(row) });
    }),
  );

  r.put(
    '/books/:id',
    h(async (req, res) => {
      const id = parseId(req.params.id, 'Book not found.');
      const b = validateBook(req.body ?? {});
      await refuseDuplicate(b, id);
      const row = await db.get(
        `UPDATE books SET title = ?, author = ?, cover_url = ?, published_year = ?, isbn = ?, description = ?,
           page_count = ? WHERE id = ? RETURNING *`,
        [b.title, b.author, b.coverUrl, b.year, b.isbn, b.description, b.pageCount, id],
      );
      if (!row) throw new HttpError(404, 'Book not found.');
      res.json({ book: toBook(row) });
    }),
  );

  // Deleting a book cascades into diaries, shelves and lists, so only an unused one can go.
  r.delete(
    '/books/:id',
    h(async (req, res) => {
      const id = parseId(req.params.id, 'Book not found.');
      const unused = ['log_entries', 'user_books', 'list_items', 'favorite_books']
        .map((t) => `NOT EXISTS (SELECT 1 FROM ${t} x WHERE x.book_id = books.id)`)
        .join(' AND ');
      const { changes } = await db.run(`DELETE FROM books WHERE id = ? AND ${unused}`, [id]);
      if (!changes) {
        if (!(await db.get('SELECT 1 FROM books WHERE id = ?', [id]))) throw new HttpError(404, 'Book not found.');
        throw new HttpError(
          409,
          "Readers have this book in their diaries or lists, so it can't be deleted. Edit it instead.",
        );
      }
      res.json({ ok: true });
    }),
  );

  return r;
}
