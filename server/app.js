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
import { patronRouter, paymentsFromEnv } from './payments.js';
import { pictureUploadsRouter, pictureRemovalRouter } from './pictures.js';
import { trustProxySetting } from './config.js';
import { createLimiter } from './rate-limit.js';
import { requestLog } from './request-log.js';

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
  // Behind Render's proxy (TRUST_PROXY=1) req.ip is the visitor's address and req.secure sees HTTPS.
  app.set('trust proxy', opts.trustProxy ?? trustProxySetting(process.env.TRUST_PROXY));
  if (process.env.NODE_ENV === 'production') {
    app.use((req, res, next) => {
      // Browsers that have seen the site over HTTPS refuse plain HTTP to it for six months.
      if (req.secure) res.set('Strict-Transport-Security', 'max-age=15552000');
      next();
    });
  }

  // One limit per reader for comments on reviews and lists together.
  const commentLimiter = createLimiter(opts.commentLimit ?? 30, 10 * 60 * 1000);

  const api = express.Router();
  if (opts.log ?? process.env.NODE_ENV === 'production')
    api.use(requestLog(typeof opts.log === 'function' ? opts.log : undefined));
  // For the host's health check and uptime monitors: is the server up and can it reach the database?
  api.get('/health', async (_req, res) => {
    try {
      await db.get('SELECT 1 AS ok');
      res.set('Cache-Control', 'no-store').json({ ok: true, database: db.client });
    } catch {
      res.status(503).set('Cache-Control', 'no-store').json({ ok: false, database: db.client });
    }
  });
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
  api.use('/account', accountRouter(db, { devUnlock: opts.devGuest }));
  api.use('/books', booksRouter(db, opts));
  api.use('/logs', logsRouter(db));
  api.use('/users', usersRouter(db));
  api.use('/lists', listsRouter(db, commentLimiter));
  api.use('/critic-requests', criticsRouter(db));
  api.use('/landing', landingRouter(db)); // public front page for signed-out visitors
  api.use('/admin', adminRouter(db));
  api.use('/patron', patronRouter(db, opts.payments === undefined ? paymentsFromEnv(opts.devGuest) : opts.payments));
  api.use(socialRouter(db, commentLimiter)); // /feed, /entries, /comments, /notifications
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
