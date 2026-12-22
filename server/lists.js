/** @import { Db, Queries, Row, PublicUser, SqlParam } from './types.js' */
import { Router } from 'express';
import { now, one, count, inList } from './db/index.js';
import { HttpError, h, parseId, isId } from './http.js';
import { requireAuth, currentUser } from './auth.js';
import { toBook } from './books.js';
import { socialFor, commentsOn, addComment, notify, unnotify } from './social.js';

// Lists: a reader's named, ordered collection of books.
// Anyone can read a public list; a private one (is_public = 0) is visible only to its owner (others get 404).
// Only the owner can change a list (others get 403).
// Anyone who can see a list can like it and comment on it; the owner is notified (social.js).

export const LIST_TITLE_MAX = 100;
export const LIST_DESCRIPTION_MAX = 2000;
export const LIST_BOOKS_MAX = 500;

/**
 * Validate title / description / isPublic. `partial` = PATCH: only check what was sent.
 * @param {Record<string, any>} body
 * @param {boolean} partial
 * @returns {{ title?: string, description?: string, isPublic?: boolean }}
 */
function validateList(body, partial) {
  /** @type {{ title?: string, description?: string, isPublic?: boolean }} */
  const out = {};
  /** @type {Record<string, string>} */
  const fields = {};
  if (!partial || body.title !== undefined) {
    const title = typeof body.title === 'string' ? body.title.trim() : '';
    if (!title) fields.title = 'Give the list a name.';
    else if (title.length > LIST_TITLE_MAX) fields.title = `Keep the name under ${LIST_TITLE_MAX} characters.`;
    out.title = title;
  }
  if (!partial || body.description !== undefined) {
    const description = typeof body.description === 'string' ? body.description.trim() : '';
    if (description.length > LIST_DESCRIPTION_MAX)
      fields.description = `Keep the description under ${LIST_DESCRIPTION_MAX} characters.`;
    out.description = description;
  }
  if (!partial || body.isPublic !== undefined) {
    out.isPublic = body.isPublic === undefined ? true : Boolean(body.isPublic);
  }
  if (Object.keys(fields).length) throw new HttpError(400, 'Please fix the highlighted fields.', fields);
  return out;
}

/**
 * A list of distinct positive integer book ids, or a 400.
 * @param {unknown} value
 * @param {string} [field]
 * @returns {number[]}
 */
function bookIdArray(value, field = 'bookIds') {
  if (value === undefined) return [];
  if (!Array.isArray(value) || !value.every((id) => isId(id)))
    throw new HttpError(400, 'Book ids must be a list of numbers.', { [field]: 'Invalid book ids.' });
  if (new Set(value).size !== value.length)
    throw new HttpError(400, 'A book can only be in a list once.', { [field]: 'Duplicate books.' });
  if (value.length > LIST_BOOKS_MAX)
    throw new HttpError(400, `A list can hold up to ${LIST_BOOKS_MAX} books.`, { [field]: 'Too many books.' });
  return value;
}

/**
 * @param {Db} db
 * @param {number[]} ids
 */
async function assertBooksExist(db, ids) {
  if (!ids.length) return;
  const n = await count(db, `SELECT COUNT(*) AS n FROM books WHERE id IN (${inList(ids)})`, ids);
  if (n !== ids.length) throw new HttpError(404, 'Book not found.');
}

/**
 * The list row with its owner, if the viewer may see it; otherwise 404.
 * @param {Db} db
 * @param {number} id
 * @param {PublicUser | undefined} viewer
 */
async function findVisibleList(db, id, viewer) {
  const row = await db.get(
    `SELECT l.*, u.username, u.avatar_url FROM lists l JOIN users u ON u.id = l.user_id WHERE l.id = ?`,
    [id],
  );
  if (!row || (!row.is_public && row.user_id !== viewer?.id)) throw new HttpError(404, 'List not found.');
  return row;
}

/**
 * Like findVisibleList, but only the owner may go on (403 for anyone else who can see it).
 * @param {Db} db
 * @param {number} id
 * @param {PublicUser} viewer
 */
