import { useEffect, useId, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api, ApiError } from '../api';
import { useAuth } from '../auth';
import { Cover } from '../components/Cover';
import { Modal } from '../components/Modal';
import { TextField } from '../components/Fields';
import { BookSearch } from '../components/LogModal';
import { ChevronIcon, HeartIcon, HeartOutlineIcon, PencilIcon, PlusIcon, XIcon } from '../components/Icons';
import { Comments } from '../components/Comments';

const TITLE_MAX = 100;
const DESCRIPTION_MAX = 2000;

const errorText = (e, fallback) => (e instanceof ApiError ? e.message : fallback);

/** The first four books fanned out, Letterboxd-style. Empty slots are blank paper. */
function CoverStack({ books }) {
  return (
    <div className="list-stack" aria-hidden="true">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="list-stack__cover" style={{ zIndex: 4 - i }}>
          {books[i] && <Cover book={books[i]} size="lg" />}
        </div>
      ))}
    </div>
  );
}

const PrivateBadge = () => <span className="badge">Private</span>;

/** ♥ for a list, with the count. `onChange` gets { likes, comments, likedByMe } back from the server. */
function ListLikeButton({ listId, social, onChange }) {
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    setBusy(true);
    try {
      onChange(await api(`/lists/${listId}/like`, social.likedByMe ? 'DELETE' : 'PUT'));
    } catch {
      // leave it as it was
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      type="button"
      className={`social-btn${social.likedByMe ? ' social-btn--on' : ''}`}
      onClick={toggle}
      disabled={busy}
      aria-pressed={social.likedByMe}
      aria-label={social.likedByMe ? 'Remove like' : 'Like this list'}
    >
      {social.likedByMe ? <HeartIcon size={16} /> : <HeartOutlineIcon size={16} />}
      <span>{social.likes}</span>
    </button>
  );
}

// ---------- create / edit form
/**
 * Create / edit a list's name, description and visibility.
 * @param {object} props
 * @param {{ title?: string, description?: string, isPublic?: boolean }} [props.initial]
 * @param {string} props.title
 * @param {string} props.submitLabel
 * @param {(values: { title: string, description: string, isPublic: boolean }) => Promise<void>} props.onSave
 * @param {() => void} props.onClose
 */
export function ListFormModal({ initial, title, submitLabel, onSave, onClose }) {
  const [name, setName] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [isPublic, setIsPublic] = useState(initial?.isPublic ?? true);
  const [fields, setFields] = useState(/** @type {Record<string, string>} */ ({}));
  const [error, setError] = useState(null);
  const [saving, setSaving] = useState(false);
  const descId = useId();

  const submit = async (e) => {
    e.preventDefault();
    setFields({});
    setError(null);
    if (!name.trim()) return setFields({ title: 'Give the list a name.' });
    setSaving(true);
    try {
      await onSave({ title: name.trim(), description: description.trim(), isPublic });
    } catch (err) {
      setFields(err instanceof ApiError ? err.fields : {});
      setError(errorText(err, 'Could not save the list.'));
      setSaving(false);
    }
  };

  return (
    <Modal onClose={onClose} labelledBy="list-form-title">
      <form className="list-form" onSubmit={submit}>
        <p className="eyebrow">Lists</p>
        <h2 id="list-form-title" className="serif-title">
          {title}
        </h2>
        {error && <p className="form-error">{error}</p>}
        <TextField label="Name" value={name} onChange={setName} error={fields.title} maxLength={TITLE_MAX} autoFocus />
        <div className="field">
          <label htmlFor={descId}>Description</label>
          <textarea
            id={descId}
            className="input textarea textarea--short"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={DESCRIPTION_MAX}
            placeholder="What ties these books together?"
          />
          {fields.description && <p className="field-error">{fields.description}</p>}
        </div>
        <label className="check">
          <input type="checkbox" checked={!isPublic} onChange={(e) => setIsPublic(!e.target.checked)} />
          <span>
            Private <span className="muted small">— only you can see it</span>
          </span>
        </label>
        <div className="list-form__actions">
          <button type="button" className="btn btn--ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn--primary" disabled={saving}>
            {saving ? 'Saving…' : submitLabel}
          </button>
        </div>
      </form>
    </Modal>
  );
}

