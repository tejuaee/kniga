import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../../api';
import { dollars } from '../../money';
import { timeAgo } from '../../time';
import { MonthBars } from '../MonthBars';
import { Loading } from '../States';

/** Admin → Overview: how the site is doing, without opening the database. */
export function AdminOverview() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    api('/admin/overview')
      .then(setData)
      .catch((e) => setError(e instanceof ApiError ? e.message : "Couldn't load the statistics."));
  }, []);

  if (error) return <p className="hint">{error}</p>;
  if (!data) return <Loading />;

  const tiles = [
    { label: 'Members', value: data.members, note: `${data.newMembers} new this week` },
    { label: 'Diary entries', value: data.entries, note: `${data.newEntries} new this week` },
    { label: 'Reviews', value: data.reviews, note: `${data.comments} comments` },
    { label: 'Books', value: data.books, note: `${data.lists} lists` },
    { label: 'Patrons', value: data.patrons, note: 'bought or given' },
    {
      label: 'Income',
      value: dollars(data.incomeCents),
      note: data.testIncomeCents ? `plus ${dollars(data.testIncomeCents)} in test payments` : 'from Patron memberships',
    },
    {
      label: 'Critic requests',
      value: data.pendingCritics,
      note: data.pendingCritics ? <Link to="/admin?tab=critics">Review them</Link> : 'none waiting',
    },
  ];

  return (
    <div className="admin-overview">
      <section className="card-section admin-overview__wide" aria-label="Totals">
        <dl className="admin-tiles">
          {tiles.map((t) => (
            <div key={t.label}>
              <dt>{t.label}</dt>
              <dd>
                <strong>{t.value}</strong>
                <span className="muted small">{t.note}</span>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="card-section">
        <h2 className="section-title">New members</h2>
        <MonthBars months={data.membersByMonth} label="new members" />
      </section>
      <section className="card-section">
        <h2 className="section-title">Books read</h2>
        <MonthBars months={data.entriesByMonth} label="books read" />
      </section>

      <section className="card-section">
        <h2 className="section-title">Most logged books</h2>
        {data.topBooks.length ? (
          <ol className="rank-list">
            {data.topBooks.map((b) => (
              <li key={b.id}>
                <Link to={`/book/${b.id}`} className="plain-link">
                  {b.title}
                </Link>
                <span className="rank-list__n">
                  {b.logs} {b.logs === 1 ? 'log' : 'logs'}
                  {b.average !== null && ` · ${b.average.toFixed(1)} ★`}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted">Nobody has logged a book yet.</p>
        )}
      </section>
      <section className="card-section">
        <h2 className="section-title">Most active readers</h2>
        {data.topReaders.length ? (
          <ol className="rank-list">
            {data.topReaders.map((u) => (
              <li key={u.username}>
                <Link to={`/u/${u.username}`} className="plain-link">
                  {u.username}
                </Link>
                <span className="rank-list__n">
                  {u.logs} {u.logs === 1 ? 'log' : 'logs'}
                </span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted">Nobody has logged a book yet.</p>
        )}
      </section>

      <section className="card-section admin-overview__wide">
        <h2 className="section-title">Latest payments</h2>
        {data.payments.length ? (
          <ul className="rank-list">
            {data.payments.map((p) => (
              <li key={p.id}>
                <span>
                  {p.username ? (
                    <Link to={`/u/${p.username}`} className="plain-link">
                      {p.username}
                    </Link>
                  ) : (
                    <span className="muted">Deleted account</span>
                  )}{' '}
                  {p.test && <span className="badge">Test</span>}
                </span>
                <span className="rank-list__n">
                  {p.plan === 'year' ? '1 year' : '1 month'} · {dollars(p.amountCents)} · {timeAgo(p.paidAt)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">No memberships bought yet.</p>
        )}
      </section>
    </div>
  );
}
