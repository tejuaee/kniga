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
export async function searchDocs(params, { timeoutMs = 10_000, fetchImpl = fetch } = {}) {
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

/**
 * Remembers the answers of an async lookup for a while, so the same search isn't sent to Open Library again.
 * Requests that arrive while the first is still running share it. Failures aren't kept.
 * @template T
 * @param {(key: string) => Promise<T>} lookup
 * @param {{ ttlMs?: number, max?: number, clock?: () => number }} [options]
 * @returns {(key: string) => Promise<T>}
 */
export function cached(lookup, { ttlMs = 60 * 60 * 1000, max = 500, clock = Date.now } = {}) {
  /** @type {Map<string, { value: Promise<T>, expires: number }>} */
  const entries = new Map();
  return (key) => {
    const hit = entries.get(key);
    if (hit && hit.expires > clock()) return hit.value;
    entries.delete(key);
    const oldest = entries.keys().next().value;
    if (entries.size >= max && oldest !== undefined) entries.delete(oldest);
    const value = lookup(key);
    entries.set(key, { value, expires: clock() + ttlMs });
    value.catch(() => {
      if (entries.get(key)?.value === value) entries.delete(key);
    });
    return value;
  };
}
