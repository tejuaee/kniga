/** @import { Request, Response } from 'express' */
/** @import { Db, GoogleOptions, GoogleProfile, Queries } from './types.js' */
import { Router } from 'express';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { h } from './http.js';
import { appUrl } from './mailer.js';
import { now } from './db/index.js';
import { createSession, parseCookies } from './auth.js';

// Google sign-in (OAuth 2.0 authorization-code flow).
//
//   GET /api/auth/google            → sets a state cookie, sends the browser to Google
//   GET /api/auth/google/callback   → checks state, swaps the code for the Google profile, signs in, back to the app
//
// Who is signed in:
//   1. a Kniga account already linked to this Google account (by Google's stable id, "sub"), or else
//   2. the account with the same email, which gets linked (only when Google says the email is verified), or else
//   3. a new account, with a username made from the Google name or email, and no password.

const STATE_COOKIE = 'kniga_oauth';
const STATE_MINUTES = 10;
const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const USERINFO_URL = 'https://openidconnect.googleapis.com/v1/userinfo';

/**
 * Google settings from the environment, or null when sign-in with Google isn't set up.
 * @returns {GoogleOptions | null}
 */
export function googleFromEnv() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  return clientId && clientSecret ? { clientId, clientSecret } : null;
}

const redirectUri = () => `${appUrl()}/api/auth/google/callback`;

/**
 * The real code → profile exchange. Talks to Google; tests inject their own `exchange` instead.
 * @param {GoogleOptions} google
 * @param {string} code
 * @returns {Promise<GoogleProfile>}
 */
export async function exchangeWithGoogle(google, code) {
  const tokenRes = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: google.clientId,
      client_secret: google.clientSecret,
      redirect_uri: redirectUri(),
      grant_type: 'authorization_code',
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!tokenRes.ok) throw new Error(`Google token exchange failed: ${tokenRes.status}`);
  const { access_token: accessToken } = /** @type {{ access_token?: string }} */ (await tokenRes.json());
  if (!accessToken) throw new Error('Google token exchange returned no access token');

  const infoRes = await fetch(USERINFO_URL, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(10000),
  });
  if (!infoRes.ok) throw new Error(`Google userinfo failed: ${infoRes.status}`);
  const info = /** @type {Record<string, unknown>} */ (await infoRes.json());
  return {
    sub: String(info.sub ?? ''),
    email: String(info.email ?? '').toLowerCase(),
    emailVerified: info.email_verified === true || info.email_verified === 'true',
    name: typeof info.name === 'string' ? info.name : '',
  };
}

/**
 * An app path that is safe to send the browser to after sign-in (no other sites).
 * @param {unknown} next
 */
export const safeNext = (next) =>
  typeof next === 'string' && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : '/';

/**
 * A free username based on the Google name or email: letters, numbers and underscores, 3–20 long.
 * @param {Queries} db
 * @param {GoogleProfile} profile
 */
export async function pickUsername(db, profile) {
  const fromName = profile.name
    .normalize('NFKD')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toLowerCase();
  const fromEmail = profile.email.split('@')[0]?.replace(/[^a-zA-Z0-9_]+/g, '_') ?? '';
  let base = (fromName.length >= 3 ? fromName : fromEmail.length >= 3 ? fromEmail : 'reader').slice(0, 16);
  if (base.length < 3) base = 'reader';
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 ? base : `${base}_${i + 1}`.slice(-20);
    if (!(await db.get('SELECT 1 FROM users WHERE lower(username) = lower(?)', [candidate]))) return candidate;
  }
  return `reader_${randomBytes(4).toString('hex')}`;
}

/**
 * The Kniga user for a Google profile: linked account, else same email (then linked), else a new account.
 * @param {Db} db
 * @param {GoogleProfile} profile
 */
