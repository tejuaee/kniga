/** @import { Db, Row, OpenLibrarySearch, AppOptions } from './types.js' */
import { Router } from 'express';
import { now, escapeLike, one, count } from './db/index.js';
import { HttpError, h, parseId } from './http.js';
import { requireAuth, currentUser } from './auth.js';
import { FEATURED_TITLES } from './seed-books.js';
import { listEntries } from './logs.js';
import { SELECT_ENTRY_WITH_USER, entriesWithSocial } from './social.js';
import { searchDocs, coverUrl, workId, cached } from './open-library.js';
import { createLimiter } from './rate-limit.js';

export const REVIEW_PAGE = 10;
export const SEARCH_PAGE = 20;

/**
 * ?page=N as a whole number from 1 to 1000 (anything else is page 1).
 * @param {unknown} value
 */
export const pageParam = (value) => Math.min(Math.max(1, Math.floor(Number(value)) || 1), 1000);

/**
 * Database row (snake_case) → API book (camelCase).
 * @param {Row} b
 */
export const toBook = (b) => ({
  id: b.id,
  title: b.title,
  author: b.author,
  coverUrl: b.cover_url,
  year: b.published_year,
  isbn: b.isbn,
  openLibraryId: b.open_library_id,
  description: b.description,
  pageCount: b.page_count,
});

const findDocs = cached((q) => searchDocs({ q, limit: '10' }));

/**
 * UC-02 alternative flow 2a: look the title up in Open Library and save hits into the catalog.
 * @type {OpenLibrarySearch}
 */
async function searchOpenLibrary(db, q) {
  const docs = (await findDocs(q.toLowerCase())).filter((d) => d.key && d.title);
  const saved = await Promise.all(
    docs.map(async (d) => {
      const olid = workId(d.key ?? '');
      await db.run(
        `INSERT INTO books (title, author, cover_url, published_year, isbn, open_library_id, page_count)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (open_library_id) DO NOTHING`,
        [
          d.title,
          d.author_name?.[0] ?? '',
          coverUrl(d.cover_i),
          d.first_publish_year ?? null,
          d.isbn?.[0] ?? null,
          olid,
          d.number_of_pages_median ?? null,
        ],
      );
      return db.get('SELECT * FROM books WHERE open_library_id = ?', [olid]);
    }),
  );
  return saved.filter((b) => b !== undefined);
}

/**
 * @param {Db} db
 * @param {number} userId
 * @param {number} bookId
 */
async function getStatus(db, userId, bookId) {
  return db.get('SELECT is_read, is_liked, want_to_read FROM user_books WHERE user_id = ? AND book_id = ?', [
    userId,
    bookId,
  ]);
}

/**
 * @param {Db} db
 * @param {AppOptions} [opts]
 */