// ---------- profile tab: a reader's lists
export function ProfileLists({ username, isMe }) {
  const navigate = useNavigate();
  const [lists, setLists] = useState(null);
  const [error, setError] = useState(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    setLists(null);
    api(`/lists?user=${encodeURIComponent(username)}`)
      .then((r) => setLists(r.lists))
      .catch((e) => setError(errorText(e, 'Could not load lists.')));
  }, [username]);

  const create = async (values) => {
    const { list } = await api('/lists', 'POST', values);
    navigate(`/list/${list.id}`);
  };

  return (
    <section>
      <div className="profile-head">
        <h2 className="section-title">Lists</h2>
        {isMe && (
          <button className="btn btn--secondary btn--sm" onClick={() => setCreating(true)}>
            <PlusIcon size={14} /> New list
          </button>
        )}
      </div>
      {error && <p className="form-error">{error}</p>}
      {!lists && !error && <p className="hint">Loading…</p>}
      {lists && !lists.length && (
        <div className="empty">
          <p className="muted">
            {isMe
              ? 'Group books any way you like: a reading plan, all-time favourites, a theme.'
              : `${username} has no public lists yet.`}
          </p>
          {isMe && (
            <button className="btn btn--secondary btn--sm" onClick={() => setCreating(true)}>
              Start your first list
            </button>
          )}
        </div>
      )}
      {lists && lists.length > 0 && (
        <ul className="list-grid">
          {lists.map((l) => (
            <li key={l.id}>
              <Link to={`/list/${l.id}`} className="list-card">
                <CoverStack books={l.preview} />
                <span className="list-card__title">{l.title}</span>
                <span className="muted small">
                  {l.bookCount} {l.bookCount === 1 ? 'book' : 'books'} {!l.isPublic && <PrivateBadge />}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {creating && (
        <ListFormModal title="New list" submitLabel="Create list" onSave={create} onClose={() => setCreating(false)} />
      )}
    </section>
  );
}

// ---------- /list/:id
export function ListPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [list, setList] = useState(null);
  const [comments, setComments] = useState([]);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [library, setLibrary] = useState([]);

  useEffect(() => {
    setList(null);
    setError(null);
    api(`/lists/${id}`)
      .then((r) => {
        setList(r.list);
        setComments(r.comments);
      })
      .catch((e) => setError(errorText(e, 'Could not load this list.')));
  }, [id]);

  // Jump to the comments when arriving from a "comment" notification
  useEffect(() => {
    if (list && window.location.hash === '#comments') document.getElementById('comments')?.scrollIntoView();
  }, [list]);

  // The book picker suggests books from your diary before you type.
  useEffect(() => {
    if (!adding) return;
    api('/logs?limit=100')
      .then((r) => {
        const seen = new Set();
        setLibrary(r.entries.map((e) => e.book).filter((b) => !seen.has(b.id) && seen.add(b.id)));
      })
      .catch(() => {});
  }, [adding]);

  /** Run a change; the server answers with the updated list. On failure keep what we had and say why. */
  const change = async (path, method, body, optimistic) => {
    setNotice(null);
    const prev = list;
    if (optimistic) setList(optimistic);
    try {
      const r = await api(path, method, body);
      setList(r.list);
    } catch (e) {
      setList(prev);
      setNotice(errorText(e, 'Could not save that change.'));
    }
  };

  if (error)
    return (
      <div className="page">
        <div className="empty card-section">
          <p className="serif-title">{error}</p>
          <Link to="/" className="section-link">
            Back home
          </Link>
        </div>
      </div>
    );
  if (!list)
    return (
      <div className="page">
        <p className="hint">Loading…</p>
      </div>
    );

  const ids = list.books.map((b) => b.id);
  const move = (from, to) => {
    if (to < 0 || to >= ids.length) return;
    const books = list.books.slice();
    [books[from], books[to]] = [books[to], books[from]];
    change(`/lists/${list.id}/order`, 'PUT', { bookIds: books.map((b) => b.id) }, { ...list, books });
  };
  const remove = (book) =>
    change(`/lists/${list.id}/items/${book.id}`, 'DELETE', undefined, {
      ...list,
      books: list.books.filter((b) => b.id !== book.id),
    });
  const add = (book) => {
    setAdding(false);
    if (ids.includes(book.id)) return setNotice(`${book.title} is already in this list.`);
    change(`/lists/${list.id}/items`, 'POST', { bookId: book.id });
  };
  const destroy = async () => {
    if (!window.confirm(`Delete "${list.title}"? This can't be undone.`)) return;
    try {
      await api(`/lists/${list.id}`, 'DELETE');
      navigate(`/u/${list.owner.username}/lists`);
    } catch (e) {
      setNotice(errorText(e, 'Could not delete the list.'));
    }
  };

  return (
    <div className="page list-page">
      <header className="list-page__head">
        <p className="eyebrow">
          List by <Link to={`/u/${list.owner.username}/lists`}>{list.owner.username}</Link>
        </p>
        <h1 className="serif-title serif-title--xl">
          {list.title} {!list.isPublic && <PrivateBadge />}
        </h1>
        {list.description && <p className="lead list-page__description">{list.description}</p>}
        <div className="list-page__meta">
          <ListLikeButton
            listId={list.id}
            social={list.social}
            onChange={(social) => setList((l) => ({ ...l, social }))}
          />
          <span className="muted small">
            {list.books.length} {list.books.length === 1 ? 'book' : 'books'} ·{' '}
            {list.social.likes === 1 ? '1 like' : `${list.social.likes} likes`}
          </span>
        </div>
        {list.isMine && (
          <div className="list-page__actions">
            <button className="btn btn--primary btn--sm" onClick={() => setAdding(true)}>
              <PlusIcon size={14} /> Add a book
            </button>
            <button className="btn btn--ghost btn--sm" onClick={() => setEditing(true)}>
              <PencilIcon size={14} /> Edit
            </button>
            <button className="btn btn--ghost btn--sm list-page__delete" onClick={destroy}>
              Delete list
            </button>
          </div>
        )}
      </header>

      {notice && <p className="form-error">{notice}</p>}

      {list.books.length ? (
        <ol className="list-books">
          {list.books.map((b, i) => (
            <li key={b.id} className="list-books__item">
              <span className="list-books__rank">{i + 1}</span>
              <Link to={`/book/${b.id}`} className="list-books__cover">
                <Cover book={b} size="xs" />
              </Link>
              <div className="list-books__text">
                <Link to={`/book/${b.id}`} className="list-books__title">
                  {b.title}
                </Link>
                <span className="muted small">{[b.author, b.year].filter(Boolean).join(' · ')}</span>
              </div>
              {list.isMine && (
                <div className="list-books__controls">
                  <button
                    className="icon-btn"
                    onClick={() => move(i, i - 1)}
                    disabled={i === 0}
                    aria-label={`Move ${b.title} up`}
                  >
                    <ChevronIcon dir="up" size={16} />
                  </button>
                  <button
                    className="icon-btn"
                    onClick={() => move(i, i + 1)}
                    disabled={i === list.books.length - 1}
                    aria-label={`Move ${b.title} down`}
                  >
                    <ChevronIcon dir="down" size={16} />
                  </button>
                  <button className="icon-btn" onClick={() => remove(b)} aria-label={`Remove ${b.title} from the list`}>
                    <XIcon size={16} />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ol>
      ) : (
        <div className="empty card-section">
          <p className="muted">{list.isMine ? 'No books yet. Add one to get started.' : 'This list is empty.'}</p>
        </div>
      )}

      <Comments
        postPath={`/lists/${list.id}/comments`}
        placeholder="Say something about this list"
        comments={comments}
        onChange={(next) => {
          setComments(next);
          setList((l) => ({ ...l, social: { ...l.social, comments: next.length } }));
        }}
      />

      {adding && (
        <Modal onClose={() => setAdding(false)} labelledBy="log-title">
          <BookSearch
            eyebrow={list.title}
            title="Add a book to this list"
            suggestions={library}
            onPick={add}
            badge={(book) => (ids.includes(book.id) ? 'In this list' : null)}
          />
        </Modal>
      )}
      {editing && (
        <ListFormModal
          initial={list}
          title="Edit list"
          submitLabel="Save"
          onClose={() => setEditing(false)}
          onSave={async (values) => {
            const r = await api(`/lists/${list.id}`, 'PATCH', values);
            setList(r.list);
            setEditing(false);
          }}
        />
      )}
    </div>
  );
}

// ---------- book page: "Add to list…"
export function AddToListModal({ book, onClose }) {
  const { user } = useAuth();
  const [lists, setLists] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    api(`/lists?user=${encodeURIComponent(user.username)}&book=${book.id}`)
      .then((r) => setLists(r.lists))
      .catch((e) => setError(errorText(e, 'Could not load your lists.')));
  }, [user.username, book.id]);

  const toggle = async (l) => {
    setBusy(l.id);
    setError(null);
    try {
      if (l.hasBook) await api(`/lists/${l.id}/items/${book.id}`, 'DELETE');
      else await api(`/lists/${l.id}/items`, 'POST', { bookId: book.id });
      setLists(
        lists.map((x) =>
          x.id === l.id ? { ...x, hasBook: !l.hasBook, bookCount: x.bookCount + (l.hasBook ? -1 : 1) } : x,
        ),
      );
    } catch (e) {
      setError(errorText(e, 'Could not update the list.'));
    } finally {
      setBusy(null);
    }
  };

  if (creating)
    return (
      <ListFormModal
        title="New list"
        submitLabel={`Create with ${book.title.length > 24 ? 'this book' : book.title}`}
        onClose={() => setCreating(false)}
        onSave={async (values) => {
          const { list } = await api('/lists', 'POST', { ...values, bookIds: [book.id] });
          setLists([{ ...list, hasBook: true }, ...(lists ?? [])]);
          setCreating(false);
        }}
      />
    );

  return (
    <Modal onClose={onClose} labelledBy="add-to-list-title">
      <div className="add-to-list">
        <p className="eyebrow">{book.title}</p>
        <h2 id="add-to-list-title" className="serif-title">
          Add to a list
        </h2>
        {error && <p className="form-error">{error}</p>}
        {!lists && !error && <p className="hint">Loading…</p>}
        {lists && !lists.length && <p className="muted">You don't have any lists yet.</p>}
        {lists && lists.length > 0 && (
          <ul className="add-to-list__lists">
            {lists.map((l) => (
              <li key={l.id}>
                <label className="check add-to-list__row">
                  <input
                    type="checkbox"
                    checked={Boolean(l.hasBook)}
                    disabled={busy === l.id}
                    onChange={() => toggle(l)}
                  />
                  <span className="add-to-list__name">{l.title}</span>
                  <span className="muted small">
                    {l.bookCount} {l.bookCount === 1 ? 'book' : 'books'} {!l.isPublic && <PrivateBadge />}
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
        <div className="list-form__actions">
          <button className="btn btn--secondary btn--sm" onClick={() => setCreating(true)}>
            <PlusIcon size={14} /> New list
          </button>
          <button className="btn btn--primary btn--sm" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </Modal>
  );
}
