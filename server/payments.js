/** @import { Db, PaymentOptions, Row } from './types.js' */
import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { now, one } from './db/index.js';
import { HttpError, h } from './http.js';
import { requireAuth, currentUser, toPublicUser, str } from './auth.js';
import { appUrl } from './mailer.js';
import { createLimiter } from './rate-limit.js';
import { addMonths, fillMonths, lastTwelveMonths } from './months.js';

// Patron membership (/api/patron): how Kniga earns money. A reader pays once for a month or a year; nothing renews
// by itself, and buying again adds to the time that's left.
//
//   GET  /          plans, prices, and the reader's own membership
//   POST /checkout  { plan } → { url, ref }: where to pay
//   POST /confirm   { ref }: back from paying; the membership starts once the payment is verified
//   POST /webhook   Stripe says a checkout finished (for readers who close the tab before coming back)
//   GET  /stats     Patrons only: the reader's last twelve months
//
// Two ways to pay:
//   stripe  STRIPE_SECRET_KEY is set. sk_test_… keys take only Stripe's test cards.
//   demo    PAYMENTS_DEMO=true, or `npm run dev`. A pretend checkout page; saved with is_test = 1.
// With neither, the page says memberships aren't on sale.

export const PLANS = {
  month: { name: '1 month', months: 1, cents: 300 },
  year: { name: '1 year', months: 12, cents: 2400 },
};

const STRIPE = 'https://api.stripe.com/v1/checkout/sessions';

/**
 * @param {boolean} [dev]  started with --dev-guest
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {PaymentOptions | null}
 */
export function paymentsFromEnv(dev = false, env = process.env) {
  if (env.STRIPE_SECRET_KEY) return { mode: 'stripe', secretKey: env.STRIPE_SECRET_KEY };
  if (env.PAYMENTS_DEMO === 'true' || (dev && env.NODE_ENV !== 'production')) return { mode: 'demo' };
  return null;
}

/**
 * @param {Db} db
 * @param {PaymentOptions | null} payments
 */
