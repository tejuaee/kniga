/** @import { Request, Response, NextFunction } from 'express' */
/** @import { Db, AppOptions } from './types.js' */
import express from 'express';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { HttpError, errorHandler } from './http.js';
import { authRouter, loadUser } from './auth.js';
import { booksRouter } from './books.js';
import { logsRouter } from './logs.js';
import { usersRouter } from './users.js';
import { socialRouter } from './social.js';
import { listsRouter } from './lists.js';
import { oauthRouter, googleFromEnv } from './oauth.js';
import { accountRouter } from './account.js';
import { criticsRouter } from './critics.js';
import { landingRouter } from './landing.js';
import { adminRouter } from './admin.js';
import { pictureUploadsRouter, pictureRemovalRouter } from './pictures.js';

/**
 * CSRF guard: session cookies are SameSite=Lax, and every state-changing API call must be JSON.
 * Browsers can't send a cross-site `application/json` request without a CORS preflight,
 * which this server never approves.
 *
 * @param {Request} req
 * @param {Response} _res
 * @param {NextFunction} next
 */
function requireJson(req, _res, next) {
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !req.is('application/json')) {
    return next(new HttpError(415, 'Send requests as JSON.'));
  }
  next();
}

/**
 * Builds the Express app. No I/O happens here, so tests can create one per database.
 * @param {Db} db
 * @param {AppOptions} [opts]
 */
export function createApp(db, opts = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 'loopback');

  const api = express.Router();
  api.use(loadUser(db));
  // Picture uploads send the image itself, not JSON, so they come before the JSON-only guard (see pictures.js).
  api.use(pictureUploadsRouter(db));
  api.use(requireJson);
  // Postgres can't store a null character (SQLite can): strip it from bodies, refuse it in URLs.
  api.use((req, _res, next) => next(req.url.includes('%00') ? new HttpError(400, 'Invalid request.') : undefined));
  api.use(express.json({ limit: '100kb', reviver: (_key, v) => (typeof v === 'string' ? v.replaceAll('\0', '') : v) }));
  api.use('/auth', authRouter(db, { signupLimit: opts.signupLimit, devGuest: opts.devGuest }));
  api.use('/auth', oauthRouter(db, opts.google === undefined ? googleFromEnv() : opts.google));
  api.use('/account', pictureRemovalRouter(db));
  api.use('/account', accountRouter(db));
  api.use('/books', booksRouter(db, opts));
  api.use('/logs', logsRouter(db));
  api.use('/users', usersRouter(db));
  api.use('/lists', listsRouter(db));
  api.use('/critic-requests', criticsRouter(db));
  api.use('/landing', landingRouter(db)); // public front page for signed-out visitors
  api.use('/admin', adminRouter(db));
  api.use(socialRouter(db)); // /feed, /entries, /comments, /notifications
  api.use((_req, _res, next) => next(new HttpError(404, 'Not found.')));
  app.use('/api', api);

  // Production: serve the built frontend and let the client router handle deep links.
  const dist = join(import.meta.dirname, '..', 'dist');
  if (existsSync(dist)) {
    app.use(express.static(dist));
    // Express 5 needs a named wildcard ('*' alone is no longer a valid path).
    app.get('/{*splat}', (_req, res) => res.sendFile(join(dist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}
