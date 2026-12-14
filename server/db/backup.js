/** @import { Db, Queries, Row, SqlParam } from '../types.js' */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Backup and restore (week 14). A backup is every row of every table as JSON, read and written through the same
// `Db` interface the app uses, so it works on SQLite and Postgres alike, and a backup from one can be restored
// into the other. Pictures (bytes) are stored as base64.

export const BACKUP_FORMAT = 'kniga-backup';
export const BACKUP_VERSION = 1;

/**
 * @typedef {object} Backup
 * @property {typeof BACKUP_FORMAT} format
 * @property {number} version
 * @property {string} createdAt
 * @property {'sqlite' | 'postgres'} source     which database it was taken from
 * @property {Record<string, Row[]>} tables
 */

const SCHEMA = readFileSync(join(import.meta.dirname, 'schema.sqlite.sql'), 'utf8');

/**
 * Table names in the order the schema creates them. Every foreign key points at an earlier table,
 * so inserting in this order (and deleting in reverse) never breaks a reference.
 */
export const TABLES = [...SCHEMA.matchAll(/^CREATE TABLE IF NOT EXISTS (\w+) \(/gm)].map((m) => m[1]);

/** Tables whose first column is an auto-numbered `id` (Postgres keeps a counter for those). */
const ID_TABLES = new Set([...SCHEMA.matchAll(/^CREATE TABLE IF NOT EXISTS (\w+) \(\n\s+id\s/gm)].map((m) => m[1]));

/** @param {unknown} v */
const encode = (v) => (v instanceof Uint8Array ? { $base64: Buffer.from(v).toString('base64') } : v);
/** @param {unknown} v */
const decode = (v) =>
  v && typeof v === 'object' && '$base64' in v && typeof v.$base64 === 'string'
    ? Buffer.from(v.$base64, 'base64')
    : /** @type {SqlParam} */ (v);

/**
 * Reads every table.
 * @param {Db} db
 * @returns {Promise<Backup>}
 */
export async function dumpDb(db) {
  /** @type {Record<string, Row[]>} */
  const tables = {};
  // One transaction, so the backup is a consistent snapshot even while people use the site.
  await db.transaction(async (tx) => {
    for (const table of TABLES) {
      const rows = await tx.all(`SELECT * FROM ${table}`);
      tables[table] = rows.map((row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, encode(v)])));
    }
  });
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt: new Date().toISOString(),
    source: db.client,
    tables,
  };
}

/**
 * Replaces everything in the database with the backup. All or nothing: if any row fails, nothing changes.
 * @param {Db} db
 * @param {unknown} backup  parsed JSON; checked here
 * @returns {Promise<Record<string, number>>}  rows restored per table
 */
export async function restoreDb(db, backup) {
  const b = checkBackup(backup);
  /** @type {Record<string, number>} */
  const counts = {};
  await db.transaction(async (tx) => {
    for (const table of [...TABLES].reverse()) await tx.run(`DELETE FROM ${table}`);
    for (const table of TABLES) {
      const rows = b.tables[table] ?? [];
      for (const row of rows) await insert(tx, table, row);
      counts[table] = rows.length;
      // Postgres hands out new ids from a counter; move it past the restored ones.
      if (db.client === 'postgres' && ID_TABLES.has(table)) {
        await tx.get(
          `SELECT setval(pg_get_serial_sequence('${table}', 'id'), (SELECT COALESCE(MAX(id), 0) + 1 FROM ${table}), false)`,
        );
      }
    }
  });
  return counts;
}

/**
 * @param {Queries} tx
 * @param {string} table
 * @param {Row} row
 */
async function insert(tx, table, row) {
  const columns = Object.keys(row);
  for (const c of columns) if (!/^\w+$/.test(c)) throw new Error(`Bad column name "${c}" in ${table}.`);
  await tx.run(
    `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${columns.map(() => '?').join(', ')})`,
    columns.map((c) => decode(row[c])),
  );
}

/**
 * @param {unknown} backup
 * @returns {Backup}
 */
function checkBackup(backup) {
  const b = /** @type {Partial<Backup> | null} */ (backup && typeof backup === 'object' ? backup : null);
  if (!b || b.format !== BACKUP_FORMAT) throw new Error('This file is not a Kniga backup.');
  if (b.version !== BACKUP_VERSION) throw new Error(`Backup version ${b.version} is not supported.`);
  if (!b.tables || typeof b.tables !== 'object') throw new Error('The backup has no tables.');
  for (const [table, rows] of Object.entries(b.tables)) {
    if (!TABLES.includes(table)) throw new Error(`The backup has an unknown table "${table}".`);
    if (!Array.isArray(rows)) throw new Error(`Table "${table}" in the backup is not a list of rows.`);
  }
  return /** @type {Backup} */ (b);
}
