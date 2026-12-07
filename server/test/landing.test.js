import { test } from 'node:test';
import assert from 'node:assert/strict';
import { useServer, today } from './harness.js';
import { excerpt } from '../landing.js';

const srv = useServer();

test('landing: open to signed-out visitors, never empty, no spoilers', async () => {
  const guest = srv.client();
  let r = await guest('/landing');
  assert.equal(r.status, 200);
  // A brand-new site still has a full shelf (from the featured titles) and no reviews.
  assert.equal(r.body.popular.length, 12);
  assert.deepEqual(r.body.reviews, []);
  assert.equal(r.body.totals.logs, 0);

  const ann = await srv.signup('ann_l');
  const ben = await srv.signup('ben_l');
  const log = (/** @type {any} */ api, /** @type {object} */ body) =>
    api('/logs', 'POST', { readOn: today(), tags: [], ...body }).then((/** @type {any} */ x) => x.body.entry);

  await log(ann, { bookId: 2, rating: 4, review: 'A quiet, lovely book.' });
  await log(ben, { bookId: 2, rating: 5 });
  await log(ben, { bookId: 3, review: 'The ending is a twist!', hasSpoiler: true });
  const longReview = 'word '.repeat(200);
  await log(ann, { bookId: 4, review: longReview });

  r = await guest('/landing');
  assert.equal(r.status, 200);
  // Most different readers first.
  assert.equal(r.body.popular[0].id, 2);
  assert.equal(r.body.popular[0].readers, 2);
  assert.equal(r.body.popular.length, 12);
  assert.equal(new Set(r.body.popular.map((/** @type {any} */ b) => b.id)).size, 12, 'no duplicates');

  // Newest reviews first; the spoiler one is left out; long ones are shortened.
  assert.equal(r.body.reviews.length, 2);
  assert.equal(r.body.reviews[1].excerpt, 'A quiet, lovely book.');
  assert.equal(r.body.reviews[1].user.username, 'ann_l');
  assert.equal(r.body.reviews[1].book.id, 2);
  assert.ok(r.body.reviews[0].excerpt.endsWith('…'));
  assert.ok(r.body.reviews[0].excerpt.length <= 281);
  assert.ok(!JSON.stringify(r.body).includes('twist'));
  // Only public fields about readers.
  assert.deepEqual(Object.keys(r.body.reviews[0].user).sort(), ['avatarUrl', 'role', 'username']);
  assert.deepEqual(r.body.totals, { readers: 2, logs: 4, reviews: 3 });
});

test('landing: excerpt keeps short text and cuts long text on a word', () => {
  assert.equal(excerpt('  Short   and sweet. '), 'Short and sweet.');
  const cut = excerpt('abc '.repeat(100));
  assert.ok(cut.length <= 281);
  assert.ok(cut.endsWith('abc…'));
});