export function patronRouter(db, payments) {
  const r = Router();
  const checkoutLimiter = createLimiter(20, 10 * 60 * 1000);

  /**
   * One Stripe API call.
   * @param {string} url
   * @param {URLSearchParams} [form]  sent as a POST when given
   */
  async function stripe(url, form) {
    if (payments?.mode !== 'stripe') throw new HttpError(503, 'Card payments are switched off right now.');
    try {
      const res = await (payments.fetch ?? fetch)(url, {
        method: form ? 'POST' : 'GET',
        headers: { Authorization: `Bearer ${payments.secretKey}` },
        body: form,
        signal: AbortSignal.timeout(15_000),
      });
      const body = /** @type {any} */ (await res.json());
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${body?.error?.message ?? ''}`);
      return body;
    } catch (err) {
      console.error('Stripe:', err instanceof Error ? err.message : err);
      throw new HttpError(502, "The payment service isn't answering. Try again in a minute.");
    }
  }

  /**
   * Marks a pending payment paid and adds its months. Only the first call for a payment does anything.
   * @param {Row} payment
   */
  const settle = (payment) =>
    db.transaction(async (tx) => {
      const { changes } = await tx.run(
        `UPDATE payments SET status = 'paid', paid_at = ? WHERE id = ? AND status = 'pending'`,
        [now(), payment.id],
      );
      if (!changes || !payment.user_id) return;
      const user = await one(tx, 'SELECT patron_until FROM users WHERE id = ?', [payment.user_id]);
      const start = (user.patron_until ?? '') > now() ? user.patron_until : now();
      const { months } = PLANS[/** @type {keyof typeof PLANS} */ (payment.plan)];
      await tx.run('UPDATE users SET patron_until = ? WHERE id = ?', [addMonths(start, months), payment.user_id]);
    });

  /**
   * Asks Stripe itself whether a checkout was paid; what the browser or a webhook claims is never enough.
   * @param {Row} payment
   */
  const paidAtStripe = async (payment) =>
    (await stripe(`${STRIPE}/${encodeURIComponent(payment.provider_ref)}`)).payment_status === 'paid';

  // Not signed in: Stripe calls this. The body only says which checkout to look up, so a forged call changes nothing.
  r.post(
    '/webhook',
    h(async (req, res) => {
      const ref = str(req.body?.data?.object?.id);
      const payment = await db.get(
        `SELECT * FROM payments WHERE provider_ref = ? AND provider = 'stripe' AND status = 'pending'`,
        [ref],
      );
      if (payment && (await paidAtStripe(payment))) await settle(payment);
      res.json({ received: true });
    }),
  );

  r.use(requireAuth);

  r.get(
    '/',
    h(async (_req, res) => {
      const row = await one(db, 'SELECT is_patron, patron_until FROM users WHERE id = ?', [currentUser(res).id]);
      res.json({
        mode: payments?.mode ?? null,
        plans: Object.entries(PLANS).map(([id, p]) => ({ id, name: p.name, months: p.months, priceCents: p.cents })),
        patron: currentUser(res).patron,
        // null for a membership an admin gave: it has no end
        until: row.is_patron ? null : row.patron_until,
      });
    }),
  );

  r.post(
    '/checkout',
    h(async (req, res) => {
      const user = currentUser(res);
      const planId = req.body?.plan;
      if (planId !== 'month' && planId !== 'year') throw new HttpError(400, 'Choose a plan.');
      if (!payments) throw new HttpError(503, "Memberships aren't on sale yet.");
      checkoutLimiter.check(String(user.id));
      const plan = PLANS[/** @type {keyof typeof PLANS} */ (planId)];

      let ref = `demo_${randomUUID()}`;
      let url = `/patron?test=${ref}&plan=${planId}`;
      if (payments.mode === 'stripe') {
        const session = await stripe(
          STRIPE,
          new URLSearchParams({
            mode: 'payment',
            'line_items[0][quantity]': '1',
            'line_items[0][price_data][currency]': 'usd',
            'line_items[0][price_data][unit_amount]': String(plan.cents),
            'line_items[0][price_data][product_data][name]': `Kniga Patron, ${plan.name}`,
            client_reference_id: String(user.id),
            customer_email: user.email,
            success_url: `${appUrl()}/patron?session={CHECKOUT_SESSION_ID}`,
            cancel_url: `${appUrl()}/patron`,
          }),
        );
        ref = session.id;
        url = session.url;
      }
      const isTest = payments.mode === 'demo' || !/^(sk|rk)_live_/.test(payments.secretKey);
      await db.run(
        `INSERT INTO payments (user_id, plan, amount_cents, provider, provider_ref, is_test, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [user.id, planId, plan.cents, payments.mode, ref, isTest ? 1 : 0, now()],
      );
      res.status(201).json({ url, ref });
    }),
  );

  r.post(
    '/confirm',
    h(async (req, res) => {
      const user = currentUser(res);
      const payment = await db.get('SELECT * FROM payments WHERE provider_ref = ? AND user_id = ?', [
        str(req.body?.ref),
        user.id,
      ]);
      if (!payment) throw new HttpError(404, 'Payment not found.');
      if (payment.status === 'pending') {
        const paid = payment.provider === 'demo' ? payments?.mode === 'demo' : await paidAtStripe(payment);
        if (!paid) throw new HttpError(402, "This payment hasn't gone through.");
        await settle(payment);
      }
      res.json({ user: toPublicUser(await one(db, 'SELECT * FROM users WHERE id = ?', [user.id])) });
    }),
  );

  // Reading stats: this month and the eleven before it, from diary entries that have a date.
  r.get(
    '/stats',
    h(async (_req, res) => {
      const user = currentUser(res);
      if (!user.patron) throw new HttpError(403, 'Reading stats are for Patrons.');
      const months = lastTwelveMonths();
      const from = `${months[0]}-01`;
      const byMonth = await db.all(
        `SELECT substr(read_on, 1, 7) AS month, COUNT(*) AS n FROM log_entries
         WHERE user_id = ? AND read_on >= ? GROUP BY substr(read_on, 1, 7)`,
        [user.id, from],
      );
      const totals = await one(
        db,
        `SELECT AVG(e.rating) AS average, COALESCE(SUM(b.page_count), 0) AS pages, COUNT(b.page_count) AS with_pages
         FROM log_entries e JOIN books b ON b.id = e.book_id WHERE e.user_id = ? AND e.read_on >= ?`,
        [user.id, from],
      );
      const authors = await db.all(
        `SELECT b.author, COUNT(DISTINCT b.id) AS n FROM log_entries e JOIN books b ON b.id = e.book_id
         WHERE e.user_id = ? AND e.read_on >= ? AND b.author <> ''
         GROUP BY b.author ORDER BY COUNT(DISTINCT b.id) DESC, b.author LIMIT 5`,
        [user.id, from],
      );
      res.json({
        months: fillMonths(months, byMonth),
        averageRating: totals.average,
        pages: Number(totals.pages),
        booksWithPages: Number(totals.with_pages),
        authors: authors.map((a) => ({ name: a.author, books: Number(a.n) })),
      });
    }),
  );

  return r;
}
