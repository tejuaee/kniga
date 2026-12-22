// The API as one Vercel function (vercel.json sends every /api/* request here; Vercel serves dist/ itself).
// Everywhere else (local, Render) server/index.js runs the same app as a normal server.
//
// Vercel → Project → Settings → Environment Variables needs DATABASE_URL. The rest: docs/DEPLOY.md.
/** @import { IncomingMessage, ServerResponse } from 'node:http' */
import { openDb } from '../server/db/index.js';
import { createApp } from '../server/app.js';
import { applyVercelDefaults, productionProblems } from '../server/config.js';

/** @type {Promise<ReturnType<typeof createApp>> | undefined} */
let app;

async function start() {
  applyVercelDefaults(process.env);
  for (const problem of productionProblems(process.env)) console.warn(`⚠️  ${problem}`);
  return createApp(await openDb());
}

/**
 * @param {IncomingMessage} req
 * @param {ServerResponse} res
 */
export default async function handler(req, res) {
  let ready;
  try {
    // One app (and database pool) per running instance, shared by all its requests.
    app ??= start();
    ready = await app;
  } catch (err) {
    app = undefined; // try again on the next request
    console.error('❌ Kniga could not start:', err);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Cache-Control', 'no-store');
    res.end(JSON.stringify({ error: "Kniga can't reach its database right now. Please try again in a minute." }));
    return;
  }
  ready(/** @type {any} */ (req), /** @type {any} */ (res));
}
