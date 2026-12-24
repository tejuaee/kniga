import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../api';
import { useAuth } from '../auth';
import { MonthBars } from '../components/MonthBars';
import { Loading, LoadError } from '../components/States';
import { dollars } from '../money';

const message = (e) => (e instanceof ApiError ? e.message : 'Could not reach Kniga. Check your connection.');

/**
 * `/patron`: buy a membership; Patrons also get their reading stats here. Checkout sends readers back with
 * ?session=<id> (Stripe), or to ?test=<ref>&plan=<id> for the demo checkout.
 */
export function Patron() {
  const { refresh } = useAuth();
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const session = params.get('session');
  const test = params.get('test');

  const load = () => api('/patron').then(setData).catch(setError);

  const confirm = async (ref) => {
    try {
      await api('/patron/confirm', 'POST', { ref });
      await Promise.all([refresh(), load()]);
      setNotice('Thank you! Your Patron membership is active.');
    } catch (e) {
      setNotice(message(e));
    }
    setParams({}, { replace: true });
  };

  useEffect(() => {
    load();
  }, []);
  useEffect(() => {
    if (session) confirm(session);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session]);

  if (error) return <LoadError error={error} what="page" />;
  if (!data || session) return <Loading page label={session ? 'Checking your payment…' : undefined} />;

  const plan = data.plans.find((p) => p.id === params.get('plan'));
  if (test && plan)
    return <TestCheckout plan={plan} onPay={() => confirm(test)} onCancel={() => setParams({}, { replace: true })} />;

  return (
    <div className="page patron-page">
      <section>
        <p className="eyebrow">Support Kniga</p>
        <h1 className="serif-title serif-title--xl">{data.patron ? 'You’re a Patron' : 'Become a Patron'}</h1>
        <p className="lead">
          {!data.patron
            ? 'Kniga is free to use. Patrons pay for the servers and get a little extra.'
            : data.until
              ? `Your membership runs until ${new Date(data.until).toLocaleDateString('en', { day: 'numeric', month: 'long', year: 'numeric' })}.`
              : 'Your membership has no end date. Thank you for supporting Kniga.'}
        </p>
        {notice && <p role="status">{notice}</p>}
      </section>
      {data.patron && <ReadingStats />}
      {(!data.patron || data.until) && <Offer data={data} />}
    </div>
  );
}

function Offer({ data }) {
  const [choice, setChoice] = useState('year');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const buy = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { url } = await api('/patron/checkout', 'POST', { plan: choice });
      window.location.assign(url);
    } catch (err) {
      setError(message(err));
      setBusy(false);
    }
  };

  return (
    <section className="card-section">
      <h2 className="section-title">{data.patron ? 'Add more time' : 'What you get'}</h2>
      {!data.patron && (
        <ul className="patron-perks">
          <li>
            <strong>Reading stats.</strong> Books per month, pages, and the authors you read most.
          </li>
          <li>
            <strong>A profile cover.</strong> A wide picture across the top of your profile.
          </li>
          <li>
            <strong>A Patron badge</strong> next to your name on your profile.
          </li>
        </ul>
      )}
      <form onSubmit={buy}>
        <fieldset className="patron-plans">
          <legend className="visually-hidden">Choose a plan</legend>
          {data.plans.map((p) => (
            <label key={p.id} className="patron-plan">
              <input type="radio" name="plan" value={p.id} checked={choice === p.id} onChange={() => setChoice(p.id)} />
              <span>{p.name}</span>
              <span className="patron-plan__price">{dollars(p.priceCents)}</span>
              <span className="muted small">
                {p.months > 1 ? `${dollars(p.priceCents / p.months)} a month` : 'One month at a time'}
              </span>
            </label>
          ))}
        </fieldset>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="patron-foot">
          <button className="btn btn--primary" disabled={busy || !data.mode}>
            {!data.mode ? 'Not on sale yet' : busy ? 'Opening checkout…' : 'Continue to payment'}
          </button>
          <p className="muted small">
            {data.mode === 'demo' ? 'Test mode: no real money is taken.' : 'You pay once. Nothing renews by itself.'}
          </p>
        </div>
      </form>
    </section>
  );
}

/** Stands in for the payment provider's page while no real one is connected. Never asks for card details. */
function TestCheckout({ plan, onPay, onCancel }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="page patron-page">
      <section className="card-section">
        <p className="eyebrow">Test checkout</p>
        <h1 className="serif-title serif-title--xl">Kniga Patron, {plan.name}</h1>
        <p className="patron-plan__price patron-total">{dollars(plan.priceCents)}</p>
        <p className="muted">This page stands in for a real payment page. No card is needed and no money is taken.</p>
        <div className="patron-foot">
          <button
            className="btn btn--primary"
            disabled={busy}
            onClick={() => {
              setBusy(true);
              onPay();
            }}
          >
            {busy ? 'Paying…' : 'Pay with test money'}
          </button>
          <button className="btn btn--ghost" disabled={busy} onClick={onCancel}>
            Cancel
          </button>
        </div>
      </section>
    </div>
  );
}

function ReadingStats() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    api('/patron/stats')
      .then(setStats)
      .catch((e) => setError(message(e)));
  }, []);

  const total = stats?.months.reduce((sum, m) => sum + m.n, 0);
  return (
    <section className="card-section">
      <div className="section-head">
        <h2 className="section-title">Your last twelve months</h2>
      </div>
      {error ? (
        <p className="hint">{error}</p>
      ) : !stats ? (
        <Loading />
      ) : !total ? (
        <p className="muted">
          Log a book with the date you read it and your stats start here. <Link to="/diary">Open your diary</Link>
        </p>
      ) : (
        <div className="patron-stats">
          <MonthBars months={stats.months} label="books read" />
          <dl className="admin-tiles" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
            <div>
              <dt>Books read</dt>
              <dd>
                <strong>{total}</strong>
                <span className="muted small">re-reads included</span>
              </dd>
            </div>
            <div>
              <dt>Average rating</dt>
              <dd>
                <strong>{stats.averageRating === null ? '–' : `${stats.averageRating.toFixed(1)} ★`}</strong>
              </dd>
            </div>
            {stats.pages > 0 && (
              <div>
                <dt>Pages</dt>
                <dd>
                  <strong>{stats.pages.toLocaleString('en')}</strong>
                  {stats.booksWithPages < total && (
                    <span className="muted small">
                      page count known for {stats.booksWithPages} of {total}
                    </span>
                  )}
                </dd>
              </div>
            )}
          </dl>
          <div>
            <h3 className="mini-label">Authors you read most</h3>
            <ol className="rank-list">
              {stats.authors.map((a) => (
                <li key={a.name}>
                  <span>{a.name}</span>
                  <span className="rank-list__n">
                    {a.books} {a.books === 1 ? 'book' : 'books'}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </section>
  );
}
