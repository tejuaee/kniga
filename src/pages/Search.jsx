import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { Cover } from '../components/Cover';
import { SearchIcon } from '../components/Icons';
import { OpenLibrarySearch } from '../components/OpenLibrarySearch';
import { ReaderList, setFollowing } from '../components/ReaderList';
import { EmptyState, Loading } from '../components/States';

const TABS = [
  { id: 'books', label: 'Books', placeholder: 'Title, author or ISBN' },
  { id: 'readers', label: 'Readers', placeholder: 'Username' },
];

/**
 * Two separate searches: books and readers. Only the active tab is queried.
 * Query and tab live in the URL (?q=…&type=readers) so results can be linked and reloaded.
 */
export function Search() {
  const [params, setParams] = useSearchParams();
  const urlQ = params.get('q') ?? '';
  const tab = params.get('type') === 'readers' ? 'readers' : 'books';
  const [q, setQ] = useState(urlQ);
  const [results, setResults] = useState(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const inputRef = useRef(null);

  // Nav search submits a new ?q= while this page is open. Keep in-progress spaces while typing.
  useEffect(() => setQ((cur) => (cur.trim() === urlQ ? cur : urlQ)), [urlQ]);
  useEffect(() => inputRef.current?.focus(), [tab]);

  const writeUrl = (query, t) => {
    const next = {};
    if (query) next.q = query;
    if (t === 'readers') next.type = 'readers';
    setParams(next, { replace: true });
  };

  useEffect(() => {
    const query = q.trim();
    if (query !== urlQ) writeUrl(query, tab);
    setResults(null);
    if (query.length < 2) return;

    let cancelled = false;
    const t = setTimeout(async () => {
      const enc = encodeURIComponent(query);
      let r;
      try {
        if (tab === 'books') {
          const b = await api(`/books/search?q=${enc}`);
          r = {
            tab,
            books: b.results,
            page: 1,
            hasMore: b.hasMore,
            catalog: b.source === 'catalog',
            note:
              b.warning ??
              (b.source === 'openlibrary' && b.results.length ? 'Not in Kniga yet — found on Open Library.' : null),
          };
        } else {
          const m = await api(`/users?q=${enc}`);
          r = { tab, readers: m.results, page: 1, hasMore: m.hasMore, note: null };
        }
      } catch {
        r =
          tab === 'books'
            ? { tab, books: [], note: 'Search failed. Check your connection and try again.' }
            : { tab, readers: [], note: 'Search failed. Check your connection and try again.' };
      }
      if (!cancelled) setResults(r);
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, tab]);

  // Next page of the same search, added below what's shown.
  const more = async () => {
    const enc = encodeURIComponent(q.trim());
    const page = results.page + 1;
    setLoadingMore(true);
    try {
      if (results.tab === 'books') {
        const b = await api(`/books/search?q=${enc}&page=${page}`);
        setResults({ ...results, books: [...results.books, ...b.results], page, hasMore: b.hasMore });
      } else {
        const m = await api(`/users?q=${enc}&page=${page}`);
        setResults({ ...results, readers: [...results.readers, ...m.results], page, hasMore: m.hasMore });
      }
    } catch {
      setResults({ ...results, note: "Couldn't load more results. Try again." });
    } finally {
      setLoadingMore(false);
    }
  };

  const active = TABS.find((t) => t.id === tab);
  const count = results ? (results.tab === 'books' ? results.books.length : results.readers.length) : 0;

  return (
    <div className="page">
      <section>
        <p className="eyebrow">Search</p>
        <h1 className="serif-title serif-title--xl">Find books and readers</h1>
      </section>

      <div className="search-tabs" role="tablist" aria-label="What to search">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`search-tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls="search-panel"
            className="search-tabs__tab"
            onClick={() => writeUrl(q.trim(), t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div id="search-panel" role="tabpanel" aria-labelledby={`search-tab-${tab}`} className="search-panel">
        <label className="search-field search-page__field">
          <SearchIcon size={18} />
          <input
            ref={inputRef}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={active.placeholder}
            aria-label={`Search ${active.label.toLowerCase()}`}
          />
        </label>

        {q.trim().length === 0 ? (
          <EmptyState title={tab === 'books' ? 'Look up any book' : 'Find other readers'}>
            {tab === 'books'
              ? "Search by title, author or ISBN. If a book isn't in Kniga yet, we'll look for it on Open Library and add it."
              : 'Search by username, then follow readers to see their logs and reviews on your home page.'}
          </EmptyState>
        ) : q.trim().length < 2 ? (
          <p className="hint">Keep typing — at least two characters.</p>
        ) : !results ? (
          <Loading label="Searching…" />
        ) : (
          <>
            {results.note && <p className="hint">{results.note}</p>}
            {count === 0 && !results.note && (
              <div className="empty">
                <p className="serif-title">
                  No {active.label.toLowerCase()} match “{q.trim()}”
                </p>
                <p className="muted">
                  {tab === 'books'
                    ? "Try a different spelling, an author's surname, or an ISBN."
                    : 'Check the spelling of the username.'}
                </p>
                <button
                  type="button"
                  className="btn btn--secondary"
                  onClick={() => writeUrl(q.trim(), tab === 'books' ? 'readers' : 'books')}
                >
                  Search {tab === 'books' ? 'readers' : 'books'} instead
                </button>
              </div>
            )}

            {results.tab === 'books' && results.books.length > 0 && (
              <section className="card-section">
                <ul className="search-books">
                  {results.books.map((b) => (
                    <li key={b.id}>
                      <Link to={`/book/${b.id}`} className="search-book">
                        <Cover book={b} size="lg" />
                        <span className="search-book__title">{b.title}</span>
                        <span className="muted small">
                          {b.author}
                          {b.year ? ` · ${b.year}` : ''}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {results.tab === 'readers' && results.readers.length > 0 && (
              <section className="card-section">
                <ReaderList
                  readers={results.readers}
                  onFollowChange={(u, f) => setResults({ ...results, readers: setFollowing(results.readers, u, f) })}
                />
              </section>
            )}

            {results.tab === 'books' && results.catalog && results.books.length > 0 && !results.hasMore && (
              <OpenLibrarySearch
                key={q.trim()}
                query={q.trim()}
                shown={results.books}
                onFound={(books) => setResults({ ...results, books: [...results.books, ...books] })}
              />
            )}

            {results.hasMore && (
              <div className="feed__more">
                <button className="btn btn--secondary" onClick={more} disabled={loadingMore}>
                  {loadingMore ? 'Loading…' : 'Show more'}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
