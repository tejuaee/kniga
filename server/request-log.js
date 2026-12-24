/** @import { RequestHandler } from 'express' */
import { randomUUID } from 'node:crypto';

/**
 * One JSON line per API request (week 15), so a problem on the live server can be found in the host's log:
 *
 *   {"time":"…","id":"1f0c…","method":"POST","path":"/api/logs","status":500,"ms":41,"user":7}
 *
 * The id is also sent as X-Request-Id and printed with the error (see http.js). Query strings, bodies, cookies and
 * email addresses are never logged. Health checks are left out.
 *
 * @param {(line: string) => void} [write]
 * @returns {RequestHandler}
 */
export function requestLog(write = console.log) {
  return (req, res, next) => {
    const id = randomUUID();
    const started = performance.now();
    const path = pathOf(req.originalUrl);
    res.locals.requestId = id;
    res.set('X-Request-Id', id);
    if (path === '/api/health') return next();
    res.on('finish', () => {
      write(
        JSON.stringify({
          time: new Date().toISOString(),
          id,
          method: req.method,
          path,
          status: res.statusCode,
          ms: Math.round(performance.now() - started),
          user: res.locals.user?.id ?? null,
        }),
      );
    });
    next();
  };
}

/**
 * A URL without its query string.
 * @param {string} url
 */
export const pathOf = (url) => url.split('?')[0] ?? url;
