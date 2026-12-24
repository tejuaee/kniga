// Backfill covers (and Open Library id / ISBN / page count) for catalog books that have no cover yet,
// e.g. the seed catalog. Uses the free Open Library API — no key needed.
//
//   npm run covers                 # books without a cover
//   npm run covers -- --all        # re-check every book
import { openDb } from '../db/index.js';
import { searchDocs, coverUrl, workId } from '../open-library.js';

const db = await openDb();
const all = process.argv.includes('--all');
const books = await db.all(`SELECT * FROM books ${all ? '' : 'WHERE cover_url IS NULL'} ORDER BY id`);

/**
 * @param {string} title
 * @param {string} author
 */
async function search(title, author) {
  /** @type {Record<string, string>} */
  const params = { title, limit: '5' };
  if (author && !['Various', 'Unknown'].includes(author)) params.author = author;
  const docs = await searchDocs(params, { timeoutMs: 10000 });
  return docs.find((d) => d.cover_i); // first hit that actually has a cover
}

/**
 * Title + author first; if the author spelling doesn't match Open Library's, retry by title alone.
 * One retry on network errors.
 * @param {string} title
 * @param {string} author
 */
async function lookup(title, author) {
  for (let attempt = 0; ; attempt++) {
    try {
      return (await search(title, author)) ?? (author ? await search(title, '') : undefined);
    } catch (err) {
      if (attempt >= 1) throw err;
      await new Promise((r) => setTimeout(r, 2000));
    }
  }
}

let found = 0;
console.log(`Looking up ${books.length} book(s) on Open Library…`);
for (const b of books) {
  try {
    const d = await lookup(b.title, b.author);
    if (!d?.cover_i || !d.key) {
      console.log(`  –  ${b.title}: no cover found`);
    } else {
      const olid = workId(d.key);
      // Another row may already own this Open Library work; then keep this row's id as it is.
      const taken = await db.get('SELECT id FROM books WHERE open_library_id = ? AND id <> ?', [olid, b.id]);
      await db.run(
        `UPDATE books SET cover_url = ?, open_library_id = COALESCE(?, open_library_id),
           isbn = COALESCE(isbn, ?), page_count = COALESCE(page_count, ?) WHERE id = ?`,
        [coverUrl(d.cover_i), taken ? null : olid, d.isbn?.[0] ?? null, d.number_of_pages_median ?? null, b.id],
      );
      found++;
      console.log(`  ✓  ${b.title}`);
    }
  } catch (err) {
    console.log(`  ✗  ${b.title}: ${err instanceof Error ? err.message : String(err)}`);
  }
  await new Promise((r) => setTimeout(r, 400)); // be polite to Open Library
}
console.log(`Done: ${found}/${books.length} covers added.`);
await db.close();
