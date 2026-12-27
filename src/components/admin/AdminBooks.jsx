import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, ApiError } from '../../api';
import { Cover } from '../Cover';
import { TextField } from '../Fields';
import { Modal } from '../Modal';
import { EmptyState, Loading } from '../States';

const message = (e, fallback) => (e instanceof ApiError ? e.message : fallback);

/** Admin → Books: search the catalog; add, edit and delete books. */
export function AdminBooks() {
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [editing, setEditing] = useState(null); // a book, or {} for a new one
  const [notice, setNotice] = useState(null);

  const load = () =>
    api(`/admin/books?q=${encodeURIComponent(query)}&page=${page}`)
      .then((r) => {
        setData(r);
        setError(null);
      })
      .catch((e) => setError(message(e, "Couldn't load the books.")));

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, page]);

  const saved = (book, isNew) => {
    setEditing(null);
    setNotice({ text: isNew ? 'Added' : 'Saved', book });
    load();
  };

  const remove = async (book) => {
    if (!window.confirm(`Delete “${book.title}” from the catalog? This can't be undone.`)) return;
    setNotice(null);
    try {
      await api(`/admin/books/${book.id}`, 'DELETE');
      await load();
    } catch (e) {
      window.alert(message(e, "Couldn't delete the book. Try again."));
    }
  };

  return (
    <section className="card-section">
      <div className="section-head">
        <h2 className="section-title">{query ? 'Books' : 'Newest books'}</h2>
        <button className="btn btn--primary btn--sm" onClick={() => setEditing({})}>
          Add a book
        </button>
      </div>
      {notice && (
        <p role="status">
          {notice.text}: <Link to={`/book/${notice.book.id}`}>{notice.book.title}</Link>
        </p>
      )}
      <form
        className="admin-search"
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          setQuery(q.trim());
        }}
      >
        <label htmlFor="admin-book-q" className="visually-hidden">
          Search books
        </label>
        <input
          id="admin-book-q"
          className="input"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Title, author or ISBN"
        />
        <button className="btn btn--secondary btn--sm">Search</button>
      </form>

      {error ? (
        <p className="hint">{error}</p>
      ) : !data ? (
        <Loading />
      ) : data.books.length === 0 ? (
        <EmptyState title={query ? `No books match “${query}”` : 'No books here'} />
      ) : (
        <ul className="admin-list">
          {data.books.map((b) => (
            <li key={b.id} className="admin-item admin-item--row">
              <div style={{ width: 36, flex: 'none' }}>
                <Cover book={b} size="xs" />
              </div>
              <div className="admin-item__body">
                <Link to={`/book/${b.id}`} className="plain-link">
                  <strong>{b.title}</strong>
                </Link>
                <div className="muted small">{[b.author, b.year].filter(Boolean).join(' · ') || 'No author'}</div>
              </div>
              <div className="admin-item__actions">
                <button className="btn btn--secondary btn--sm" onClick={() => setEditing(b)}>
                  Edit
                </button>
                <button className="btn btn--ghost btn--sm" onClick={() => remove(b)}>
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {data && (page > 1 || data.hasMore) && (
        <div className="patron-foot">
          <button className="btn btn--ghost btn--sm" disabled={page === 1} onClick={() => setPage(page - 1)}>
            Previous
          </button>
          <span className="muted small">Page {page}</span>
          <button className="btn btn--ghost btn--sm" disabled={!data.hasMore} onClick={() => setPage(page + 1)}>
            Next
          </button>
        </div>
      )}

      {editing && <BookForm book={editing} onSaved={saved} onClose={() => setEditing(null)} />}
    </section>
  );
}

const FIELDS = ['title', 'author', 'year', 'pageCount', 'isbn', 'coverUrl', 'description'];

/** The add / edit dialog. `book` without an id is a new one. */
function BookForm({ book, onSaved, onClose }) {
  const [form, setForm] = useState(() => Object.fromEntries(FIELDS.map((f) => [f, String(book[f] ?? '')])));
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const descriptionId = useId();

  const field = (name) => ({
    value: form[name],
    onChange: (value) => setForm((f) => ({ ...f, [name]: value })),
    error: error?.fields[name],
  });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api(book.id ? `/admin/books/${book.id}` : '/admin/books', book.id ? 'PUT' : 'POST', form);
      onSaved(r.book, !book.id);
    } catch (err) {
      setError(err instanceof ApiError ? err : new ApiError(0, 'Could not reach Kniga. Check your connection.'));
      setBusy(false);
    }
  };

  return (
    <Modal onClose={onClose} labelledBy="book-form-title">
      <form className="book-form" onSubmit={submit} noValidate>
        <h2 id="book-form-title" className="serif-title book-form__wide">
          {book.id ? 'Edit book' : 'Add a book'}
        </h2>
        {error && !Object.keys(error.fields).length && (
          <p className="form-error book-form__wide" role="alert">
            {error.message}
          </p>
        )}
        <div className="book-form__wide">
          <TextField label="Title" {...field('title')} autoFocus />
        </div>
        <div className="book-form__wide">
          <TextField label="Author" {...field('author')} />
        </div>
        <TextField label="Year published" inputMode="numeric" {...field('year')} />
        <TextField label="Pages" inputMode="numeric" {...field('pageCount')} />
        <TextField label="ISBN" {...field('isbn')} />
        <TextField label="Cover picture link" type="url" placeholder="https://" {...field('coverUrl')} />
        <div className="field book-form__wide">
          <label htmlFor={descriptionId}>Description</label>
          <textarea
            id={descriptionId}
            className="input textarea"
            maxLength={2000}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          {error?.fields.description && <p className="field-error">{error.fields.description}</p>}
        </div>
        <div className="patron-foot book-form__wide">
          <button className="btn btn--primary btn--sm" disabled={busy}>
            {busy ? 'Saving…' : book.id ? 'Save changes' : 'Add book'}
          </button>
          <button type="button" className="btn btn--ghost btn--sm" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}
