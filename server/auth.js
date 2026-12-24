/** @import { Request, Response, NextFunction } from 'express' */
/** @import { Db, Row, PublicUser } from './types.js' */
import { Router } from 'express';
import { scrypt, randomBytes, timingSafeEqual, createHash } from 'node:crypto';
import { HttpError, h } from './http.js';
import { createLimiter } from './rate-limit.js';
import { send, appUrl } from './mailer.js';
import { now } from './db/index.js';
import { christmasIsFree } from './config.js';

export const SESSION_COOKIE = 'kniga_session';
const REMEMBER_DAYS = 30;
const SHORT_SESSION_HOURS = 24;
const VERIFY_HOURS = 48;
const RESET_MINUTES = 60;

// ---------- passwords (scrypt, salted; format: scrypt$N$r$p$salt$hash)
const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };

/**
 * @param {string} password
 * @param {Buffer} salt
 * @param {number} keylen
 * @param {{ N: number, r: number, p: number }} opts
 * @returns {Promise<Buffer>}
 */
function scryptAsync(password, salt, keylen, opts) {
  return new Promise((resolve, reject) => {
    scrypt(password.normalize('NFKC'), salt, keylen, { ...opts, maxmem: 64 * 1024 * 1024 }, (err, key) =>
      err ? reject(err) : resolve(key),
    );
  });
}

/** @param {string} password */
export async function hashPassword(password) {
  const salt = randomBytes(16);
  const key = await scryptAsync(password, salt, SCRYPT.keylen, SCRYPT);
  return ['scrypt', SCRYPT.N, SCRYPT.r, SCRYPT.p, salt.toString('base64'), key.toString('base64')].join('$');
}

/**
 * Constant-time check of `password` against a `scrypt$N$r$p$salt$hash` string.
 * @param {string} password
 * @param {string} stored
 */
export async function verifyPassword(password, stored) {
  const [alg, N, r, p, saltB64, keyB64] = stored.split('$');
  if (alg !== 'scrypt' || !saltB64 || !keyB64) return false;
  const expected = Buffer.from(keyB64, 'base64');
  const key = await scryptAsync(password, Buffer.from(saltB64, 'base64'), expected.length, {
    N: Number(N),
    r: Number(r),
    p: Number(p),
  });
  return key.length === expected.length && timingSafeEqual(key, expected);
}

// A real hash of a random password, used so failed lookups take as long as real checks.
const DUMMY_HASH = hashPassword(randomBytes(12).toString('hex'));

// Dummy account used by the opt-in demo guest login (see /dev-guest below).
// Its password is a random hash, so it can't be logged into through the normal form.
// It is a Patron, so Patron-only features can be tried.
const DEV_GUEST = { username: 'dev_guest', email: 'dev_guest@kniga.local', bio: 'Developer guest account.' };
// The same, with the admin role, to try /admin. Exists only where the guest does: never in production.
const DEV_ADMIN = { username: 'dev_admin', email: 'dev_admin@kniga.local', bio: 'Developer admin account.' };

// ---------- tokens
/** @param {string} s */
const sha256 = (s) => createHash('sha256').update(s).digest('hex');
const newToken = () => randomBytes(32).toString('base64url');

// ---------- users
/**
 * Patron right now: given by an admin (is_patron), or bought and not run out yet (patron_until).
 * @param {Row} u  a `users` row
 */
export const isPatron = (u) => Boolean(u.is_patron) || (u.patron_until ?? '') > now();

/**
 * @param {Row} u  a `users` row
 * @returns {PublicUser}
 */
export const toPublicUser = (u) => ({
  id: u.id,
  username: u.username,
  email: u.email,
  bio: u.bio,
  avatarUrl: u.avatar_url,
  // A cover only shows while the reader is a Patron (it comes back if they become one again).
  coverUrl: isPatron(u) ? (u.cover_url ?? null) : null,
  patron: isPatron(u),
  // Light (the default), Dark or Christmas (free; with CHRISTMAS_PAID=true only after a verified purchase).
  theme:
    u.christmas_mode && (christmasIsFree() || u.christmas_unlocked_at) ? 'christmas' : u.dark_mode ? 'dark' : 'light',
  christmasUnlocked: christmasIsFree() || Boolean(u.christmas_unlocked_at),
  role: u.role,
  emailVerified: Boolean(u.email_verified_at),
  // false for accounts made with Google that haven't set a password yet
  hasPassword: Boolean(u.password_hash),
  createdAt: u.created_at,
});

// ---------- validation (UC-01 steps 4, 4a, 4b)
const USERNAME_RE = /^[a-zA-Z0-9_]{3,20}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** @param {unknown} v */
export const str = (v) => (typeof v === 'string' ? v : '');

/**
 * @param {string} username  already trimmed
 * @returns {string | null}  what's wrong with it, or null
 */
