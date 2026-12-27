/**
 * Shared integration-test harness: an app on a random port over a fresh in-memory SQLite database,
 * plus a tiny fetch client that keeps a cookie jar like a browser.
 *
 *   const srv = useServer();          // registers before/after hooks for this test file
 *   const api = srv.client();         // one "browser"
 *   const { status, body } = await api('/auth/me');
 */
/** @import { AppOptions, Db } from '../types.js' */
/** @import { Server } from 'node:http' */
process.env.NODE_ENV = 'test';

import { before, after } from 'node:test';
import { openDb } from '../db/index.js';
import { createApp } from '../app.js';

/**
 * @typedef {object} ApiResponse
 * @property {number} status
 * @property {any} body   parsed JSON; tests assert on its shape
 */

/** @typedef {(path: string, method?: string, body?: unknown) => Promise<ApiResponse>} ApiClient */

/** @type {AppOptions} */
const DEFAULTS = {
  signupLimit: 1000, // the tests sign up many accounts from one IP
  commentLimit: 1000,
  // Never hit the real network in tests.
  openLibrary: async () => {
    throw new Error('offline');
  },
  payments: null,
  google: null, // never read real Google settings from the developer's .env
};

/** @param {AppOptions} [options] */
export function useServer(options = {}) {
  /** @type {Server} */
  let server;
  /** @type {Db} */
  let db;
  let base = '';

  before(async () => {
    db = await openDb({ client: 'sqlite', path: ':memory:' });
    server = createApp(db, { ...DEFAULTS, ...options }).listen(0);
    await new Promise((resolve) => server.once('listening', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Expected a TCP address');
    base = `http://127.0.0.1:${address.port}/api`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    await db.close();
  });

  return {
    /** Base URL of the API, e.g. http://127.0.0.1:54321/api (only valid inside tests). */
    get base() {
      return base;
    },

    /** The test database, for setting up states the API can't reach (expired tokens…). */
    get db() {
      return db;
    },

    /**
     * @param {string} [startCookie]  e.g. 'kniga_session=…', to continue a session made elsewhere
     * @returns {ApiClient}
     */
    client(startCookie = '') {
      let cookie = startCookie;
      return async (path, method = 'GET', body) => {
        const res = await fetch(base + path, {
          method,
          headers: {
            ...(method !== 'GET' ? { 'Content-Type': 'application/json' } : {}),
            ...(cookie ? { cookie } : {}),
          },
          body: method !== 'GET' ? JSON.stringify(body ?? {}) : undefined,
        });
        const set = res.headers.get('set-cookie');
        if (set) cookie = set.split(';')[0] ?? '';
        if (set?.includes('kniga_session=;')) cookie = '';
        return { status: res.status, body: await res.json() };
      };
    },

    /**
     * A signed-up, signed-in client.
     * @param {string} username
     * @param {string} [password]
     */
    async signup(username, password = 'books4ever') {
      const api = this.client();
      const r = await api('/auth/register', 'POST', { username, email: `${username}@example.com`, password });
      if (r.status !== 201) throw new Error(`signup ${username} failed: ${r.status} ${JSON.stringify(r.body)}`);
      return api;
    },
  };
}

export const today = () => new Date().toISOString().slice(0, 10);
