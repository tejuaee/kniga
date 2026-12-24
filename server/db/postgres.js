/** @import { Db, Queries } from '../types.js' */
/** @import { Pool, PoolClient } from 'pg' */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Postgres backend, for Supabase (or any Postgres). Needs the `pg` package: `npm install pg`.
 *
 * The app writes SQL with `?` placeholders (SQLite style); they are turned into `$1, $2, …` here.
 * `pool` can be passed in instead of a URL (the tests do this); it must look like a pg.Pool.
 *
 * @param {string | undefined} url
 * @param {{ pool?: Pool }} [options]
 * @returns {Promise<Db>}
 */
export async function createPostgresDb(url, { pool } = {}) {
  const p = pool ?? (await connect(url));
  await applySchema(p);

  /** @param {string} sql */
  const toPg = (sql) => {
    let n = 0;
    return sql.replace(/\?/g, () => `$${++n}`);
  };
  /**
   * @param {Pool | PoolClient} c
   * @returns {Queries}
   */
  const queriesOn = (c) => ({
    async get(sql, params = []) {
      return (await c.query(toPg(sql), params)).rows[0];
    },
    async all(sql, params = []) {
      return (await c.query(toPg(sql), params)).rows;
    },
    async run(sql, params = []) {
      return { changes: (await c.query(toPg(sql), params)).rowCount ?? 0 };
    },
  });

  return {
    client: 'postgres',
    ...queriesOn(p),
    async transaction(fn) {
      const c = await p.connect();
      try {
        await c.query('BEGIN');
        const result = await fn(queriesOn(c));
        await c.query('COMMIT');
        return result;
      } catch (err) {
        await c.query('ROLLBACK');
        throw err;
      } finally {
        c.release();
      }
    },
    async close() {
      await p.end();
    },
  };
}

/**
 * Creates or updates the tables, but only when schema.postgres.sql changed since the last time: its ALTER TABLEs
 * lock tables for a moment, and on Vercel every new instance starts this way. The version that was applied is kept
 * as a comment on the users table. The advisory lock makes servers that start together take turns.
 * @param {Pool} p
 */
async function applySchema(p) {
  const schema = readFileSync(join(import.meta.dirname, 'schema.postgres.sql'), 'utf8');
  const version = `kniga schema ${createHash('sha256').update(schema).digest('hex').slice(0, 16)}`;
  const { rows } = await p.query("SELECT obj_description(to_regclass('users')) AS version");
  if (rows[0]?.version === version) return;
  // Several statements in one query run as one transaction, which also releases the lock.
  await p.query(`SELECT pg_advisory_xact_lock(5646442);\n${schema}\n;COMMENT ON TABLE users IS '${version}';`);
}

/**
 * @param {string | undefined} url
 * @returns {Promise<Pool>}
 */
async function connect(url) {
  if (!url) throw new Error('DB_CLIENT=postgres needs DATABASE_URL (Supabase → Project Settings → Database).');
  let pg;
  try {
    pg = (await import('pg')).default;
  } catch {
    throw new Error('DB_CLIENT=postgres needs the "pg" package. Run: npm install pg');
  }
  // COUNT(*) comes back as bigint and AVG(...) as numeric; pg returns both as strings unless told otherwise.
  pg.types.setTypeParser(20, Number);
  pg.types.setTypeParser(1700, Number);
  const pool = new pg.Pool({
    max: Number(process.env.DATABASE_POOL_MAX) || 10,
    connectionTimeoutMillis: 10_000,
    connectionString: url,
    ssl: useSsl(url, process.env.DATABASE_SSL) ? { rejectUnauthorized: false } : false,
  });
  // The host may close a connection nobody is using. The pool replaces it; without this listener Node would exit.
  pool.on('error', (err) => console.error('Idle database connection lost:', err.message));
  return pool;
}

/**
 * Whether to connect over TLS. Hosted databases (Supabase, Render's external URL) need it; a database on this
 * machine, or one reached over a host's private network, may not offer it. DATABASE_SSL=false or
 * `?sslmode=disable` in the URL turns it off; DATABASE_SSL=true forces it on.
 * @param {string} url
 * @param {string | undefined} setting  DATABASE_SSL
 */
export function useSsl(url, setting) {
  if (setting === 'true') return true;
  if (setting === 'false') return false;
  if (/[?&]sslmode=disable\b/.test(url)) return false;
  return !/@(localhost|127\.0\.0\.1)[:/]/.test(url);
}
