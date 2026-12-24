-- Kniga schema for SQLite (the default, local database).
-- Keep it in step with schema.postgres.sql, which is the same tables for Postgres / Supabase.
--
-- Tables follow "KNIGA — ERD.pdf". Additions beyond the ERD exist because the UML use cases need them:
--   users.password_hash / email_verified_at  – UC-01 (sign up, verify email, log in)
--   sessions, email_verifications            – UC-01
--   books.description / page_count           – UC-03 shows them
--   log_entries.liked                        – UC-05 form has a ♥ toggle per entry
--   user_books                               – "Read" without an entry (UC-05 1a), ♥ (UC-08), Want to read (UC-10)
--   favorite_books                           – profile page Top 4
--   follows                                  – follow / unfollow other readers (week 12)
--   likes, comments, notifications           – likes + comments on reviews (lists later), notifications (week 12)
--   users.cover_url / is_patron, user_images – profile photo and Patron cover picture (week 14)
--   users.christmas_unlocked_at / christmas_mode – paid Christmas Mode theme: entitlement + on/off preference
--   users.dark_mode                              – free dark theme preference
--
-- Columns added to a table after it first shipped are also added by the migration in db/sqlite.js,
-- because CREATE TABLE IF NOT EXISTS leaves an existing table alone.

CREATE TABLE IF NOT EXISTS users (
  id                INTEGER PRIMARY KEY,
  username          TEXT NOT NULL UNIQUE COLLATE NOCASE,
  email             TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash     TEXT NOT NULL,
  bio               TEXT NOT NULL DEFAULT '',
  avatar_url        TEXT,
  role              TEXT NOT NULL DEFAULT 'reader' CHECK (role IN ('reader', 'critic', 'admin')),
  email_verified_at TEXT,
  created_at        TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  cover_url         TEXT,
  is_patron         INTEGER NOT NULL DEFAULT 0,
  christmas_unlocked_at TEXT,
  christmas_mode    INTEGER NOT NULL DEFAULT 0,
  dark_mode         INTEGER NOT NULL DEFAULT 0,
  patron_until      TEXT,
  suspended_at      TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS email_verifications (
  token_hash TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);

-- Password reset links: single-use, expire after an hour. Only the hash of the token is stored.
CREATE TABLE IF NOT EXISTS password_resets (
  token_hash TEXT PRIMARY KEY,
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);

-- Sign-in with an outside account (Google). provider_user_id is the provider's stable id ("sub"), never the email.
CREATE TABLE IF NOT EXISTS oauth_accounts (
  provider         TEXT NOT NULL,
  provider_user_id TEXT NOT NULL,
  user_id          INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (provider, provider_user_id),
  UNIQUE (user_id, provider)
);

CREATE TABLE IF NOT EXISTS books (
  id              INTEGER PRIMARY KEY,
  title           TEXT NOT NULL,
  author          TEXT NOT NULL DEFAULT '',
  cover_url       TEXT,
  published_year  INTEGER,
  isbn            TEXT,
  open_library_id TEXT UNIQUE,
  description     TEXT,
  page_count      INTEGER
);
CREATE INDEX IF NOT EXISTS books_title ON books(title COLLATE NOCASE);
CREATE INDEX IF NOT EXISTS books_isbn ON books(isbn);

CREATE TABLE IF NOT EXISTS log_entries (
  id          INTEGER PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id     INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  read_on     TEXT,
  rating      REAL CHECK (rating IS NULL OR (rating BETWEEN 0.5 AND 5 AND rating * 2 = CAST(rating * 2 AS INTEGER))),
  review_text TEXT NOT NULL DEFAULT '',
  has_spoiler INTEGER NOT NULL DEFAULT 0,
  is_reread   INTEGER NOT NULL DEFAULT 0,
  liked       INTEGER NOT NULL DEFAULT 0,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS log_entries_user ON log_entries(user_id, read_on);
-- Week 14 indexes for paging. Feed: the newest entries of the readers you follow (user_id IN … ORDER BY id DESC).
-- Book page: newest reviews of one book. Front page: newest reviews overall.
CREATE INDEX IF NOT EXISTS log_entries_user_id ON log_entries(user_id, id);
DROP INDEX IF EXISTS log_entries_book; -- replaced by log_entries_book_id, which also covers the ORDER BY
CREATE INDEX IF NOT EXISTS log_entries_book_id ON log_entries(book_id, id);
CREATE INDEX IF NOT EXISTS log_entries_created ON log_entries(created_at);

CREATE TABLE IF NOT EXISTS tags (
  id   INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS entry_tags (
  entry_id INTEGER NOT NULL REFERENCES log_entries(id) ON DELETE CASCADE,
  tag_id   INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
  PRIMARY KEY (entry_id, tag_id)
);

CREATE TABLE IF NOT EXISTS user_books (
  user_id      INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  book_id      INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  is_read      INTEGER NOT NULL DEFAULT 0,
  is_liked     INTEGER NOT NULL DEFAULT 0,
  want_to_read INTEGER NOT NULL DEFAULT 0,
  updated_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (user_id, book_id)
);

-- "N readers" on a book page counts by book; the primary key starts with user_id, so it can't help.
CREATE INDEX IF NOT EXISTS user_books_book ON user_books(book_id);

CREATE TABLE IF NOT EXISTS favorite_books (
  user_id  INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  position INTEGER NOT NULL CHECK (position BETWEEN 1 AND 4),
  book_id  INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, position),
  UNIQUE (user_id, book_id)
);

-- follower_id follows followee_id
CREATE TABLE IF NOT EXISTS follows (
  follower_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  followee_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (follower_id, followee_id),
  CHECK (follower_id <> followee_id)
);
CREATE INDEX IF NOT EXISTS follows_followee ON follows(followee_id);

-- Likes and comments. target_type says what is liked/commented: 'entry' (a log / review) or 'list'.
CREATE TABLE IF NOT EXISTS likes (
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('entry', 'list')),
  target_id   INTEGER NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (user_id, target_type, target_id)
);
CREATE INDEX IF NOT EXISTS likes_target ON likes(target_type, target_id);

-- Dislikes: same shape as likes. A reader has a like OR a dislike on something, never both (the server makes sure).
CREATE TABLE IF NOT EXISTS dislikes (
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('entry', 'list')),
  target_id   INTEGER NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (user_id, target_type, target_id)
);
CREATE INDEX IF NOT EXISTS dislikes_target ON dislikes(target_type, target_id);

