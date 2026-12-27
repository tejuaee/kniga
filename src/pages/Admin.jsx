import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../api';
import { useAuth } from '../auth';
import { Avatar } from '../components/Avatar';
import { AdminBooks } from '../components/admin/AdminBooks';
import { AdminOverview } from '../components/admin/AdminOverview';
import { CriticBadge } from '../components/CriticBadge';
import { EmptyState, Loading, PageError } from '../components/States';
import { timeAgo } from '../time';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'books', label: 'Books' },
  { id: 'members', label: 'Members' },
  { id: 'reviews', label: 'Reviews' },
  { id: 'comments', label: 'Comments' },
  { id: 'critics', label: 'Critic requests' },
];

/** `/admin`: statistics, the book catalog, members, moderation and critic requests. Admins only. */
export function Admin() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'overview';

  if (user.role !== 'admin')
    return (
      <PageError title="Admins only" code="403">
        This page is for Kniga's admins.
      </PageError>
    );

  return (
    <div className="page admin">
      <div className="section-head">
        <div>
          <p className="eyebrow">Kniga</p>
          <h1 className="serif-title serif-title--xl">Admin</h1>
        </div>
      </div>

      <div className="search-tabs admin__tabs" role="tablist" aria-label="Admin sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            className="search-tabs__tab"
            aria-selected={tab === t.id}
            onClick={() => setParams(t.id === 'overview' ? {} : { tab: t.id }, { replace: true })}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="admin__panel">
        {tab === 'overview' && <AdminOverview />}
        {tab === 'books' && <AdminBooks />}
        {tab === 'members' && <Members />}
        {tab === 'reviews' && <Moderation key="reviews" kind="reviews" />}
        {tab === 'comments' && <Moderation key="comments" kind="comments" />}
        {tab === 'critics' && <CriticRequests />}
      </div>
    </div>
  );
}

const message = (e, fallback) => (e instanceof ApiError ? e.message : fallback);

