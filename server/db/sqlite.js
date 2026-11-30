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
