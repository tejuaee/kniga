import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { useServer, today } from './harness.js';
import { paymentsFromEnv } from '../payments.js';
import { addMonths } from '../months.js';

const off = useServer();
const demo = useServer({ payments: { mode: 'demo' } });

/** Stands in for Stripe: remembers checkouts, and says they're paid once `paid` has their id. */
const sessions = /** @type {URLSearchParams[]} */ ([]);
const paid = new Set();
let stripeDown = false;
const live = useServer({
  payments: {
    mode: 'stripe',
    secretKey: 'sk_live_x',
    fetch: /** @type {typeof fetch} */ (
      async (/** @type {any} */ url, /** @type {any} */ init) => {
        assert.equal(init.headers.Authorization, 'Bearer sk_live_x');
        if (stripeDown) return Response.json({ error: { message: 'down' } }, { status: 500 });
        if (init.method === 'POST') {
          sessions.push(init.body);
          return Response.json({ id: `cs_${sessions.length}`, url: `https://checkout.stripe.com/${sessions.length}` });
        }
        const id = String(url).split('/').at(-1);
        return Response.json({ id, payment_status: paid.has(id) ? 'paid' : 'unpaid' });
      }
    ),
  },
});

const days = (/** @type {string} */ iso) => Math.round((Date.parse(iso) - Date.now()) / 864e5);

test('payments come from the environment, and the demo is never on by accident in production', () => {
  assert.equal(paymentsFromEnv(false, {}), null);
  assert.equal(paymentsFromEnv(true, { NODE_ENV: 'production' }), null);
  assert.deepEqual(paymentsFromEnv(true, {}), { mode: 'demo' });
  assert.deepEqual(paymentsFromEnv(false, { PAYMENTS_DEMO: 'true' }), { mode: 'demo' });
  assert.equal(paymentsFromEnv(true, { STRIPE_SECRET_KEY: 'sk_test_1' })?.mode, 'stripe');
});

test('addMonths keeps to the end of shorter months', () => {
  assert.equal(addMonths('2026-01-31T10:00:00.000Z', 1), '2026-02-28T10:00:00.000Z');
  assert.equal(addMonths('2026-12-24T10:00:00.000Z', 12), '2027-12-24T10:00:00.000Z');
});

test('nothing connected: the page works, buying is refused', async () => {
  const api = await off.signup('off_p');
  assert.equal((await api('/patron')).body.mode, null);
  assert.equal((await api('/patron/checkout', 'POST', { plan: 'year' })).status, 503);
  assert.equal((await off.client()('/patron')).status, 401);
});

describe('demo checkout', () => {
  test('buying makes a Patron, confirming twice counts once, buying again adds time', async () => {
    const api = await demo.signup('buyer_p');
    assert.equal((await api('/patron/checkout', 'POST', { plan: 'forever' })).status, 400);
    const { ref } = (await api('/patron/checkout', 'POST', { plan: 'month' })).body;
    assert.equal((await api('/auth/me')).body.user.patron, false, 'a checkout alone gives nothing');

    const other = await demo.signup('thief_p');
    assert.equal((await other('/patron/confirm', 'POST', { ref })).status, 404);

    assert.equal((await api('/patron/confirm', 'POST', { ref })).body.user.patron, true);
    const until = (await api('/patron')).body.until;
    assert.ok(days(until) >= 28 && days(until) <= 31);
    await api('/patron/confirm', 'POST', { ref });
    assert.equal((await api('/patron')).body.until, until);

    const again = (await api('/patron/checkout', 'POST', { plan: 'year' })).body;
    await api('/patron/confirm', 'POST', { ref: again.ref });
    assert.equal((await api('/patron')).body.until, addMonths(until, 12));
    assert.equal((await other('/users/buyer_p')).body.user.patron, true);
  });

  test('a membership that ran out stops counting', async () => {
    const api = await demo.signup('late_p');
    await demo.db.run('UPDATE users SET patron_until = ? WHERE username = ?', ['2026-01-01T00:00:00.000Z', 'late_p']);
    assert.equal((await api('/auth/me')).body.user.patron, false);
    assert.equal((await api('/patron/stats')).status, 403);
  });

  test('reading stats: twelve months, authors, rating', async () => {
    const api = await demo.signup('stats_p');
    assert.equal((await api('/patron/stats')).status, 403);
    const { ref } = (await api('/patron/checkout', 'POST', { plan: 'month' })).body;
    await api('/patron/confirm', 'POST', { ref });
    const book = (await api('/books/search?q=dune')).body.results[0];
    await demo.db.run('UPDATE books SET page_count = 600 WHERE id = ?', [book.id]);
    await api('/logs', 'POST', { bookId: book.id, readOn: today(), rating: 4, tags: [] });
    await api('/logs', 'POST', { bookId: book.id, readOn: '2001-01-01', rating: 1, tags: [] }); // too long ago
    const s = (await api('/patron/stats')).body;
    assert.equal(s.months.length, 12);
    assert.deepEqual(s.months.at(-1), { month: today().slice(0, 7), n: 1 });
    assert.equal(s.averageRating, 4);
    assert.equal(s.pages, 600);
    assert.deepEqual(s.authors, [{ name: book.author, books: 1 }]);
  });
});

describe('Stripe checkout', () => {
  test('the membership starts only when Stripe itself says it was paid', async () => {
    const api = await live.signup('card_p');
    const { url, ref } = (await api('/patron/checkout', 'POST', { plan: 'year' })).body;
    assert.match(url, /^https:\/\/checkout\.stripe\.com\//);
    assert.equal(sessions.at(-1)?.get('line_items[0][price_data][unit_amount]'), '2400');

    assert.equal((await api('/patron/confirm', 'POST', { ref })).status, 402);
    // A forged webhook changes nothing.
    const forged = { type: 'checkout.session.completed', data: { object: { id: ref, payment_status: 'paid' } } };
    assert.equal((await live.client()('/patron/webhook', 'POST', forged)).status, 200);
    assert.equal((await api('/auth/me')).body.user.patron, false);

    paid.add(ref);
    await live.client()('/patron/webhook', 'POST', forged); // the real one, after paying
    assert.equal((await api('/auth/me')).body.user.patron, true);
    const until = (await api('/patron')).body.until;
    await api('/patron/confirm', 'POST', { ref }); // then the reader comes back too
    assert.equal((await api('/patron')).body.until, until);
    assert.equal((await live.client()('/patron/webhook', 'POST', {})).status, 200);
    assert.equal((await live.db.get('SELECT is_test FROM payments WHERE provider_ref = ?', [ref]))?.is_test, 0);
  });

  test('Stripe not answering is a clear error, and no payment is saved', async (t) => {
    t.mock.method(console, 'error', () => {});
    const api = await live.signup('down_p');
    stripeDown = true;
    t.after(() => (stripeDown = false));
    const before = await live.db.all('SELECT id FROM payments');
    assert.equal((await api('/patron/checkout', 'POST', { plan: 'month' })).status, 502);
    assert.equal((await live.db.all('SELECT id FROM payments')).length, before.length);
  });
});