export async function userForGoogle(db, profile) {
  const linked = await db.get(
    `SELECT u.* FROM oauth_accounts o JOIN users u ON u.id = o.user_id WHERE o.provider = 'google' AND o.provider_user_id = ?`,
    [profile.sub],
  );
  if (linked) return linked;

  return db.transaction(async (tx) => {
    let user = await tx.get('SELECT * FROM users WHERE email = ?', [profile.email]);
    if (user) {
      // Google vouches for the address, so it counts as confirmed.
      await tx.run('UPDATE users SET email_verified_at = COALESCE(email_verified_at, ?) WHERE id = ?', [
        now(),
        user.id,
      ]);
    } else {
      // No password: password_hash '' never matches, so this account can only sign in with Google
      // (or after setting a password with "Forgot password?" or in Settings).
      user = await tx.get(
        `INSERT INTO users (username, email, password_hash, email_verified_at) VALUES (?, ?, '', ?) RETURNING *`,
        [await pickUsername(tx, profile), profile.email, now()],
      );
      if (!user) throw new Error('INSERT ... RETURNING returned no row');
    }
    await tx.run('INSERT INTO oauth_accounts (provider, provider_user_id, user_id, created_at) VALUES (?, ?, ?, ?)', [
      'google',
      profile.sub,
      user.id,
      now(),
    ]);
    return tx.get('SELECT * FROM users WHERE id = ?', [user.id]);
  });
}

/**
 * Back to the log-in page with an error code the page knows how to explain.
 * @param {Response} res
 * @param {string} code
 */
const fail = (res, code) => res.redirect(`/login?error=${code}`);

/**
 * @param {Db} db
 * @param {GoogleOptions | null} google
 */
export function oauthRouter(db, google) {
  const r = Router();

  // Which outside sign-ins the log-in page should offer.
  r.get('/providers', (_req, res) => {
    res.json({ google: Boolean(google) });
  });

  r.get('/google', (req, res) => {
    if (!google) return fail(res, 'google_unavailable');
    const state = randomBytes(24).toString('base64url');
    const next = safeNext(req.query.next);
    res.cookie(STATE_COOKIE, JSON.stringify({ state, next }), {
      httpOnly: true,
      // Lax: the cookie must come back on Google's top-level redirect to the callback.
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/api/auth/google',
      maxAge: STATE_MINUTES * 6e4,
    });
    const url = new URL(AUTH_URL);
    url.search = new URLSearchParams({
      client_id: google.clientId,
      redirect_uri: redirectUri(),
      response_type: 'code',
      scope: 'openid email profile',
      state,
      prompt: 'select_account',
    }).toString();
    res.redirect(url.toString());
  });

  r.get(
    '/google/callback',
    h(async (/** @type {Request} */ req, /** @type {Response} */ res) => {
      if (!google) return fail(res, 'google_unavailable');
      /** @type {{ state?: string, next?: string }} */
      let saved = {};
      try {
        saved = JSON.parse(parseCookies(req.headers.cookie)[STATE_COOKIE] ?? '{}');
      } catch {
        // a mangled cookie is the same as no cookie
      }
      res.clearCookie(STATE_COOKIE, { path: '/api/auth/google' });

      const state = String(req.query.state ?? '');
      if (!saved.state || !sameString(saved.state, state)) return fail(res, 'google_state');
      if (req.query.error) return fail(res, 'google_cancelled'); // the reader said no on Google's page
      const code = String(req.query.code ?? '');
      if (!code) return fail(res, 'google_failed');

      /** @type {GoogleProfile} */
      let profile;
      try {
        profile = await (google.exchange ?? ((c) => exchangeWithGoogle(google, c)))(code);
      } catch (err) {
        if (process.env.NODE_ENV !== 'test') console.error(err);
        return fail(res, 'google_failed');
      }
      if (!profile.sub || !profile.email) return fail(res, 'google_failed');
      if (!profile.emailVerified) return fail(res, 'google_unverified');

      const user = await userForGoogle(db, profile);
      if (!user) return fail(res, 'google_failed');
      if (user.suspended_at) return fail(res, 'suspended');
      await createSession(db, res, user.id, true);
      res.redirect(safeNext(saved.next));
    }),
  );

  return r;
}

/**
 * @param {string} a
 * @param {string} b
 */
function sameString(a, b) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}