export function booksRouter(db, opts = {}) {
  const r = Router();
  const olSearch = opts.openLibrary ?? searchOpenLibrary;
  const olLimiter = createLimiter(60, 10 * 60 * 1000); // lookups per visitor; catalog searches aren't limited

  // Login page shelf
  r.get(
    '/featured',
    h(async (_req, res) => {
      const rows = await db.all(
        `SELECT * FROM books WHERE title IN (${FEATURED_TITLES.map(() => '?').join(',')})`,
        FEATURED_TITLES,
      );
      rows.sort((a, b) => FEATURED_TITLES.indexOf(a.title) - FEATURED_TITLES.indexOf(b.title));
      res.json({ books: rows.map(toBook) });
    }),
  );

  // UC-02: search by title, author or ISBN. Catalog results come SEARCH_PAGE at a time (?page=2, 3, …).
  // Open Library is asked when the catalog has nothing, or with ?source=openlibrary ("not the book you meant?").
  r.get(
    '/search',
    h(async (req, res) => {
      const q = String(req.query.q ?? '')
        .trim()
        .slice(0, 200);
      const page = pageParam(req.query.page);
      if (q.length < 2) return void res.json({ results: [], source: 'catalog', hasMore: false });

      const like = `%${escapeLike(q)}%`;
      const askOpenLibrary = req.query.source === 'openlibrary';
      const catalog = askOpenLibrary
        ? []
        : await db.all(
            `SELECT * FROM books
         WHERE lower(title) LIKE lower(?) ESCAPE '\\' OR lower(author) LIKE lower(?) ESCAPE '\\' OR isbn = ?
         ORDER BY (lower(title) LIKE lower(?) ESCAPE '\\') DESC, title, id
         LIMIT ${SEARCH_PAGE + 1} OFFSET ${(page - 1) * SEARCH_PAGE}`,
            [like, like, q.replace(/[-\s]/g, ''), `${escapeLike(q)}%`],
          );
      if (catalog.length || (page > 1 && !askOpenLibrary))
        return void res.json({
          results: catalog.slice(0, SEARCH_PAGE).map(toBook),
          source: 'catalog',
          hasMore: catalog.length > SEARCH_PAGE,
        });

      olLimiter.check(req.ip ?? 'unknown');
      try {
        const found = await olSearch(db, q);
        res.json({ results: found.map(toBook), source: 'openlibrary', hasMore: false });
      } catch {
        // UC-02 2c: API down → show catalog results (none here) with a warning
        res.json({
          results: [],
          source: 'catalog',
          hasMore: false,
          warning:
            "Open Library isn't responding right now, so only Kniga's catalog was searched. Try again in a minute.",
        });
      }
    }),
  );

  // UC-03: book page data (+ the viewer's own status and diary entries)
  r.get(
    '/:id',
    h(async (req, res) => {
      const id = parseId(req.params.id, 'Book not found.');
      const book = await db.get('SELECT * FROM books WHERE id = ?', [id]);
      if (!book) throw new HttpError(404, 'Book not found.');

      // Reader average uses each reader's most recent rating (one active rating per user per book).
      // Verified critics and everyone else are also averaged separately.
      const stats = await one(
        db,
        `WITH latest AS (
           SELECT e.rating, e.user_id FROM log_entries e
           WHERE e.book_id = ? AND e.rating IS NOT NULL
             AND e.id = (SELECT e2.id FROM log_entries e2
                         WHERE e2.user_id = e.user_id AND e2.book_id = e.book_id AND e2.rating IS NOT NULL
                         ORDER BY COALESCE(e2.read_on, substr(e2.created_at, 1, 10)) DESC, e2.id DESC LIMIT 1)
         )
         SELECT COUNT(*) AS ratings, AVG(l.rating) AS average,
           SUM(CASE WHEN u.role = 'critic' THEN 1 ELSE 0 END) AS critic_ratings,
           AVG(CASE WHEN u.role = 'critic' THEN l.rating END) AS critic_average,
           SUM(CASE WHEN u.role = 'critic' THEN 0 ELSE 1 END) AS member_ratings,
           AVG(CASE WHEN u.role = 'critic' THEN NULL ELSE l.rating END) AS member_average
         FROM latest l JOIN users u ON u.id = l.user_id`,
        [id],
      );
      const readers = await count(db, 'SELECT COUNT(*) AS n FROM user_books WHERE book_id = ? AND is_read = 1', [id]);

      const user = res.locals.user;
      /** @type {null | Record<string, unknown>} */
      let me = null;
      if (user) {
        const status = await getStatus(db, user.id, id);
        const entries = await listEntries(db, user.id, { bookId: id });
        const rated = entries.find((e) => e.rating !== null);
        me = {
          read: Boolean(status?.is_read),
          liked: Boolean(status?.is_liked),
          wantToRead: Boolean(status?.want_to_read),
          rating: rated?.rating ?? null,
          entries,
        };
      }
      res.json({
        book: toBook(book),
        stats: {
          ratings: Number(stats.ratings),
          average: stats.average,
          readers,
          critics: { ratings: Number(stats.critic_ratings ?? 0), average: stats.critic_average },
          members: { ratings: Number(stats.member_ratings ?? 0), average: stats.member_average },
        },
        me,
      });
    }),
  );

  // Reviews of this book by everyone, a page at a time.
  //   ?sort=new      newest first (default)
  //   ?sort=popular  most liked first, newest first among equals
  //   ?page=1, 2, …  REVIEW_PAGE per page; `hasMore` says whether there's a next one
  r.get(
    '/:id/reviews',
    h(async (req, res) => {
      const id = parseId(req.params.id, 'Book not found.');
      if (!(await db.get('SELECT 1 FROM books WHERE id = ?', [id]))) throw new HttpError(404, 'Book not found.');
      const sort = req.query.sort === 'popular' ? 'popular' : 'new';
      const page = pageParam(req.query.page);
      const order =
        sort === 'popular'
          ? `ORDER BY (SELECT COUNT(*) FROM likes lk WHERE lk.target_type = 'entry' AND lk.target_id = e.id) DESC,
               e.id DESC`
          : 'ORDER BY e.id DESC';
      const rows = await db.all(
        `${SELECT_ENTRY_WITH_USER} WHERE e.book_id = ? AND e.review_text <> ''
         ${order} LIMIT ${REVIEW_PAGE + 1} OFFSET ${(page - 1) * REVIEW_PAGE}`,
        [id],
      );
      const total = await count(db, `SELECT COUNT(*) AS n FROM log_entries WHERE book_id = ? AND review_text <> ''`, [
        id,
      ]);
      const reviews = await entriesWithSocial(db, res.locals.user?.id ?? 0, rows.slice(0, REVIEW_PAGE));
      res.json({ reviews, sort, page, total, hasMore: rows.length > REVIEW_PAGE });
    }),
  );

  // UC-05 1a (Read without a diary entry), UC-08 (♥), UC-10 (Want to read)
  r.put(
    '/:id/status',
    requireAuth,
    h(async (req, res) => {
      const user = currentUser(res);
      const id = parseId(req.params.id, 'Book not found.');
      if (!(await db.get('SELECT 1 FROM books WHERE id = ?', [id]))) throw new HttpError(404, 'Book not found.');
      const body = req.body ?? {};
      const cur = (await getStatus(db, user.id, id)) ?? { is_read: 0, is_liked: 0, want_to_read: 0 };
      let { is_read, is_liked, want_to_read } = cur;

      if (typeof body.read === 'boolean') {
        if (!body.read) {
          const hasEntries = await db.get('SELECT 1 FROM log_entries WHERE user_id = ? AND book_id = ? LIMIT 1', [
            user.id,
            id,
          ]);
          if (hasEntries)
            throw new HttpError(409, 'This book is in your diary. Delete those entries to un-mark it as read.');
          is_liked = 0;
        }
        is_read = body.read ? 1 : 0;
      }
      if (typeof body.liked === 'boolean') {
        is_liked = body.liked ? 1 : 0;
        if (body.liked) is_read = 1; // ♥ includes "mark as read"
      }
      if (typeof body.wantToRead === 'boolean') want_to_read = body.wantToRead ? 1 : 0;
      if (is_read) want_to_read = 0; // reading a book removes it from Want to read (UC-10)

      await db.run(
        `INSERT INTO user_books (user_id, book_id, is_read, is_liked, want_to_read) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (user_id, book_id) DO UPDATE SET is_read = excluded.is_read, is_liked = excluded.is_liked,
           want_to_read = excluded.want_to_read, updated_at = ?`,
        [user.id, id, is_read, is_liked, want_to_read, now()],
      );
      res.json({ read: Boolean(is_read), liked: Boolean(is_liked), wantToRead: Boolean(want_to_read) });
    }),
  );

  return r;
}