CREATE TABLE IF NOT EXISTS comments (
  id          INTEGER PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  target_type TEXT NOT NULL CHECK (target_type IN ('entry', 'list')),
  target_id   INTEGER NOT NULL,
  body        TEXT NOT NULL,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS comments_target ON comments(target_type, target_id, id);

-- Notifications: user_id is who gets it, actor_id is who did it.
-- critic_approved / critic_rejected: an admin decided on the reader's critic request (actor = the admin).
CREATE TABLE IF NOT EXISTS notifications (
  id          INTEGER PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  actor_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type        TEXT NOT NULL CHECK (type IN ('follow', 'like', 'comment', 'critic_approved', 'critic_rejected')),
  target_type TEXT,
  target_id   INTEGER,
  comment_id  INTEGER REFERENCES comments(id) ON DELETE CASCADE,
  read_at     TEXT,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS notifications_user ON notifications(user_id, id);

-- Lists: a reader's named, ordered collection of books. is_public = 0 hides it from everyone but the owner.
CREATE TABLE IF NOT EXISTS lists (
  id          INTEGER PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title       TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_public   INTEGER NOT NULL DEFAULT 1,
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS lists_user ON lists(user_id);

-- One row per book in a list. position = 1, 2, 3 … (the list's order).
CREATE TABLE IF NOT EXISTS list_items (
  list_id  INTEGER NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
  book_id  INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  added_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (list_id, book_id)
);
CREATE INDEX IF NOT EXISTS list_items_order ON list_items(list_id, position);

-- Requests to be verified as a critic. links is a JSON array of URLs to the reader's published reviews.
-- An admin sets status to 'approved' (and users.role to 'critic') or 'rejected'. One pending request per reader.
CREATE TABLE IF NOT EXISTS critic_requests (
  id          INTEGER PRIMARY KEY,
  user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  links       TEXT NOT NULL,
  note        TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  reviewed_at TEXT
);
CREATE INDEX IF NOT EXISTS critic_requests_user ON critic_requests(user_id, id);
CREATE UNIQUE INDEX IF NOT EXISTS critic_requests_one_pending ON critic_requests(user_id) WHERE status = 'pending';

-- Patron memberships that were bought (payments.js). provider_ref is the checkout's id at the provider. is_test = 1:
-- no real money moved (demo checkout, or Stripe test keys). user_id becomes NULL when the account is deleted, so the
-- income totals stay right.
CREATE TABLE IF NOT EXISTS payments (
  id           INTEGER PRIMARY KEY,
  user_id      INTEGER REFERENCES users(id) ON DELETE SET NULL,
  plan         TEXT NOT NULL CHECK (plan IN ('month', 'year')),
  amount_cents INTEGER NOT NULL,
  provider     TEXT NOT NULL CHECK (provider IN ('stripe', 'demo')),
  provider_ref TEXT NOT NULL UNIQUE,
  is_test      INTEGER NOT NULL DEFAULT 0,
  status       TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'paid')),
  created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  paid_at      TEXT
);
CREATE INDEX IF NOT EXISTS payments_user ON payments (user_id);

-- Uploaded pictures: a reader's profile photo and (Patrons only) profile cover, one of each.
-- Kept in the database so they survive restarts on hosts without a disk. users.avatar_url / cover_url
-- point at /api/images/<user_id>/<kind>?v=<updated_at>.
CREATE TABLE IF NOT EXISTS user_images (
  user_id    INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind       TEXT NOT NULL CHECK (kind IN ('avatar', 'cover')),
  mime       TEXT NOT NULL,
  data       BLOB NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (user_id, kind)
);