// ---------- critic requests
const STATUSES = [
  { id: 'pending', label: 'Waiting' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
];

function CriticRequests() {
  const [status, setStatus] = useState('pending');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    setData(null);
    setError(null);
    api(`/admin/critic-requests?status=${status}`)
      .then(setData)
      .catch((e) => setError(message(e, "Couldn't load the requests.")));
  }, [status]);

  const decide = async (request, action) => {
    const name = request.user.username;
    if (action === 'reject' && !window.confirm(`Reject ${name}'s request? They'll be told and can ask again.`)) return;
    setBusy(request.id);
    try {
      await api(`/admin/critic-requests/${request.id}/${action}`, 'POST');
      setData({
        requests: data.requests.filter((r) => r.id !== request.id),
        pending: Math.max(0, data.pending - 1),
      });
    } catch (e) {
      window.alert(message(e, "Couldn't save that. Try again."));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="card-section">
      <div className="section-head">
        <h2 className="section-title">Critic requests{data?.pending ? ` · ${data.pending} waiting` : ''}</h2>
        <div className="sort-toggle" role="group" aria-label="Show requests">
          {STATUSES.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`sort-toggle__btn${status === s.id ? ' is-on' : ''}`}
              aria-pressed={status === s.id}
              onClick={() => setStatus(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {error ? (
        <p className="hint">{error}</p>
      ) : !data ? (
        <Loading />
      ) : data.requests.length === 0 ? (
        <EmptyState title={status === 'pending' ? 'No requests waiting' : `No ${status} requests`}>
          {status === 'pending' ? 'When a reader asks to be verified as a critic, their request shows up here.' : null}
        </EmptyState>
      ) : (
        <ul className="admin-list">
          {data.requests.map((r) => (
            <li key={r.id} className="admin-item">
              <Link to={`/u/${r.user.username}`} aria-label={r.user.username}>
                <Avatar user={r.user} size={40} />
              </Link>
              <div className="admin-item__body">
                <div className="admin-item__head">
                  <Link to={`/u/${r.user.username}`} className="plain-link">
                    <strong>{r.user.username}</strong>
                  </Link>
                  <CriticBadge user={r.user} />
                  <span className="muted small">
                    sent {timeAgo(r.createdAt)}
                    {r.reviewedAt ? ` · ${r.status} ${timeAgo(r.reviewedAt)}` : ''}
                  </span>
                </div>
                <blockquote className="critic-status__note">{r.note}</blockquote>
                <ul className="critic-status__links">
                  {r.links.map((l) => (
                    <li key={l}>
                      <a href={l} target="_blank" rel="noopener noreferrer nofollow">
                        {l}
                      </a>
                    </li>
                  ))}
                </ul>
                {r.status === 'pending' && (
                  <div className="admin-item__actions">
                    <button
                      className="btn btn--primary btn--sm"
                      disabled={busy === r.id}
                      onClick={() => decide(r, 'approve')}
                    >
                      Approve
                    </button>
                    <button
                      className="btn btn--ghost btn--sm"
                      disabled={busy === r.id}
                      onClick={() => decide(r, 'reject')}
                    >
                      Reject
                    </button>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// ---------- reviews and comments
const MODERATION = {
  reviews: {
    title: 'Newest reviews',
    search: 'Search reviews',
    placeholder: 'Words in the review, a username, or a book',
    remove: 'Remove text',
    confirm: (name) => `Remove the text of ${name}'s review? Their diary entry and rating stay. This can't be undone.`,
  },
  comments: {
    title: 'Newest comments',
    search: 'Search comments',
    placeholder: 'Words in the comment, or a username',
    remove: 'Delete',
    confirm: (name) => `Delete this comment by ${name}? This can't be undone.`,
  },
};

/** @param {{ kind: 'reviews' | 'comments' }} props */
function Moderation({ kind }) {
  const text = MODERATION[kind];
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const path = (before) => `/admin/${kind}?q=${encodeURIComponent(query)}${before ? `&before=${before}` : ''}`;

  useEffect(() => {
    setData(null);
    setError(null);
    api(path())
      .then(setData)
      .catch((e) => setError(message(e, `Couldn't load ${kind}.`)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const more = async () => {
    setLoadingMore(true);
    try {
      const r = await api(path(data.nextBefore));
      setData({ [kind]: [...data[kind], ...r[kind]], nextBefore: r.nextBefore });
    } catch (e) {
      window.alert(message(e, `Couldn't load more ${kind}.`));
    } finally {
      setLoadingMore(false);
    }
  };

  const remove = async (c) => {
    if (!window.confirm(text.confirm(c.user.username))) return;
    try {
      await api(`/admin/${kind}/${c.id}`, 'DELETE');
      setData({ ...data, [kind]: data[kind].filter((x) => x.id !== c.id) });
    } catch (e) {
      window.alert(message(e, "Couldn't remove it. Try again."));
    }
  };

  return (
    <section className="card-section">
      <div className="section-head">
        <h2 className="section-title">{text.title}</h2>
      </div>
      <form
        className="admin-search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(q.trim());
        }}
      >
        <label htmlFor="admin-text-q" className="visually-hidden">
          {text.search}
        </label>
        <input
          id="admin-text-q"
          className="input"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={text.placeholder}
        />
        <button className="btn btn--secondary btn--sm">Search</button>
      </form>

      {error ? (
        <p className="hint">{error}</p>
      ) : !data ? (
        <Loading />
      ) : data[kind].length === 0 ? (
        <EmptyState title={query ? `No ${kind} match “${query}”` : `No ${kind} yet`} />
      ) : (
        <>
          <ul className="comments">
            {data[kind].map((c) => (
              <li key={c.id} className="comment">
                <Link to={`/u/${c.user.username}`} aria-label={c.user.username}>
                  <Avatar user={c.user} size={32} />
                </Link>
                <div className="comment__body">
                  <div className="comment__head">
                    <Link to={`/u/${c.user.username}`} className="plain-link">
                      <strong>{c.user.username}</strong>
                    </Link>
                    <CriticBadge user={c.user} />
                    <span className="muted small">
                      on{' '}
                      {c.on.type === 'entry' ? (
                        <Link to={`/entry/${c.on.id}#comments`}>a review of {c.on.title ?? 'a book'}</Link>
                      ) : (
                        <Link to={`/list/${c.on.id}#comments`}>the list {c.on.title ?? ''}</Link>
                      )}{' '}
                      · {timeAgo(c.createdAt)}
                    </span>
                  </div>
                  <p className="comment__text">{c.body}</p>
                </div>
                <button className="btn btn--ghost btn--sm admin-item__delete" onClick={() => remove(c)}>
                  {text.remove}
                </button>
              </li>
            ))}
          </ul>
          {data.nextBefore && (
            <div className="feed__more">
              <button className="btn btn--secondary" onClick={more} disabled={loadingMore}>
                {loadingMore ? 'Loading…' : 'Show older'}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}

// ---------- members
function Members() {
  const { user: me } = useAuth();
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [users, setUsers] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);

  useEffect(() => {
    setUsers(null);
    setError(null);
    api(`/admin/users?q=${encodeURIComponent(query)}`)
      .then((r) => setUsers(r.users))
      .catch((e) => setError(message(e, "Couldn't load members.")));
  }, [query]);

  const save = async (u, path, method, body) => {
    setBusy(u.id);
    try {
      const r = await api(`/admin/users/${u.id}/${path}`, method, body);
      setUsers((all) => all.map((x) => (x.id === u.id ? r.user : x)));
    } catch (e) {
      window.alert(message(e, "Couldn't save that. Try again."));
    } finally {
      setBusy(null);
    }
  };
  const changeRole = (u, role) => {
    if (role === 'admin' && !window.confirm(`Make ${u.username} an admin? They'll be able to do everything you can.`))
      return;
    save(u, 'role', 'PUT', { role });
  };
  const togglePatron = (u) => {
    if (u.patronUntil && !window.confirm(`${u.username} paid for this membership. End it now? It isn't refunded here.`))
      return;
    save(u, 'patron', u.patron ? 'DELETE' : 'PUT');
  };
  const toggleSuspended = (u) => {
    if (
      !u.suspended &&
      !window.confirm(
        `Suspend ${u.username}? They're logged out and can't log in until you lift it. Nothing is deleted.`,
      )
    )
      return;
    save(u, 'suspension', u.suspended ? 'DELETE' : 'PUT');
  };

  return (
    <section className="card-section">
      <div className="section-head">
        <h2 className="section-title">{query ? 'Members' : 'Newest members'}</h2>
      </div>
      <p className="muted small">
        Suspended members can't log in; their reviews stay. Patrons get a profile cover and reading stats.
      </p>
      <form
        className="admin-search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(q.trim());
        }}
      >
        <label htmlFor="admin-member-q" className="visually-hidden">
          Search members
        </label>
        <input
          id="admin-member-q"
          className="input"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Username or email"
        />
        <button className="btn btn--secondary btn--sm">Search</button>
      </form>

      {error ? (
        <p className="hint">{error}</p>
      ) : !users ? (
        <Loading />
      ) : users.length === 0 ? (
        <EmptyState title={`Nobody matches “${query}”`} />
      ) : (
        <ul className="admin-list">
          {users.map((u) => (
            <li key={u.id} className="admin-item admin-item--row">
              <Avatar user={u} size={36} />
              <div className="admin-item__body">
                <div className="admin-item__head">
                  <Link to={`/u/${u.username}`} className="plain-link">
                    <strong>{u.username}</strong>
                  </Link>
                  <CriticBadge user={u} />
                  {u.role === 'admin' && <span className="badge">Admin</span>}
                  {u.patron && <span className="badge badge--patron">Patron</span>}
                  {u.suspended && <span className="badge badge--suspended">Suspended</span>}
                </div>
                <span className="muted small">
                  {u.email} · joined {timeAgo(u.createdAt)}
                  {u.patronUntil && ` · Patron until ${new Date(u.patronUntil).toLocaleDateString()}`}
                </span>
              </div>
              <div className="admin-item__actions">
                {u.id !== me.id && (
                  <select
                    className="input input--select admin-item__role"
                    aria-label={`Role of ${u.username}`}
                    value={u.role}
                    disabled={busy === u.id}
                    onChange={(e) => changeRole(u, e.target.value)}
                  >
                    <option value="reader">Reader</option>
                    <option value="critic">Critic</option>
                    <option value="admin">Admin</option>
                  </select>
                )}
                <button
                  className={`btn btn--sm ${u.patron ? 'btn--ghost' : 'btn--secondary'}`}
                  disabled={busy === u.id}
                  onClick={() => togglePatron(u)}
                >
                  {u.patron ? 'Remove Patron' : 'Make Patron'}
                </button>
                {u.id !== me.id && u.role !== 'admin' && (
                  <button
                    className="btn btn--ghost btn--sm"
                    disabled={busy === u.id}
                    onClick={() => toggleSuspended(u)}
                  >
                    {u.suspended ? 'Lift suspension' : 'Suspend'}
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
