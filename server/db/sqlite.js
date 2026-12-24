/** @import { Db, Queries, SqlParam } from '../types.js' */
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/**
 * SQLite backend, using the database built into Node (node:sqlite). Stores everything in one file.
 * @param {string} path  file path, or ':memory:'
 * @returns {Db}
 */
export function createSqliteDb(path) {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const conn = new DatabaseSync(path);
  conn.exec('PRAGMA foreign_keys = ON;');
  if (path !== ':memory:') conn.exec('PRAGMA journal_mode = WAL;');
  conn.exec(readFileSync(join(import.meta.dirname, 'schema.sqlite.sql'), 'utf8'));
  migrate(conn);

  // Re-use prepared statements: the same SQL text is run many times.
  /** @type {Map<string, import('node:sqlite').StatementSync>} */
  const statements = new Map();
  /** @param {string} sql */
  const prepare = (sql) => {
    let stmt = statements.get(sql);
    if (!stmt) {
      stmt = conn.prepare(sql);
      statements.set(sql, stmt);
    }
    return stmt;
  };

  // node:sqlite's binding types are narrower than ours; the cast is the one place we cross that line.
  /** @param {SqlParam[]} params */
  const bind = (params) => /** @type {import('node:sqlite').SQLInputValue[]} */ (params);

  /** @type {Queries} */
  const queries = {
    async get(sql, params = []) {
      return /** @type {any} */ (prepare(sql).get(...bind(params)));
    },
    async all(sql, params = []) {
      return /** @type {any[]} */ (prepare(sql).all(...bind(params)));
    },
    async run(sql, params = []) {
      return { changes: Number(prepare(sql).run(...bind(params)).changes) };
    },
  };

  let inTransaction = false;
  return {
    client: 'sqlite',
    ...queries,
    async transaction(fn) {
      if (inTransaction) return fn(queries); // nested call: part of the outer transaction
      inTransaction = true;
      conn.exec('BEGIN');
      try {
        const result = await fn(queries);
        conn.exec('COMMIT');
        return result;
      } catch (err) {
        conn.exec('ROLLBACK');
        throw err;
      } finally {
        inTransaction = false;
      }
    },
    async close() {
      conn.close();
    },
  };
}

/**
 * Brings a database made by an older schema up to date. `CREATE TABLE IF NOT EXISTS` leaves existing tables
 * alone, so columns and checks added later are applied here. Every step checks first, so this runs on each start.
 * @param {DatabaseSync} conn
 */
export function migrate(conn) {
  /** @param {string} table */
  const columns = (table) =>
    new Set(
      /** @type {{ name: string }[]} */ (
        /** @type {unknown} */ (conn.prepare(`PRAGMA table_info(${table})`).all())
      ).map((c) => c.name),
    );

  // Week 14: Patron cover picture.
  const users = columns('users');
  if (!users.has('cover_url')) conn.exec('ALTER TABLE users ADD COLUMN cover_url TEXT');
  if (!users.has('is_patron')) conn.exec('ALTER TABLE users ADD COLUMN is_patron INTEGER NOT NULL DEFAULT 0');
  // Christmas Mode (paid theme): entitlement and the reader's on/off choice.
  if (!users.has('christmas_unlocked_at')) conn.exec('ALTER TABLE users ADD COLUMN christmas_unlocked_at TEXT');
  if (!users.has('christmas_mode')) conn.exec('ALTER TABLE users ADD COLUMN christmas_mode INTEGER NOT NULL DEFAULT 0');
  // Free dark theme preference.
  if (!users.has('dark_mode')) conn.exec('ALTER TABLE users ADD COLUMN dark_mode INTEGER NOT NULL DEFAULT 0');
  // Bought Patron membership (end date), and accounts an admin suspended.
  if (!users.has('patron_until')) conn.exec('ALTER TABLE users ADD COLUMN patron_until TEXT');
  if (!users.has('suspended_at')) conn.exec('ALTER TABLE users ADD COLUMN suspended_at TEXT');

  // Week 14: notifications about critic requests. SQLite can't change a CHECK, so the table is rebuilt.
  const row = /** @type {{ sql: string } | undefined} */ (
    conn.prepare(`SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'notifications'`).get()
  );
  if (row && !row.sql.includes('critic_approved')) {
    conn.exec(`
      BEGIN;
      CREATE TABLE notifications_new (
        id          INTEGER PRIMARY KEY,
        user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        actor_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        type        TEXT NOT NULL CHECK (type IN ('follow', 'like', 'comment', 'critic_approved', 'critic_rejected')),
        target_type TEXT,
        target_id   INTEGER,
        comment_id  INTEGER REFERENCES comments(id) ON DELETE CASCADE,
        read_at     TEXT,
        created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
      );
      INSERT INTO notifications_new (id, user_id, actor_id, type, target_type, target_id, comment_id, read_at, created_at)
        SELECT id, user_id, actor_id, type, target_type, target_id, comment_id, read_at, created_at FROM notifications;
      DROP TABLE notifications;
      ALTER TABLE notifications_new RENAME TO notifications;
      CREATE INDEX IF NOT EXISTS notifications_user ON notifications(user_id, id);
      COMMIT;
    `);
  }
}
