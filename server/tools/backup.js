// Backs up the database to a file, or restores it from one (week 14). Uses the same DB_CLIENT / DATABASE_URL /
// DATABASE_PATH settings as the server.
//
//   npm run backup                          → data/backups/kniga-<date>.json.gz
//   npm run backup -- <file>                → that file (.json, or .json.gz to compress)
//   npm run restore -- <file> --yes         → REPLACES everything in the database with the backup
//
// Online, .github/workflows/backup.yml runs `npm run backup` every day. Step by step: docs/DEPLOY.md.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { openDb } from '../db/index.js';
import { dumpDb, restoreDb } from '../db/backup.js';

const [command, file] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const yes = process.argv.includes('--yes');

if (command === 'dump') {
  const db = await openDb();
  try {
    const out = file ?? `data/backups/kniga-${new Date().toISOString().slice(0, 16).replace(':', '-')}.json.gz`;
    const backup = await dumpDb(db);
    const json = JSON.stringify(backup);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, out.endsWith('.gz') ? gzipSync(json) : json, { mode: 0o600 });
    const rows = Object.values(backup.tables).reduce((n, t) => n + t.length, 0);
    console.log(`Backed up ${rows} rows from ${db.client} to ${out}`);
  } finally {
    await db.close();
  }
} else if (command === 'restore' && file) {
  if (!yes) {
    console.error(`This replaces EVERYTHING in the ${process.env.DB_CLIENT ?? 'sqlite'} database with ${file}.`);
    console.error('Run again with --yes to go ahead.');
    process.exit(1);
  }
  const raw = readFileSync(file);
  const backup = JSON.parse((file.endsWith('.gz') ? gunzipSync(raw) : raw).toString('utf8'));
  const db = await openDb();
  try {
    const counts = await restoreDb(db, backup);
    const rows = Object.values(counts).reduce((n, c) => n + c, 0);
    console.log(`Restored ${rows} rows into ${db.client} from ${file} (taken ${backup.createdAt}).`);
  } finally {
    await db.close();
  }
} else {
  console.error('Usage: npm run backup [-- <file>]   |   npm run restore -- <file> --yes');
  process.exit(1);
}
