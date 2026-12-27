/**
 * Shared server types. The runtime code is plain ESM JavaScript, type-checked by `tsc` through
 * JSDoc annotations (`npm run typecheck`). This file only holds declarations; it emits nothing.
 */

/** A value that can be bound to a `?` placeholder. */
export type SqlParam = string | number | bigint | boolean | null | undefined | Uint8Array;

/** A database row. Column names are snake_case, exactly as in the schema. */
export type Row = Record<string, any>;

/** The query surface every database adapter (SQLite, Postgres) implements. */
export interface Queries {
  get<T = Row>(sql: string, params?: SqlParam[]): Promise<T | undefined>;
  all<T = Row>(sql: string, params?: SqlParam[]): Promise<T[]>;
  run(sql: string, params?: SqlParam[]): Promise<{ changes: number }>;
}

export interface Db extends Queries {
  client: 'sqlite' | 'postgres';
  /** Runs `fn` atomically: commits if it resolves, rolls back if it throws. */
  transaction<T>(fn: (tx: Queries) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

/**
 * Looks a query up in Open Library, saves the hits into `books`, and returns the saved rows.
 * Injected through {@link AppOptions.openLibrary} so tests never touch the network.
 */
export type OpenLibrarySearch = (db: Db, query: string) => Promise<Row[]>;

export interface AppOptions {
  /** Max sign-ups per IP per hour (default 20). Tests raise it. */
  signupLimit?: number;
  /** Max comments per reader per 10 minutes (default 30). */
  commentLimit?: number;
  /** Log every API request. `undefined`: only in production. Tests pass a function to collect the lines. */
  log?: boolean | ((line: string) => void);
  /** Mounts POST /api/auth/dev-guest, a shared demo login. Never enable in production. */
  devGuest?: boolean;
  /** Injected Open Library client, so tests never touch the network. */
  openLibrary?: OpenLibrarySearch;
  /**
   * Google sign-in. `undefined` reads GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET from the environment;
   * `null` turns it off. Tests pass their own `exchange` so they never call Google.
   */
  google?: GoogleOptions | null;
  /**
   * How Patron memberships are paid for. `undefined` reads STRIPE_SECRET_KEY / PAYMENTS_DEMO from the environment
   * (payments.js); `null` turns buying off.
   */
  payments?: PaymentOptions | null;
  /** Express "trust proxy". `undefined` reads TRUST_PROXY (see config.js); tests pass their own. */
  trustProxy?: boolean | number | string;
}

/** 'demo': a pretend checkout, no money moves. 'stripe': Stripe Checkout. Tests pass their own `fetch`. */
export type PaymentOptions = { mode: 'demo' } | { mode: 'stripe'; secretKey: string; fetch?: typeof fetch };

/** What Kniga needs from a Google account. */
export interface GoogleProfile {
  /** Google's stable account id. */
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string;
}

export interface GoogleOptions {
  clientId: string;
  clientSecret: string;
  /** Swaps an authorization code for the profile. Defaults to calling Google. */
  exchange?: (code: string) => Promise<GoogleProfile>;
}

/** The signed-in user as the API returns it (camelCase). */
export interface PublicUser {
  id: number;
  username: string;
  email: string;
  bio: string | null;
  avatarUrl: string | null;
  /** Profile cover picture; only Patrons have one. */
  coverUrl: string | null;
  patron: boolean;
  /** The theme the reader chose. */
  theme: 'light' | 'dark' | 'christmas';
  /** Christmas Mode can be used: always while it is free, else once bought (verified server-side). */
  christmasUnlocked: boolean;
  role: string;
  emailVerified: boolean;
  hasPassword: boolean;
  createdAt: string;
}

/** One `docs[]` entry of Open Library's /search.json (only the fields we request). */
export interface OpenLibraryDoc {
  key?: string;
  title?: string;
  author_name?: string[];
  first_publish_year?: number;
  isbn?: string[];
  cover_i?: number;
  number_of_pages_median?: number;
}
