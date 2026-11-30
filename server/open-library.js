/** @import { OpenLibraryDoc } from './types.js' */

/**
 * Thin client for Open Library's free search API (https://openlibrary.org/dev/docs/api/search).
 * The only module that talks to it, so the URL, User-Agent and timeouts live in one place.
 */

const SEARCH_URL = 'https://openlibrary.org/search.json';
const USER_AGENT = 'Kniga/0.1 (book diary app)';
export const SEARCH_FIELDS = 'key,title,author_name,first_publish_year,isbn,cover_i,number_of_pages_median';

/**
 * @param {Record<string, string>} params  query-string parameters, e.g. { q, limit }
 * @param {{ timeoutMs?: number, fetchImpl?: typeof fetch }} [options]
 * @returns {Promise<OpenLibraryDoc[]>}
 */
export async function searchDocs(params, { timeoutMs = 5000, fetchImpl = fetch } = {}) {
  const url = new URL(SEARCH_URL);
  for (const [k, v] of Object.entries({ fields: SEARCH_FIELDS, ...params })) url.searchParams.set(k, v);
  const res = await fetchImpl(url, { signal: AbortSignal.timeout(timeoutMs), headers: { 'User-Agent': USER_AGENT } });
  if (!res.ok) throw new Error(`Open Library responded ${res.status}`);
  const data = /** @type {{ docs?: unknown }} */ (await res.json());
  return Array.isArray(data.docs) ? data.docs : [];
}

/**
 * Medium-size cover image for an Open Library cover id.
 * @param {number | undefined} coverId
 */
export const coverUrl = (coverId) => (coverId ? `https://covers.openlibrary.org/b/id/${coverId}-M.jpg` : null);

/**
 * "OL123W" from "/works/OL123W".
 * @param {string} key
 */
export const workId = (key) => key.replace('/works/', '');
