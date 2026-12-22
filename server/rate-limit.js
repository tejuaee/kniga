import { HttpError } from './http.js';

/** @typedef {ReturnType<typeof createLimiter>} Limiter */

/**
 * Small fixed-window limiter, in memory. Enough for a single server process.
 *
 * @param {number} max       attempts allowed per window
 * @param {number} windowMs  window length in milliseconds
 * @param {() => number} [clock]  injectable time source (tests)
 */
export function createLimiter(max, windowMs, clock = Date.now) {
  /** @type {Map<string, { count: number, resetAt: number }>} */
  const hits = new Map();
  return {
    /**
     * Records one attempt for `key`.
     * @param {string} key
     * @throws {HttpError} 429 once `key` is over the limit
     */
    check(key) {
      const now = clock();
      const hit = hits.get(key);
      if (!hit || hit.resetAt <= now) {
        hits.set(key, { count: 1, resetAt: now + windowMs });
        return;
      }
      hit.count += 1;
      if (hit.count > max) {
        const minutes = Math.ceil((hit.resetAt - now) / 60000);
        throw new HttpError(429, `Too many attempts. Try again in ${minutes} minute${minutes === 1 ? '' : 's'}.`);
      }
    },
    /** @param {string} key */
    reset(key) {
      hits.delete(key);
    },
  };
}
