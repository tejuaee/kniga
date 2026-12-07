import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useLog } from '../log-context';
import { Cover } from '../components/Cover';
import { Stars } from '../components/Stars';
import { HeartIcon, PencilIcon, RepeatIcon, ReviewIcon } from '../components/Icons';
import { EmptyState, Loading } from '../components/States';

const PAGE = 50;

/** Letterboxd-style diary: grouped by month, one row per log entry, PAGE entries at a time. */
export function Diary() {
  const { openLog, version } = useLog();
  const [year, setYear] = useState(/** @type {number | 'all'} */ ('all'));
  const [entries, setEntries] = useState(null);
  const [years, setYears] = useState([]);
  const [failed, setFailed] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  const path = (offset) => `/logs?limit=${PAGE}&offset=${offset}${year === 'all' ? '' : `&year=${year}`}`;

  useEffect(() => {
    setFailed(false);
    api(path(0))
      .then((r) => {
        setEntries(r.entries);
        setYears(r.years);
        setHasMore(r.hasMore);
      })
      .catch(() => setFailed(true));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year, version]);

  const more = async () => {
    setLoadingMore(true);
    try {
      const r = await api(path(entries.length));
      const seen = new Set(entries.map((e) => e.id));
      setEntries([...entries, ...r.entries.filter((e) => !seen.has(e.id))]);
      setHasMore(r.hasMore);
    } catch {
      window.alert("Couldn't load more entries. Try again.");
    } finally {
      setLoadingMore(false);
    }
  };

  const months = useMemo(() => {
    const groups = [];
    for (const e of entries ?? []) {
      const date = e.readOn ?? e.createdAt.slice(0, 10);
      const key = date.slice(0, 7);
      let g = groups.find((x) => x.key === key);
      if (!g) {
        const [y, m] = key.split('-').map(Number);
        g = {
          key,
          label: new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }),
          items: [],
        };
        groups.push(g);
      }
      g.items.push(e);
    }
    return groups;
  }, [entries]);

  return (
    <div className="page">
      <div className="section-head">
        <div>
          <p className="eyebrow">Your reading</p>
          <h1 className="serif-title serif-title--xl">Diary</h1>
        </div>
        <label className="select-label">
          <span className="mini-label">Year</span>
          <select
            className="input input--select"
            value={year}
            onChange={(e) => setYear(e.target.value === 'all' ? 'all' : Number(e.target.value))}
          >
            <option value="all">All years</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </label>
      </div>

      {failed ? (
        <EmptyState
          card
          title="Couldn't load your diary"
          action={
            <button className="btn btn--secondary" onClick={() => window.location.reload()}>
              Try again
            </button>
          }
        >
          Check your connection, then try again.
        </EmptyState>
      ) : entries === null ? (
        <Loading />
      ) : entries.length === 0 && year !== 'all' ? (
        <EmptyState
          card
          title={`Nothing logged in ${year}`}
          action={
            <button className="btn btn--secondary" onClick={() => setYear('all')}>
              Show all years
            </button>
          }
        >
          Pick another year, or log a book you read then.
        </EmptyState>
      ) : entries.length === 0 ? (
        <EmptyState
          card
          title="Your diary is empty"
          action={
            <div className="empty__actions">
              <button className="btn btn--primary" onClick={() => openLog()}>
                Log a book
              </button>
              <Link to="/search" className="btn btn--secondary">
                Find a book
              </Link>
            </div>
          }
        >
          Your diary is where every book you read lives, grouped by month. Log a book — with the date you finished it, a
          rating and a review if you like — and it shows up here.
        </EmptyState>
      ) : (
        <div className="card-section diary">
          <table className="diary__table">
            <thead>
              <tr>
                <th>Month</th>
                <th>Day</th>
                <th>Book</th>
                <th>Rating</th>
                <th aria-label="Liked">Like</th>
                <th aria-label="Re-read">Re-read</th>
                <th aria-label="Review">Review</th>
                <th aria-label="Edit" />
              </tr>
            </thead>
            <tbody>
              {months.map((g) =>
                g.items.map((e, i) => {
                  const date = e.readOn ?? e.createdAt.slice(0, 10);
                  return (
                    <tr key={e.id}>
                      <td className="diary__month">{i === 0 && <span className="month-chip">{g.label}</span>}</td>
                      <td className="diary__day">
                        {e.readOn ? (
                          Number(date.slice(8, 10))
                        ) : (
                          <span className="muted" title="No date">
                            —
                          </span>
                        )}
                      </td>
                      <td>
                        <div className="diary__book">
                          <Cover book={e.book} size="xs" />
                          <div>
                            <Link to={`/book/${e.book.id}`} className="diary__title">
                              {e.book.title}
                            </Link>
                            {e.book.year && <span className="muted"> {e.book.year}</span>}
                            <div className="muted small">{e.book.author}</div>
                            {e.tags.length > 0 && (
                              <div className="tag-row">
                                {e.tags.map((t) => (
                                  <span key={t} className="tag tag--sm">
                                    {t}
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td>
                        {e.rating ? <Stars value={e.rating} size={14} compact /> : <span className="muted">—</span>}
                      </td>
                      <td>{e.liked && <HeartIcon size={16} className="heart" />}</td>
                      <td>{e.isReread && <RepeatIcon size={16} className="muted" />}</td>
                      <td>
                        {e.review && (
                          <span title={e.hasSpoiler ? 'Review contains spoilers' : 'Has a review'}>
                            <ReviewIcon size={16} className={e.hasSpoiler ? 'heart' : 'muted'} />
                          </span>
                        )}
                      </td>
                      <td>
                        <button
                          className="icon-btn"
                          onClick={() => openLog({ entry: e })}
                          aria-label={`Edit entry for ${e.book.title}`}
                        >
                          <PencilIcon />
                        </button>
                      </td>
                    </tr>
                  );
                }),
              )}
            </tbody>
          </table>
          {hasMore && (
            <div className="feed__more">
              <button className="btn btn--secondary" onClick={more} disabled={loadingMore}>
                {loadingMore ? 'Loading…' : 'Show older entries'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