async function findOwnList(db, id, viewer) {
  const row = await findVisibleList(db, id, viewer);
  if (row.user_id !== viewer.id) throw new HttpError(403, 'You can only change your own lists.');
  return row;
}

/**
 * @param {Row} row
 * @param {PublicUser | undefined} viewer
 */
const summary = (row, viewer) => ({
  id: row.id,
  title: row.title,
  description: row.description,
  isPublic: Boolean(row.is_public),
  isMine: row.user_id === viewer?.id,
  owner: { username: row.username, avatarUrl: row.avatar_url },
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

/**
 * Full list: summary + its books in order.
 * @param {Db} db
 * @param {Row} row
 * @param {PublicUser | undefined} viewer
 */
async function listDetail(db, row, viewer) {
  const books = await db.all(
    `SELECT b.* FROM list_items li JOIN books b ON b.id = li.book_id WHERE li.list_id = ? ORDER BY li.position`,
    [row.id],
  );
  return {
    ...summary(row, viewer),
    bookCount: books.length,
    books: books.map(toBook),
    social: await listSocial(db, row.id, viewer),
  };
}

/**
 * { likes, comments, likedByMe } for one list.
 * @param {Db} db
 * @param {number} id
 * @param {PublicUser | undefined} viewer
 */
async function listSocial(db, id, viewer) {
  const s = (await socialFor(db, viewer?.id ?? 0, [id], 'list')).get(id);
  return { likes: s?.likes ?? 0, comments: s?.comments ?? 0, likedByMe: s?.likedByMe ?? false };
}

/**
 * @param {Db} db
 * @param {number} id
 * @param {PublicUser | undefined} viewer
 */
async function reload(db, id, viewer) {
  return listDetail(db, await findVisibleList(db, id, viewer), viewer);
}

/**
 * @param {Queries} db
 * @param {number} id
 */
const touch = (db, id) => db.run('UPDATE lists SET updated_at = ? WHERE id = ?', [now(), id]);

/**
 * @param {Db} db
 * @param {import('./rate-limit.js').Limiter} commentLimiter
 */
export function listsRouter(db, commentLimiter) {
  const r = Router();

  // A reader's lists: ?user=<username>. The owner sees private ones too.
  // ?book=<id> adds hasBook to each list (for "Add to list" on a book page).
  r.get(
    '/',
    h(async (req, res) => {
      const viewer = currentUser(res);
      const username = String(req.query.user ?? '').trim();
      if (!username) throw new HttpError(400, 'Say whose lists to show (?user=).');
      const owner = await db.get('SELECT id FROM users WHERE lower(username) = lower(?)', [username]);
      if (!owner) throw new HttpError(404, 'Reader not found.');
      const mine = owner.id === viewer?.id;

      const rows = await db.all(
        `SELECT l.*, u.username, u.avatar_url,
                (SELECT COUNT(*) FROM list_items li WHERE li.list_id = l.id) AS book_count
         FROM lists l JOIN users u ON u.id = l.user_id
         WHERE l.user_id = ? ${mine ? '' : 'AND l.is_public = 1'}
         ORDER BY l.updated_at DESC, l.id DESC`,
        [owner.id],
      );

      // First 4 books per list, for a stacked cover preview.
      /** @type {Map<number, ReturnType<typeof toBook>[]>} */
      const preview = new Map(rows.map((l) => [l.id, []]));
      if (rows.length) {
        const items = await db.all(
          `SELECT li.list_id, b.* FROM list_items li JOIN books b ON b.id = li.book_id
           WHERE li.list_id IN (${inList(rows.map((l) => l.id))}) AND li.position <= 4
           ORDER BY li.list_id, li.position`,
          rows.map((l) => l.id),
        );
        for (const it of items) preview.get(it.list_id)?.push(toBook(it));
      }

      /** @type {Set<number> | null} */
      let holding = null;
      const bookId = Number(req.query.book);
      if (isId(bookId) && rows.length) {
        const hits = await db.all(
          `SELECT list_id FROM list_items WHERE book_id = ? AND list_id IN (${inList(rows.map((l) => l.id))})`,
          [bookId, ...rows.map((l) => l.id)],
        );
        holding = new Set(hits.map((x) => x.list_id));
      }

      res.json({
        lists: rows.map((row) => ({
          ...summary(row, viewer),
          bookCount: row.book_count,
          preview: preview.get(row.id),
          ...(holding ? { hasBook: holding.has(row.id) } : {}),
        })),
      });
    }),
  );

  r.post(
    '/',
    requireAuth,
    h(async (req, res) => {
      const user = currentUser(res);
      const fields = validateList(req.body, false);
      const bookIds = bookIdArray(req.body.bookIds);
      await assertBooksExist(db, bookIds);
      const id = await db.transaction(async (tx) => {
        const t = now();
        const { id } = await one(
          tx,
          `INSERT INTO lists (user_id, title, description, is_public, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?) RETURNING id`,
          [user.id, fields.title, fields.description, fields.isPublic ? 1 : 0, t, t],
        );
        for (const [i, bookId] of bookIds.entries()) {
          await tx.run('INSERT INTO list_items (list_id, book_id, position, added_at) VALUES (?, ?, ?, ?)', [
            id,
            bookId,
            i + 1,
            t,
          ]);
        }
        return id;
      });
      res.status(201).json({ list: await reload(db, id, user) });
    }),
  );

  r.get(
    '/:id',
    h(async (req, res) => {
      const viewer = currentUser(res);
      const row = await findVisibleList(db, parseId(req.params.id, 'List not found.'), viewer);
      res.json({
        list: await listDetail(db, row, viewer),
        comments: await commentsOn(db, 'list', row.id, viewer?.id, row.user_id),
      });
    }),
  );

  // Like a list, or take the like back. Liking twice changes nothing. Likes notify the owner.
  r.put(
    '/:id/like',
    requireAuth,
    h(async (req, res) => {
      const me = currentUser(res);
      const row = await findVisibleList(db, parseId(req.params.id, 'List not found.'), me);
      await db.transaction(async (tx) => {
        const { changes } = await tx.run(
          `INSERT INTO likes (user_id, target_type, target_id, created_at) VALUES (?, 'list', ?, ?) ON CONFLICT DO NOTHING`,
          [me.id, row.id, now()],
        );
        if (changes)
          await notify(tx, { to: row.user_id, actor: me.id, type: 'like', targetType: 'list', targetId: row.id });
      });
      res.json(await listSocial(db, row.id, me));
    }),
  );

  r.delete(
    '/:id/like',
    requireAuth,
    h(async (req, res) => {
      const me = currentUser(res);
      const row = await findVisibleList(db, parseId(req.params.id, 'List not found.'), me);
      await db.run(`DELETE FROM likes WHERE user_id = ? AND target_type = 'list' AND target_id = ?`, [me.id, row.id]);
      await unnotify(db, { to: row.user_id, actor: me.id, type: 'like', targetType: 'list', targetId: row.id });
      res.json(await listSocial(db, row.id, me));
    }),
  );

  // Comment on a list (delete with DELETE /api/comments/:id, in social.js)
  r.post(
    '/:id/comments',
    requireAuth,
    h(async (req, res) => {
      const me = currentUser(res);
      const row = await findVisibleList(db, parseId(req.params.id, 'List not found.'), me);
      commentLimiter.check(String(me.id));
      const comment = await addComment(db, me, { type: 'list', id: row.id, ownerId: row.user_id }, req.body?.body);
      res.status(201).json({ comment });
    }),
  );

  r.patch(
    '/:id',
    requireAuth,
    h(async (req, res) => {
      const user = currentUser(res);
      const row = await findOwnList(db, parseId(req.params.id, 'List not found.'), user);
      const f = validateList(req.body, true);
      await db.run('UPDATE lists SET title = ?, description = ?, is_public = ?, updated_at = ? WHERE id = ?', [
        f.title ?? row.title,
        f.description ?? row.description,
        f.isPublic === undefined ? row.is_public : f.isPublic ? 1 : 0,
        now(),
        row.id,
      ]);
      res.json({ list: await reload(db, row.id, user) });
    }),
  );

  r.delete(
    '/:id',
    requireAuth,
    h(async (req, res) => {
      const user = currentUser(res);
      const row = await findOwnList(db, parseId(req.params.id, 'List not found.'), user);
      await db.transaction(async (tx) => {
        // Likes, dislikes, comments and notifications point at lists by (target_type, target_id), with no foreign key.
        for (const table of ['likes', 'dislikes', 'comments', 'notifications']) {
          await tx.run(`DELETE FROM ${table} WHERE target_type = 'list' AND target_id = ?`, [row.id]);
        }
        await tx.run('DELETE FROM lists WHERE id = ?', [row.id]);
      });
      res.json({ ok: true });
    }),
  );

  // Add a book at the end.
  r.post(
    '/:id/items',
    requireAuth,
    h(async (req, res) => {
      const user = currentUser(res);
      const row = await findOwnList(db, parseId(req.params.id, 'List not found.'), user);
      const bookId = req.body.bookId;
      if (!isId(bookId)) throw new HttpError(400, 'Which book?', { bookId: 'Invalid book.' });
      await assertBooksExist(db, [bookId]);
      await db.transaction(async (tx) => {
        const exists = await tx.get('SELECT 1 AS x FROM list_items WHERE list_id = ? AND book_id = ?', [
          row.id,
          bookId,
        ]);
        if (exists) throw new HttpError(409, 'That book is already in this list.');
        const { n, last } = await one(
          tx,
          'SELECT COUNT(*) AS n, COALESCE(MAX(position), 0) AS last FROM list_items WHERE list_id = ?',
          [row.id],
        );
        if (n >= LIST_BOOKS_MAX) throw new HttpError(400, `A list can hold up to ${LIST_BOOKS_MAX} books.`);
        await tx.run('INSERT INTO list_items (list_id, book_id, position, added_at) VALUES (?, ?, ?, ?)', [
          row.id,
          bookId,
          last + 1,
          now(),
        ]);
        await touch(tx, row.id);
      });
      res.status(201).json({ list: await reload(db, row.id, user) });
    }),
  );

  // Remove a book; the rest close up the gap.
  r.delete(
    '/:id/items/:bookId',
    requireAuth,
    h(async (req, res) => {
      const user = currentUser(res);
      const row = await findOwnList(db, parseId(req.params.id, 'List not found.'), user);
      const bookId = parseId(req.params.bookId, "That book isn't in this list.");
      await db.transaction(async (tx) => {
        const item = await tx.get('SELECT position FROM list_items WHERE list_id = ? AND book_id = ?', [
          row.id,
          bookId,
        ]);
        if (!item) throw new HttpError(404, "That book isn't in this list.");
        await tx.run('DELETE FROM list_items WHERE list_id = ? AND book_id = ?', [row.id, bookId]);
        await tx.run('UPDATE list_items SET position = position - 1 WHERE list_id = ? AND position > ?', [
          row.id,
          item.position,
        ]);
        await touch(tx, row.id);
      });
      res.json({ list: await reload(db, row.id, user) });
    }),
  );

  // New order: bookIds must be exactly the books in the list, in the order wanted.
  r.put(
    '/:id/order',
    requireAuth,
    h(async (req, res) => {
      const user = currentUser(res);
      const row = await findOwnList(db, parseId(req.params.id, 'List not found.'), user);
      const bookIds = bookIdArray(req.body.bookIds);
      await db.transaction(async (tx) => {
        const current = await tx.all('SELECT book_id FROM list_items WHERE list_id = ?', [row.id]);
        const have = new Set(current.map((c) => c.book_id));
        if (bookIds.length !== have.size || !bookIds.every((id) => have.has(id)))
          throw new HttpError(400, 'Send every book in the list exactly once.', {
            bookIds: 'Does not match the list.',
          });
        for (const [i, bookId] of bookIds.entries()) {
          await tx.run('UPDATE list_items SET position = ? WHERE list_id = ? AND book_id = ?', [i + 1, row.id, bookId]);
        }
        await touch(tx, row.id);
      });
      res.json({ list: await reload(db, row.id, user) });
    }),
  );

  return r;
}
