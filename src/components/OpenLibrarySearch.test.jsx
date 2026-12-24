import { afterEach, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { OpenLibrarySearch } from './OpenLibrarySearch';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

/** @param {unknown} body */
const answer = (body, status = 200) =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })),
  );

test('hands over only the books that are not listed yet', async () => {
  answer({ results: [{ id: 1 }, { id: 2 }], source: 'openlibrary' });
  const onFound = vi.fn();
  render(<OpenLibrarySearch query="war & peace" shown={[{ id: 1 }]} onFound={onFound} />);
  fireEvent.click(screen.getByRole('button'));
  await waitFor(() => expect(onFound).toHaveBeenCalledWith([{ id: 2 }]));
  expect(String(vi.mocked(fetch).mock.calls[0][0])).toContain('q=war%20%26%20peace&source=openlibrary');
});

test('says so when there is nothing new, and can be retried when Open Library is down', async () => {
  answer({ results: [], source: 'catalog', warning: 'down' });
  render(<OpenLibrarySearch query="dune" shown={[]} onFound={() => {}} />);
  fireEvent.click(screen.getByRole('button'));
  await screen.findByText(/isn't responding/);
  answer({ results: [], source: 'openlibrary' });
  fireEvent.click(screen.getByRole('button'));
  await screen.findByText(/nothing more/);
  expect(screen.queryByRole('button')).toBeNull();
});
