/** @import { Request, Response, NextFunction, ErrorRequestHandler } from 'express' */
import { pathOf } from './request-log.js';

/** An error with an HTTP status, safe to show to the client. `fields` maps form fields to messages. */
export class HttpError extends Error {
  /** @type {number} */
  status;
  /** @type {Record<string, string> | undefined} */
  fields;

  /**
   * @param {number} status
   * @param {string} message
   * @param {Record<string, string>} [fields]
   */
  constructor(status, message, fields) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.fields = fields;
  }
}

/**
 * True for a number that can be a row id: a positive integer that fits a Postgres INTEGER.
 * A bigger one can't match a row, and Postgres rejects the query (a 500) instead of finding nothing.
 * @param {unknown} value
 * @returns {value is number}
 */
export function isId(value) {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 && value <= 2147483647;
}

/**
 * A route id (`/books/:id`) as a positive integer. Anything else can't match a row, so it's a 404.
 * @param {unknown} value
 * @param {string} [notFound]  message for the 404
 */
export function parseId(value, notFound = 'Not found.') {
  const id = Number(value);
  if (!isId(id)) throw new HttpError(404, notFound);
  return id;
}

/**
 * @callback AsyncHandler
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 * @returns {unknown}
 */

/**
 * Express 4 doesn't catch rejected promises; forward them to the error handler.
 * @param {AsyncHandler} fn
 * @returns {(req: Request, res: Response, next: NextFunction) => void}
 */
export const h = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

/** @type {ErrorRequestHandler} */
export const errorHandler = (err, req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message, fields: err.fields });
    return;
  }
  if (err && typeof err === 'object' && 'type' in err && err.type === 'entity.parse.failed') {
    res.status(400).json({ error: 'Request body is not valid JSON.' });
    return;
  }
  if (err && typeof err === 'object' && 'type' in err && err.type === 'entity.too.large') {
    res.status(413).json({ error: 'Request body is too large.' });
    return;
  }
  // Other client errors raised by Express / body-parser (http-errors marks them `expose`).
  if (isExposedClientError(err)) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  // The id matches the request's line in the log (request-log.js).
  console.error(`❌ ${req.method} ${pathOf(req.originalUrl ?? '')} [${res.locals?.requestId ?? '-'}]`, err);
  res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
};

/**
 * @param {unknown} err
 * @returns {err is { status: number, message: string, expose: true }}
 */
function isExposedClientError(err) {
  if (!err || typeof err !== 'object') return false;
  const e = /** @type {Record<string, unknown>} */ (err);
  return e.expose === true && typeof e.status === 'number' && e.status >= 400 && e.status < 500;
}
