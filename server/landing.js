/** @import { Db, Row } from './types.js' */
import { Router } from 'express';
import { h } from './http.js';
import { inList, one } from './db/index.js';
import { FEATURED_TITLES } from './seed-books.js';
import { toBook } from './books.js';

// Public front page for visitors who aren't signed in (GET /api/landing): popular books, the newest reviews
// and a few totals. Only what anyone could already see once signed in, and never spoiler reviews.

const POPULAR = 12;
const REVIEWS = 6;
const EXCERPT = 280;

/** @param {string} text */
export const excerpt = (text) => {
  const t = text.trim().replace(/\s+/g, ' ');
  if (t.length <= EXCERPT) return t;
  const cut = t.slice(0, EXCERPT);
  const space = cut.lastIndexOf(' ');
  return (space > EXCERPT * 0.6 ? cut.slice(0, space) : cut).replace(/[\s.,;:!?-]+$/, '') + '…';
};

/** @param {Db} db */
export function landingRouter(db) {
  const r = Router();

  r.get(
    '/',
    h(async (_req, res) => {
      // Most-read books: how many different readers logged each one. Ties go to the newest activity.
      const popular = await db.all(
        `SELECT b.*, COUNT(DISTINCT e.user_id) AS readers, MAX(e.id) AS last_entry
         FROM log_entries e JOIN books b ON b.id = e.book_id
         GROUP BY b.id
         ORDER BY readers DESC, last_entry DESC
         LIMIT ?`,
        [POPULAR],
      );
      // A new site has few logs: fill the shelf from the catalog (featured titles first, then books with a
      // cover) so it never looks empty.
      if (popular.length < POPULAR) {
        const have = popular.map((b) => b.id);
        const extra = await db.all(
          `SELECT * FROM books ${have.length ? `WHERE id NOT IN (${inList(have)})` : ''}
           ORDER BY CASE WHEN title IN (${inList(FEATURED_TITLES)}) THEN 0 WHEN cover_url IS NOT NULL THEN 1 ELSE 2 END, id
           LIMIT ?`,
          [...have, ...FEATURED_TITLES, POPULAR - popular.length],
        );
        popular.push(...extra.map((b) => ({ ...b, readers: 0 })));
      }

      const reviews = await db.all(
        `SELECT e.id, e.rating, e.review_text, e.created_at, u.username, u.avatar_url, u.role,
                b.id AS b_id, b.title, b.author, b.cover_url, b.published_year
         FROM log_entries e
         JOIN users u ON u.id = e.user_id
         JOIN books b ON b.id = e.book_id
         WHERE e.review_text <> '' AND e.has_spoiler = 0
         ORDER BY e.created_at DESC, e.id DESC
         LIMIT ?`,
        [REVIEWS],
      );

      const totals = await one(
        db,
        `SELECT (SELECT COUNT(*) FROM users) AS readers,
                (SELECT COUNT(*) FROM log_entries) AS logs,
                (SELECT COUNT(*) FROM log_entries WHERE review_text <> '') AS reviews`,
        [],
      );

      res.json({
        popular: popular.map((b) => ({ ...toBook(b), readers: Number(b.readers) })),
        reviews: reviews.map((/** @type {Row} */ e) => ({
          id: e.id,
          rating: e.rating,
          excerpt: excerpt(e.review_text),
          createdAt: e.created_at,
          user: { username: e.username, avatarUrl: e.avatar_url, role: e.role },
          book: { id: e.b_id, title: e.title, author: e.author, coverUrl: e.cover_url, year: e.published_year },
        })),
        totals: { readers: Number(totals.readers), logs: Number(totals.logs), reviews: Number(totals.reviews) },
      });
    }),
  );

  return r;
}
