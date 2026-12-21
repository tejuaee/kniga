/** @import { Db, PublicUser } from './types.js' */
import { Router } from 'express';
import { HttpError, h } from './http.js';
import { createLimiter } from './rate-limit.js';
import {
  SESSION_COOKIE,
  requireAuth,
  currentUser,
  hashPassword,
  verifyPassword,
  checkUsername,
  checkEmail,
  checkPassword,
  endSessions,
  issueVerification,
  toPublicUser,
  str,
} from './auth.js';

// Account settings (/api/account): change password, email or username, or delete the account.
// Changing the password, the email, or deleting the account needs the current password — unless the account
// has none yet (created with Google), in which case setting a first password needs nothing extra.

/**
 * @param {Db} db
 */
export function accountRouter(db) {
  const r = Router();
  r.use(requireAuth);
  // Guessing the current password through these forms is throttled like the log-in form.
  const passwordLimiter = createLimiter(10, 15 * 60 * 1000);

  /**
   * Checks `password` against the signed-in user's, unless they don't have one.
   * @param {PublicUser} user
   * @param {unknown} password
   */
  async function confirmPassword(user, password) {
    const row = await db.get('SELECT password_hash FROM users WHERE id = ?', [user.id]);
    if (!row?.password_hash) return; // Google-only account: nothing to confirm
    const given = str(password);
    if (!given)
      throw new HttpError(400, 'Enter your current password.', { currentPassword: 'Enter your current password.' });
    passwordLimiter.check(String(user.id));
    if (!(await verifyPassword(given, row.password_hash)))
      throw new HttpError(400, "That isn't your current password.", {
        currentPassword: "That isn't your current password.",
      });
    passwordLimiter.reset(String(user.id));
  }

  /** @param {number} id */
  const fresh = async (id) => {
    const row = await db.get('SELECT * FROM users WHERE id = ?', [id]);
    if (!row) throw new HttpError(404, 'Account not found.');
    return toPublicUser(row);
  };

  // New password. Every other session is logged out; this one stays.
  r.put(
    '/password',
    h(async (req, res) => {
      const user = currentUser(res);
      await confirmPassword(user, req.body?.currentPassword);
      const password = str(req.body?.newPassword);
      const problem = checkPassword(password);
      if (problem) throw new HttpError(400, 'Please fix the highlighted fields.', { newPassword: problem });
      const hash = await hashPassword(password);
      await db.transaction(async (tx) => {
        await tx.run('UPDATE users SET password_hash = ? WHERE id = ?', [hash, user.id]);
        await tx.run('DELETE FROM password_resets WHERE user_id = ?', [user.id]);
        await endSessions(tx, user.id, res.locals.sessionHash);
      });
      res.json({ user: await fresh(user.id) });
    }),
  );

  // New email. It has to be confirmed again, so a confirmation link goes to the new address.
  r.put(
    '/email',
    h(async (req, res) => {
      const user = currentUser(res);
      const email = str(req.body?.email).trim().toLowerCase();
      const problem = checkEmail(email);
      if (problem) throw new HttpError(400, 'Please fix the highlighted fields.', { email: problem });
      if (email === user.email) return void res.json({ user });
      await confirmPassword(user, req.body?.currentPassword);
      if (await db.get('SELECT 1 FROM users WHERE email = ? AND id <> ?', [email, user.id]))
        throw new HttpError(409, 'Please fix the highlighted fields.', {
          email: 'An account with this email already exists.',
        });
      await db.run('UPDATE users SET email = ?, email_verified_at = NULL WHERE id = ?', [email, user.id]);
      const updated = await fresh(user.id);
      await issueVerification(db, updated);
      res.json({ user: updated });
    }),
  );

  // New username (changing only its capitals is allowed).
  r.put(
    '/username',
    h(async (req, res) => {
      const user = currentUser(res);
      const username = str(req.body?.username).trim();
      const problem = checkUsername(username);
      if (problem) throw new HttpError(400, 'Please fix the highlighted fields.', { username: problem });
      if (await db.get('SELECT 1 FROM users WHERE lower(username) = lower(?) AND id <> ?', [username, user.id]))
        throw new HttpError(409, 'Please fix the highlighted fields.', { username: 'That username is taken.' });
      await db.run('UPDATE users SET username = ? WHERE id = ?', [username, user.id]);
      res.json({ user: await fresh(user.id) });
    }),
  );

  // Delete the account and everything in it. Type the username to confirm, plus the password if there is one.
  r.delete(
    '/',
    h(async (req, res) => {
      const user = currentUser(res);
      if (str(req.body?.confirm).trim().toLowerCase() !== user.username.toLowerCase())
        throw new HttpError(400, 'Type your username to confirm.', { confirm: 'Type your username to confirm.' });
      await confirmPassword(user, req.body?.currentPassword);
      await db.transaction(async (tx) => {
        // Likes, dislikes, comments and notifications point at entries and lists without a foreign key,
        // so the ones on this reader's entries and lists are removed by hand. The rest cascade.
        for (const [type, table] of [
          ['entry', 'log_entries'],
          ['list', 'lists'],
        ]) {
          for (const t of ['notifications', 'likes', 'dislikes', 'comments']) {
            await tx.run(
              `DELETE FROM ${t} WHERE target_type = ? AND target_id IN (SELECT id FROM ${table} WHERE user_id = ?)`,
              [type, user.id],
            );
          }
        }
        await tx.run('DELETE FROM users WHERE id = ?', [user.id]);
      });
      res.clearCookie(SESSION_COOKIE, { path: '/' });
      res.json({ ok: true });
    }),
  );

  return r;
}
