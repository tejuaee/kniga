import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { format, resolveConfig } from 'prettier';
import { OUT, SCHEMA, buildErd, parseSchema } from '../tools/erd.js';

test('docs/ERD.md matches the schema (run `npm run erd` after changing it)', async () => {
  const options = { ...(await resolveConfig(OUT)), filepath: OUT };
  assert.equal(readFileSync(OUT, 'utf8'), await format(buildErd(), options));
});

test('ERD: every table, its keys and its links are read from the schema', () => {
  const tables = parseSchema(readFileSync(SCHEMA, 'utf8'));
  const postgres = readFileSync(SCHEMA.replace('sqlite', 'postgres'), 'utf8');
  for (const t of tables)
    assert.ok(postgres.includes(`CREATE TABLE IF NOT EXISTS ${t.name} (`), `${t.name} in Postgres`);
  const by = Object.fromEntries(tables.map((t) => [t.name, t]));
  for (const name of ['lists', 'list_items', 'critic_requests', 'password_resets', 'oauth_accounts'])
    assert.ok(by[name]);
  const col = (/** @type {string} */ t, /** @type {string} */ c) => by[t]?.columns.find((x) => x.name === c);
  assert.equal(col('users', 'role')?.note, 'reader | critic | admin');
  assert.deepEqual(col('list_items', 'list_id')?.keys, ['PK', 'FK']);
  assert.equal(col('list_items', 'list_id')?.ref, 'lists');
  assert.equal(col('critic_requests', 'status')?.note, 'pending | approved | rejected');
  assert.ok(buildErd().includes('users ||--o{ critic_requests : "user_id"'));
});
