import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb } from '../db/index.js';
import { seedDemo, DEMO_ADMIN, DEMO_CRITIC } from '../tools/demo-data.js';

test('demo data: one command fills an empty database (10 readers, 100+ logs, lists, critic, admin)', async () => {
  const db = await openDb({ client: 'sqlite', path: ':memory:' });
  try {
    const r = await seedDemo(db, { today: '2026-12-20' });
    const n = async (/** @type {string} */ sql, /** @type {any[]} */ params = []) =>
      Number((await db.get(sql, params))?.n);
    assert.equal(r.users, 10);
    assert.equal(await n('SELECT COUNT(*) AS n FROM users'), 10);
    assert.ok((await n('SELECT COUNT(*) AS n FROM log_entries')) >= 100, '100+ diary entries');
    assert.ok((await n('SELECT COUNT(*) AS n FROM lists')) >= 3);
    assert.ok((await n('SELECT COUNT(*) AS n FROM follows')) > 0);
    assert.equal(await n(`SELECT COUNT(*) AS n FROM users WHERE role = 'admin' AND username = ?`, [DEMO_ADMIN]), 1);
    assert.equal(await n(`SELECT COUNT(*) AS n FROM users WHERE role = 'critic' AND username = ?`, [DEMO_CRITIC]), 1);
    assert.equal(await n(`SELECT COUNT(*) AS n FROM critic_requests WHERE status = 'pending'`), 1);
    assert.equal(await n('SELECT COUNT(*) AS n FROM users WHERE email_verified_at IS NULL'), 0);
    assert.equal(await n(`SELECT COUNT(*) AS n FROM log_entries WHERE read_on > '2026-12-20'`), 0, 'no future dates');

    await assert.rejects(seedDemo(db), /empty/, 'never mixes demo data into a database with accounts');
  } finally {
    await db.close();
  }
});
