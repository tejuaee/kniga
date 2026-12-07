import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, ApiError } from '../api';
import { useAuth } from '../auth';
import { Avatar } from '../components/Avatar';
import { CriticBadge } from '../components/CriticBadge';
import { EmptyState, Loading, PageError } from '../components/States';
import { timeAgo } from '../time';

const TABS = [
  { id: 'critics', label: 'Critic requests' },
  { id: 'comments', label: 'Comments' },
  { id: 'members', label: 'Members' },
];

/** `/admin`: decide critic requests, remove inappropriate comments, make readers Patrons. Admins only. */
export function Admin() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const tab = TABS.some((t) => t.id === params.get('tab')) ? params.get('tab') : 'critics';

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

      <div className="search-tabs" role="tablist" aria-label="Admin sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            className="search-tabs__tab"
            aria-selected={tab === t.id}
            onClick={() => setParams(t.id === 'critics' ? {} : { tab: t.id }, { replace: true })}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="admin__panel">
        {tab === 'critics' && <CriticRequests />}
        {tab === 'comments' && <CommentModeration />}
        {tab === 'members' && <Members />}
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

// ---------- comments
function CommentModeration() {
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);

  const path = (before) => `/admin/comments?q=${encodeURIComponent(query)}${before ? `&before=${before}` : ''}`;

  useEffect(() => {
    setData(null);
    setError(null);
    api(path())
      .then(setData)
      .catch((e) => setError(message(e, "Couldn't load comments.")));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query]);

  const more = async () => {
    setLoadingMore(true);
    try {
      const r = await api(path(data.nextBefore));
      setData({ comments: [...data.comments, ...r.comments], nextBefore: r.nextBefore });
    } catch (e) {
      window.alert(message(e, "Couldn't load more comments."));
    } finally {
      setLoadingMore(false);
    }
  };

  const remove = async (c) => {
    if (!window.confirm(`Delete this comment by ${c.user.username}? This can't be undone.`)) return;
    try {
      await api(`/admin/comments/${c.id}`, 'DELETE');
      setData({ ...data, comments: data.comments.filter((x) => x.id !== c.id) });
    } catch (e) {
      window.alert(message(e, "Couldn't delete the comment. Try again."));
    }
  };

  return (
    <section className="card-section">
      <div className="section-head">
        <h2 className="section-title">Newest comments</h2>
      </div>
      <form
        className="admin-search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(q.trim());
        }}
      >
        <label htmlFor="admin-comment-q" className="visually-hidden">
          Search comments
        </label>
        <input
          id="admin-comment-q"
          className="input"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Words in the comment, or a username"
        />
        <button className="btn btn--secondary btn--sm">Search</button>
      </form>

      {error ? (
        <p className="hint">{error}</p>
      ) : !data ? (
        <Loading />
      ) : data.comments.length === 0 ? (
        <EmptyState title={query ? `No comments match “${query}”` : 'No comments yet'} />
      ) : (
        <>
          <ul className="comments">
            {data.comments.map((c) => (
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
                  Delete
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

  const togglePatron = async (u) => {
    setBusy(u.id);
    try {
      const r = await api(`/admin/users/${u.id}/patron`, u.patron ? 'DELETE' : 'PUT');
      setUsers(users.map((x) => (x.id === u.id ? r.user : x)));
    } catch (e) {
      window.alert(message(e, "Couldn't save that. Try again."));
    } finally {
      setBusy(null);
    }
  };

  return (
    <section className="card-section">
      <div className="section-head">
        <h2 className="section-title">{query ? 'Members' : 'Newest members'}</h2>
      </div>
      <p className="muted small">Patrons can put a cover picture across the top of their profile.</p>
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
                </div>
                <span className="muted small">
                  {u.email} · joined {timeAgo(u.createdAt)}
                </span>
              </div>
              <button
                className={`btn btn--sm ${u.patron ? 'btn--ghost' : 'btn--secondary'}`}
                disabled={busy === u.id}
                onClick={() => togglePatron(u)}
              >
                {u.patron ? 'Remove Patron' : 'Make Patron'}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