export const checkUsername = (username) =>
  USERNAME_RE.test(username) ? null : 'Use 3–20 letters, numbers or underscores.';

/**
 * @param {string} email  already trimmed and lower-cased
 * @returns {string | null}
 */
export const checkEmail = (email) =>
  EMAIL_RE.test(email) && email.length <= 254 ? null : 'Enter a valid email address.';

/**
 * @param {string} password
 * @returns {string | null}
 */
export function checkPassword(password) {
  if (password.length < 8) return 'Use at least 8 characters.';
  if (password.length > 128) return 'Use 128 characters or fewer.';
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) return 'Include at least one letter and one number.';
  return null;
}

/**
 * @param {Record<string, unknown>} body
 * @throws {HttpError} 400 with per-field messages
 */
export function validateSignup(body) {
  const username = str(body.username).trim();
  const email = str(body.email).trim().toLowerCase();
  const password = str(body.password);
  /** @type {Record<string, string>} */
  const fields = {};

  const usernameProblem = checkUsername(username);
  if (usernameProblem) fields.username = usernameProblem;
  const emailProblem = checkEmail(email);
  if (emailProblem) fields.email = emailProblem;
  const passwordProblem = checkPassword(password);
  if (passwordProblem) fields.password = passwordProblem;

  if (Object.keys(fields).length) throw new HttpError(400, 'Please fix the highlighted fields.', fields);
  return { username, email, password };
}

// ---------- sessions
/** @param {string | undefined} header */
export function parseCookies(header) {
  /** @type {Record<string, string>} */
  const out = {};
  for (const part of (header ?? '').split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    const raw = part.slice(i + 1).trim();
    try {
      out[part.slice(0, i).trim()] = decodeURIComponent(raw);
    } catch {
      // Malformed %-encoding in someone else's cookie must not take the request down.
    }
  }
  return out;
}

/**
 * @param {Db} db
 * @param {Response} res
 * @param {number} userId
 * @param {boolean} remember
 */
export async function createSession(db, res, userId, remember) {
  const token = newToken();
  const ms = remember ? REMEMBER_DAYS * 864e5 : SHORT_SESSION_HOURS * 36e5;
  const expires = new Date(Date.now() + ms);
  await db.run('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)', [
    sha256(token),
    userId,
    expires.toISOString(),
  ]);
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    // "Keep me logged in" → persistent cookie; otherwise it ends with the browser session.
    ...(remember ? { expires } : {}),
  });
}

/**
 * Attaches res.locals.user when a valid session cookie is present.
 * @param {Db} db
 */
export function loadUser(db) {
  return h(async (req, res, next) => {
    const token = parseCookies(req.headers.cookie)[SESSION_COOKIE];
    if (token) {
      const row = await db.get(
        `SELECT u.* FROM sessions s JOIN users u ON u.id = s.user_id
         WHERE s.token_hash = ? AND s.expires_at > ? AND u.suspended_at IS NULL`,
        [sha256(token), now()],
      );
      if (row) {
        res.locals.user = toPublicUser(row);
        res.locals.sessionHash = sha256(token);
      }
    }
    next();
  });
}

/**
 * @param {Request} _req
 * @param {Response} res
 * @param {NextFunction} next
 */
export function requireAuth(_req, res, next) {
  if (!res.locals.user) return next(new HttpError(401, 'Please log in first.'));
  next();
}

/**
 * Admin pages: signed in, with the admin role. Anyone else gets a 403 (401 when signed out).
 * @param {Request} req
 * @param {Response} res
 * @param {NextFunction} next
 */
export function requireAdmin(req, res, next) {
  if (!res.locals.user) return next(new HttpError(401, 'Please log in first.'));
  if (res.locals.user.role !== 'admin') return next(new HttpError(403, 'Only admins can open this page.'));
  next();
}

/**
 * The logged-in user (only use after requireAuth).
 * @param {Response} res
 * @returns {PublicUser}
 */
export const currentUser = (res) => res.locals.user;

/**
 * @param {Db} db
 * @param {Row | PublicUser} user  needs id, email, username
 */
export async function issueVerification(db, user) {
  const token = newToken();
  await db.run('DELETE FROM email_verifications WHERE user_id = ?', [user.id]);
  await db.run('INSERT INTO email_verifications (token_hash, user_id, expires_at) VALUES (?, ?, ?)', [
    sha256(token),
    user.id,
    new Date(Date.now() + VERIFY_HOURS * 36e5).toISOString(),
  ]);
  const link = `${appUrl()}/verify?token=${token}`;
  await send({
    to: user.email,
    subject: 'Confirm your Kniga account',
    text: `Hi ${user.username},\n\nConfirm your email to finish setting up Kniga:\n${link}\n\nThis link expires in ${VERIFY_HOURS} hours.`,
    link,
  });
}

