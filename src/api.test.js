import { describe, test, expect, vi, afterEach } from 'vitest';
import { api, ApiError, localToday } from './api';
import { timeAgo } from './time';

/** @param {number} status @param {unknown} body */
const respond = (status, body) =>
  vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }));

afterEach(() => vi.useRealTimers());

describe('api()', () => {
  test('GET sends no body and returns parsed JSON', async () => {
    const fetch = respond(200, { ok: true });
    expect(await api('/auth/me')).toEqual({ ok: true });
    const [url, init] = fetch.mock.calls[0] ?? [];
    expect(url).toBe('/api/auth/me');
    expect(init?.body).toBeUndefined();
  });

  test('non-GET sends JSON (the server rejects anything else as CSRF)', async () => {
    const fetch = respond(200, {});
    await api('/logs', 'POST', { bookId: 1 });
    const init = fetch.mock.calls[0]?.[1];
    expect(init?.headers).toEqual({ 'Content-Type': 'application/json' });
    expect(init?.body).toBe('{"bookId":1}');
  });

  test('errors become ApiError with status, message and field errors', async () => {
    respond(400, { error: 'Please fix the highlighted fields.', fields: { title: 'Required.' } });
    const err = await api('/lists', 'POST', {}).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(400);
    expect(err.fields).toEqual({ title: 'Required.' });
  });

  test('a non-JSON error page still gives a readable error', async () => {
    respond(502, '<html>Bad gateway</html>');
    const err = await api('/feed').catch((e) => e);
    expect(err.status).toBe(502);
    expect(err.message).toBe('Something went wrong.');
    expect(err.fields).toEqual({});
  });
});

test('localToday is YYYY-MM-DD', () => {
  expect(localToday()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
});

describe('timeAgo', () => {
  const now = new Date('2026-06-15T12:00:00Z');
  const ago = (/** @type {number} */ s) => timeAgo(new Date(now.getTime() - s * 1000).toISOString());

  test.each([
    [5, 'just now'],
    [5 * 60, '5m ago'],
    [3 * 3600, '3h ago'],
    [2 * 86400, '2d ago'],
  ])('%ss → %s', (seconds, text) => {
    vi.useFakeTimers({ now });
    expect(ago(seconds)).toBe(text);
  });

  test('older than a week shows a date; future timestamps clamp to "just now"', () => {
    vi.useFakeTimers({ now });
    expect(ago(30 * 86400)).toMatch(/2026/);
    expect(ago(-60)).toBe('just now');
  });
});
