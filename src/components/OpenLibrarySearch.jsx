import { useState } from 'react';
import { api, ApiError } from '../api';

/**
 * Shown under catalog results: the catalog had matches, but maybe not the book the reader meant.
 * Asks Open Library for the same words and hands over the books that aren't listed yet.
 * Give it `key={query}` so it starts fresh for every search.
 * @param {{ query: string, shown: { id: number }[], onFound: (books: any[]) => void }} props
 */
export function OpenLibrarySearch({ query, shown, onFound }) {
  const [state, setState] = useState('idle');
  const [note, setNote] = useState('');

  const search = async () => {
    setState('loading');
    setNote('');
    try {
      const r = await api(`/books/search?q=${encodeURIComponent(query)}&source=openlibrary`);
      const have = new Set(shown.map((b) => b.id));
      const found = r.results.filter((b) => !have.has(b.id));
      if (r.warning) {
        setNote("Open Library isn't responding right now. Try again in a minute.");
        setState('idle');
        return;
      }
      setNote(found.length ? '' : 'Open Library has nothing more for this search.');
      setState('done');
      if (found.length) onFound(found);
    } catch (err) {
      setNote(err instanceof ApiError ? err.message : 'Search failed. Check your connection and try again.');
      setState('idle');
    }
  };

  return (
    <div className="feed__more">
      {state !== 'done' && (
        <button type="button" className="btn btn--secondary" onClick={search} disabled={state === 'loading'}>
          {state === 'loading' ? 'Searching…' : 'Not here? Search Open Library'}
        </button>
      )}
      {note && (
        <p className="hint" role="status">
          {note}
        </p>
      )}
    </div>
  );
}