/**
 * Ends every session the user has, except optionally the one making the request.
 * @param {Db | import('./types.js').Queries} db
 * @param {number} userId
 * @param {string} [keepHash]  sha256 of the session token to keep
 */
export async function endSessions(db, userId, keepHash) {
  if (keepHash) await db.run('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?', [userId, keepHash]);
  else await db.run('DELETE FROM sessions WHERE user_id = ?', [userId]);
}

// ---------- routes
/**
 * @param {Db} db
 * @param {{ signupLimit?: number, devGuest?: boolean }} [options]
 */
export function authRouter(db, { signupLimit = 20, devGuest = false } = {}) {
  const r = Router();
  const loginLimiter = createLimiter(10, 15 * 60 * 1000);
  const signupLimiter = createLimiter(signupLimit, 60 * 60 * 1000);
  // Reset links: a few per address per hour (stops mail-bombing someone), and a cap per IP.
  const forgotEmailLimiter = createLimiter(3, 60 * 60 * 1000);
  const forgotIpLimiter = createLimiter(20, 60 * 60 * 1000);
  const resendLimiter = createLimiter(5, 60 * 60 * 1000);
  const resetLimiter = createLimiter(10, 15 * 60 * 1000);

  // UC-01: sign up
  r.post(
    '/register',
    h(async (req, res) => {
      signupLimiter.check(req.ip ?? 'unknown');
      const { username, email, password } = validateSignup(req.body ?? {});

      /** @type {Record<string, string>} */
      const fields = {};
      if (await db.get('SELECT 1 FROM users WHERE lower(username) = lower(?)', [username]))
        fields.username = 'That username is taken.';
      if (await db.get('SELECT 1 FROM users WHERE email = ?', [email]))
        fields.email = 'An account with this email already exists.';
      if (Object.keys(fields).length) throw new HttpError(409, 'Please fix the highlighted fields.', fields);

      const hash = await hashPassword(password);
      const user = await db.get('INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?) RETURNING *', [
        username,
        email,
        hash,
      ]);
      if (!user) throw new Error('INSERT ... RETURNING returned no row');

      await issueVerification(db, user);
      await createSession(db, res, user.id, true);
      res.status(201).json({ user: toPublicUser(user) });
    }),
  );

  // UC-01: log in with email or username
  r.post(
    '/login',
    h(async (req, res) => {
      const identifier = str(req.body?.identifier).trim();
      const password = str(req.body?.password);
      const remember = req.body?.remember !== false;
      if (!identifier || !password) {
        throw new HttpError(400, 'Enter your email or username and your password.', {
          ...(identifier ? {} : { identifier: 'Required.' }),
          ...(password ? {} : { password: 'Required.' }),
        });
      }
      const limitKey = `${req.ip}:${identifier.toLowerCase()}`;
      loginLimiter.check(limitKey);

      const user = await db.get('SELECT * FROM users WHERE email = lower(?) OR lower(username) = lower(?)', [
        identifier,
        identifier,
      ]);
      const ok = user
        ? await verifyPassword(password, user.password_hash)
        : (await verifyPassword(password, await DUMMY_HASH), false);
      if (!user || !ok) throw new HttpError(401, 'Incorrect email/username or password.');
      if (user.suspended_at) throw new HttpError(403, 'This account is suspended. Contact a Kniga admin.');

      loginLimiter.reset(limitKey);
      await createSession(db, res, user.id, remember);
      res.json({ user: toPublicUser(user) });
    }),
  );

  // Opt-in demo mode: logs straight into a shared dummy account so developers can skip the form.
  // Mounted only when the caller asks for it (`npm run dev` passes --dev-guest), and never in
  // production, even if asked: a shared account on a public server is an open door.
  if (devGuest && process.env.NODE_ENV !== 'production') {
    // Upgrade an existing guest at startup too, so a session that is already signed in sees Patron features.
    db.run('UPDATE users SET is_patron = 1 WHERE lower(username) = lower(?)', [DEV_GUEST.username]).catch((err) =>
      console.error('Could not make the dev guest a Patron:', err),
    );
    r.post(
      '/dev-guest',
      h(async (req, res) => {
        const account = req.body?.admin === true ? DEV_ADMIN : DEV_GUEST;
        let user = await db.get('SELECT * FROM users WHERE lower(username) = lower(?)', [account.username]);
        if (!user) {
          user = await db.get(
            `INSERT INTO users (username, email, password_hash, bio, email_verified_at)
             VALUES (?, ?, ?, ?, ?) RETURNING *`,
            [account.username, account.email, await DUMMY_HASH, account.bio, now()],
          );
          if (!user) throw new Error('INSERT ... RETURNING returned no row');
        }
        // The guest is a Patron so Patron-only features can be tried; the admin gets the admin role instead.
        // Every time, so an account changed on /admin (or made before this rule) is put right again.
        const patron = account === DEV_ADMIN ? user.is_patron : 1;
        const role = account === DEV_ADMIN ? 'admin' : user.role;
        user = await db.get('UPDATE users SET is_patron = ?, role = ?, suspended_at = NULL WHERE id = ? RETURNING *', [
          patron,
          role,
          user.id,
        ]);
        if (!user) throw new Error('UPDATE ... RETURNING returned no row');
        await createSession(db, res, user.id, true);
        res.json({ user: toPublicUser(user) });
      }),
    );
  }

  r.post(
    '/logout',
    h(async (_req, res) => {
      if (res.locals.sessionHash) await db.run('DELETE FROM sessions WHERE token_hash = ?', [res.locals.sessionHash]);
      res.clearCookie(SESSION_COOKIE, { path: '/' });
      res.json({ ok: true });
    }),
  );

  r.get('/me', (_req, res) => {
    res.json({ user: res.locals.user ?? null });
  });

  // UC-01 step 6: confirm email
  r.post(
    '/verify',
    h(async (req, res) => {
      const token = str(req.body?.token);
      const row = await db.get('SELECT user_id FROM email_verifications WHERE token_hash = ? AND expires_at > ?', [
        sha256(token),
        now(),
      ]);
      if (!row) throw new HttpError(400, 'This confirmation link is invalid or has expired.');
      await db.run('UPDATE users SET email_verified_at = ? WHERE id = ?', [now(), row.user_id]);
      await db.run('DELETE FROM email_verifications WHERE user_id = ?', [row.user_id]);
      res.json({ ok: true });
    }),
  );

  r.post(
    '/resend-verification',
    requireAuth,
    h(async (_req, res) => {
      const user = currentUser(res);
      if (user.emailVerified) return void res.json({ ok: true, alreadyVerified: true });
      resendLimiter.check(String(user.id));
      await issueVerification(db, user);
      res.json({ ok: true });
    }),
  );

  // Forgot password: email a single-use reset link that works for an hour.
  // The answer is the same whether or not the address has an account, so this can't be used to find accounts.
  r.post(
    '/forgot',
    h(async (req, res) => {
      const email = str(req.body?.email).trim().toLowerCase();
      if (checkEmail(email))
        throw new HttpError(400, 'Enter a valid email address.', { email: 'Enter a valid email address.' });
      forgotIpLimiter.check(req.ip ?? 'unknown');
      forgotEmailLimiter.check(email);

      const user = await db.get('SELECT id, username, email FROM users WHERE email = ?', [email]);
      if (user) {
        const token = newToken();
        await db.run('DELETE FROM password_resets WHERE user_id = ?', [user.id]);
        await db.run('INSERT INTO password_resets (token_hash, user_id, expires_at) VALUES (?, ?, ?)', [
          sha256(token),
          user.id,
          new Date(Date.now() + RESET_MINUTES * 6e4).toISOString(),
        ]);
        const link = `${appUrl()}/reset?token=${token}`;
        await send({
          to: user.email,
          subject: 'Reset your Kniga password',
          text: `Hi ${user.username},\n\nSomeone asked to reset the password for your Kniga account. To choose a new one, open:\n${link}\n\nThis link works once and expires in ${RESET_MINUTES} minutes. If it wasn't you, ignore this email; your password stays the same.`,
          link,
        });
      }
      res.json({ ok: true });
    }),
  );

  // Reset password with the emailed token. Every existing session is logged out.
  r.post(
    '/reset',
    h(async (req, res) => {
      resetLimiter.check(req.ip ?? 'unknown');
      const token = str(req.body?.token);
      const password = str(req.body?.password);
      const problem = checkPassword(password);
      if (problem) throw new HttpError(400, 'Please fix the highlighted fields.', { password: problem });

      const row = await db.get('SELECT user_id FROM password_resets WHERE token_hash = ? AND expires_at > ?', [
        sha256(token),
        now(),
      ]);
      if (!row) throw new HttpError(400, 'This reset link is invalid or has expired. Ask for a new one.');

      const hash = await hashPassword(password);
      await db.transaction(async (tx) => {
        // The link was opened from the inbox, so the email address is confirmed too.
        await tx.run(
          'UPDATE users SET password_hash = ?, email_verified_at = COALESCE(email_verified_at, ?) WHERE id = ?',
          [hash, now(), row.user_id],
        );
        await tx.run('DELETE FROM password_resets WHERE user_id = ?', [row.user_id]);
        await endSessions(tx, row.user_id);
      });
      res.clearCookie(SESSION_COOKIE, { path: '/' });
      res.json({ ok: true });
    }),
  );

  return r;
}
