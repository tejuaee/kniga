# KNIGA

<p align="center">
  <img src="docs/images/kniga-book-3d.svg" alt="KNIGA: an ASCII-art leather book with a gold title, spinning in 3D" width="396">
</p>

<p align="center">
  <a href="https://github.com/tejuaee/kniga/actions/workflows/ci.yml"><img src="https://github.com/tejuaee/kniga/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <img src="https://img.shields.io/badge/node-%E2%89%A522.13-3c873a" alt="Node 22.13+">
  <img src="https://img.shields.io/badge/types-tsc%20strict%20(JSDoc)-3178c6" alt="Type-checked with tsc">
  <img src="https://img.shields.io/badge/API%20coverage-98%25-brightgreen" alt="API line coverage 98%">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license"></a>
</p>

**Your reading life is scattered across a notes app, a spreadsheet, and memory. KNIGA puts it in one place.** It's
a self-hostable social reading diary for readers who want to log every book, rate it in half stars, write reviews
(with spoiler guards), and see what friends are reading, without handing their data to a big platform.

<!--
  DEMO GIF: record 10–15 s (log a book → rate it 4½★ → see it on your profile), save as docs/demo.gif (< 5 MB),
  then uncomment:
  <p align="center"><img src="docs/demo.gif" alt="KNIGA demo: logging a book, rating it, and seeing it on the profile" width="720"></p>
-->

---

## Quick start

You need **Node 22.13+**. That's all: no database server, no API keys.

```bash
git clone https://github.com/tejuaee/kniga.git
cd kniga
npm install
npm run dev
```

1. Open **http://localhost:5173**.
2. Click **Continue as dev guest** (or **dev admin**, for `/admin`) to look around straight away, or create an account. In development the
   confirmation link is **printed in the API terminal** instead of emailed.
3. Search for a book, log it, rate it, and open your profile.

On first run, SQLite creates `data/kniga.db` and seeds a 56-book catalog. Run `npm run covers` to fetch cover
images for it from Open Library.

**For a demo**, `npm run demo` fills an empty database with 10 accounts, 100+ diary entries, lists, follows, a
critic and an admin (password `kniga2026` for all; log in as `saraa`, `dulmaa_critic` or `admin`).

---

## Features

| Area              | What you can do                                                                                                                                                                            |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Accounts**      | Sign up, confirm your email, log in with email _or_ username, "keep me logged in", reset a forgotten password, sign in with Google, change username / email / password, delete the account |
| **Search**        | Search the catalog by title, author or ISBN; misses fall back to Open Library, and you can always ask it for more; what it finds is saved to the catalog                                   |
| **Logging**       | Log a read with date, ½–5★ rating, review, spoiler flag, re-read flag, heart and tags                                                                                                      |
| **Diary**         | Every log grouped by month, filterable by year, editable and deletable, 50 at a time                                                                                                       |
| **Book page**     | Reader average (one active rating per reader), critics' and members' averages apart, reader count, everyone's reviews (newest or most liked, 10 at a time), your own history, Want to read |
| **Profile**       | Stats, ratings histogram, top tags, Top 4 favourites, recent activity and reviews, profile photo, and a cover picture for Patrons                                                          |
| **Lists**         | Public or private ordered lists (up to 500 books), with reordering, likes, comments, and "Add to list" from any book page                                                                  |
| **Social**        | Follow readers, an activity feed, like or dislike reviews, comment, and get notifications for likes, comments (on reviews and lists), follows and critic decisions                         |
| **Critics**       | Ask to be verified as a critic with links to published reviews and a note, then follow the request's status. Approved critics get a badge next to their name                               |
| **Admin**         | Statistics (members, books read per month, top books and readers, income), add / edit / delete books, change roles, suspend members, remove reviews and comments, decide critic requests   |
| **Patron**        | Paid membership ($3 a month or $24 a year, paid once, no auto-renewal): reading stats, profile cover and a badge. Stripe Checkout, or a test checkout that takes no money                  |
| **Reader search** | Find members by username; prefix matches rank first                                                                                                                                        |
| **Themes**        | Light, Dark and Christmas (snow, a fir branch, and ornaments for ratings and likes), free for everyone. Saved on the account, so every device follows it                                   |

---

## System architecture

```mermaid
flowchart LR
  subgraph Browser
    UI["React 19 SPA<br/>(Vite, React Router)"]
  end

  subgraph Server["Node.js process"]
    direction TB
    MW["Middleware<br/>requireJson · body limit · loadUser"]
    R["Routers<br/>auth · books · logs · lists · users · social"]
    DB["db adapter<br/>get / all / run / transaction"]
    OL["open-library.js"]
    MW --> R --> DB
    R --> OL
  end

  UI -- "fetch /api/* (JSON, session cookie)" --> MW
  DB --> SQLite[("SQLite<br/>node:sqlite")]
  DB -.-> PG[("Postgres<br/>(DB_CLIENT=postgres)")]
  OL -- "search.json, 10 s timeout, cached for an hour" --> OpenLib["openlibrary.org"]
```

In development, Vite serves the app on :5173 and proxies `/api` to Express on :3001. In production
(`npm run build && npm start`), one Express process serves both the API and the built app.

### Repo layout

```
server/
  app.js            createApp(db, options): wires middleware and routers (no I/O, so tests can build one per DB)
  index.js          process entry: opens the DB and listens
  config.js         settings and warnings for running online (Vercel / Render)
  mailer.js         email: Resend or Brevo, or printed in the terminal in development
  rate-limit.js     the limiter behind login, sign-up, reset and comment limits
  auth.js           sign-up, login, sessions, email verification, password reset, rate limits
  oauth.js          Google sign-in (OAuth code flow), account linking by email
  account.js        settings: change password, email, username; delete account
  critics.js        critic verification requests
  admin.js          admin page API: statistics, books, members, moderation, critic requests
  payments.js       Patron memberships: plans, checkout (Stripe or test), reading stats
  pictures.js       profile photo and Patron cover uploads, stored in the database
  books.js          catalog search (+ Open Library fallback), book pages, read / liked / want-to-read status
  logs.js           diary entries: validation, tags, CRUD
  lists.js          reading lists and their ordered items
  users.js          profiles, stats, Top 4, member search, follows
  landing.js        the signed-out front page: popular books and newest reviews
  social.js         feed, likes / dislikes, comments, notifications
  open-library.js   the only module that talks to openlibrary.org
  http.js           HttpError, async handler wrapper h(), parseId(), error handler
  request-log.js    one JSON log line per API request in production
  db/               adapters (sqlite.js, postgres.js), schemas, openDb(), one(), count()
  types.d.ts        shared types for JSDoc (Db, Row, PublicUser, AppOptions …)
  test/             node:test suites + harness.js (in-memory app per file)
  tools/            the `npm run` tools: backup, covers, make-admin, demo, erd
src/
  pages/            one component per route
  components/       shared UI (Stars, TagInput, LogModal, …) and their *.test.jsx; admin/ is the admin page's parts
  styles/           styles.css (the design), dark.css and christmas.css (themes)
  api.js            fetch wrapper → ApiError with field errors
api/index.js        the same API as one Vercel function (vercel.json)
scripts/            Python generators for the ASCII-book SVGs in docs/images/
docs/               deploy guide, dev log, ERD, test checklist, report/, images/
docs/design/        Figma links for the current screens (README) and the original profile mockup
.github/            CI, backups, issue templates, contributing guide, security policy
```

---

## Key design decisions

**One database interface, two engines.** Every route talks to a 4-method interface (`get`, `all`, `run`,
`transaction`), typed in `server/types.d.ts`. SQLite (built into Node, zero setup) is the default; Postgres or
Supabase is one env var away. The SQL rules that keep both engines working are documented at the top of
`server/db/index.js`, and CI type-checks both adapters.

**JavaScript, checked like TypeScript.** The code is plain ESM with JSDoc types, checked by `tsc` (`strict` on the
server). You get type safety without a build step for the server, and `node server/index.js` runs exactly the
code you read.

**Dependency injection over mocking.** `createApp(db, { openLibrary })` takes its database and its Open Library
client as arguments. Tests give it an in-memory SQLite database and an "offline" Open Library, so they run in about
a second with no network and no mocks of internals.

**Security defaults, not add-ons.**

- Passwords: scrypt with a per-user salt, NFKC-normalised, compared in constant time. Unknown users still run a
  dummy hash, so response time doesn't reveal which accounts exist.
- Sessions: 256-bit random tokens, stored **hashed**, in `HttpOnly`, `SameSite=Lax`, `Secure` (in production)
  cookies.
- CSRF: every state-changing request must be `application/json`. Browsers can't send that cross-site without a
  CORS preflight, and the server never approves one.
- Password reset links are single-use, expire after an hour, and end every session. Asking for one gives the same
  answer whether or not the email has an account, and is rate limited per address and per IP.
- Login and sign-up rate limits, a 100 KB body cap, LIKE-wildcard escaping, and errors that never leak internals.
- The demo guest login is opt-in (`--dev-guest`) and refused outright when `NODE_ENV=production`. CI checks this.

**Ratings that can't be gamed by re-logging.** A reader can log a book many times; their _active_ rating is the
one on their most recent rated entry. Book averages count one rating per reader.

<details>
<summary><b>Database tables</b></summary>

`users`, `sessions`, `email_verifications`, `password_resets`, `oauth_accounts`, `books`, `log_entries`, `tags`, `entry_tags`, `user_books` (read /
liked / want-to-read without a log), `favorite_books` (Top 4), `follows`, `likes`, `dislikes`, `comments`,
`notifications`, `lists`, `list_items`, `critic_requests`, `payments`, `user_images` (profile photos and Patron covers). See
`server/db/schema.sqlite.sql`.

</details>

---

## Running tests

```bash
npm test                # API (node:test, 170 tests) + web (Vitest + Testing Library, 37 tests)
npm run test:coverage   # API coverage report; fails below 85% lines (currently ~98%)
npm run check           # everything CI runs: lint, format, type-check, tests, build
```

- **API integration tests** (`server/test/*.test.js`) start a real server on a random port over an in-memory
  database and drive it with a cookie-keeping `fetch` client, the same way a browser would.
- **Unit tests** (`server/test/unit.test.js`) cover the rate limiter, password hashing, validation, cookie
  parsing, both DB adapters (Postgres through a fake pool), and the Open Library client.
- **Web tests** (`src/**/*.test.*`) cover the half-star rating input (mouse and keyboard), tag entry, the theme
  picker, the Open Library search box, the picture cropper and the API client's error handling.

CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs on every push and pull request: lint, format
check, type-check, tests on Node 22 and 24, a production build, and a smoke test of the production server.

---

## Database workflow (Supabase)

Schema changes are tried on a local Supabase first, then pushed to the live project. You need
[Docker Desktop](https://docs.docker.com/desktop/) running.

One-time setup: `npx supabase login`, then `npx supabase link --project-ref <your-project-ref>`. To point the app
at the local database, set these in `.env`:

```bash
DB_CLIENT=postgres
DATABASE_URL=postgresql://postgres:postgres@127.0.0.1:54322/postgres
```

| Command                  | What it does                                                |
| ------------------------ | ----------------------------------------------------------- |
| `npm run db:start`       | Start the local Supabase (Studio on http://localhost:54323) |
| `npm run db:stop`        | Stop it                                                     |
| `npm run db:new <name>`  | Create an empty migration to write by hand                  |
| `npm run db:diff <name>` | Create a migration from changes made in the local database  |
| `npm run db:reset`       | Rebuild the local database from the migrations and seed     |
| `npm run db:dump`        | Copy the live data into `supabase/seed.sql`                 |
| `npm run db:push`        | Apply pending migrations to the live project                |

Also make every schema change in `server/db/schema.postgres.sql` and `schema.sqlite.sql`, because the server and
tests use them. New tables need `ENABLE ROW LEVEL SECURITY` in their migration. Never commit `seed.sql`: it
holds user data.

## Configuration

Copy `.env.example` to `.env`. Every variable is optional.

| Variable        | Default                 | Purpose                               |
| --------------- | ----------------------- | ------------------------------------- |
| `PORT`          | `3001`                  | API port (and app port in production) |
| `DB_CLIENT`     | `sqlite`                | `sqlite` or `postgres`                |
| `DATABASE_PATH` | `data/kniga.db`         | SQLite file                           |
| `DATABASE_URL`  | (none)                  | Postgres connection string            |
| `APP_URL`       | `http://localhost:5173` | Base URL used in email links          |

Going online (Vercel or Render, Postgres, real email, daily backups) needs a few more: `TRUST_PROXY`, `MAIL_FROM`,
`RESEND_API_KEY` or `BREVO_API_KEY`, `DATABASE_SSL`, `DATABASE_POOL_MAX`, `STRIPE_SECRET_KEY` or `PAYMENTS_DEMO`, and `CHRISTMAS_PAID` (see below). See [docs/DEPLOY.md](docs/DEPLOY.md).

## Commands

| Command                           | What it does                                                             |
| --------------------------------- | ------------------------------------------------------------------------ |
| `npm run dev`                     | API on :3001 (with dev guest login) and web app on :5173                 |
| `npm run build && npm start`      | Production: one server on :3001 serves the API and the built app         |
| `npm run covers`                  | Fetch covers for catalog books that have none (Open Library, no API key) |
| `npm run make-admin -- <name>`    | Give a reader the admin role (`--remove` to take it back)                |
| `npm run demo`                    | Fill an empty database with demo accounts and data                       |
| `npm run backup`                  | Save every table to `data/backups/kniga-<date>.json.gz`                  |
| `npm run restore -- <file> --yes` | Replace everything in the database with a backup                         |
| `npm run lint` / `format`         | ESLint / Prettier                                                        |
| `npm run typecheck`               | `tsc` over server (strict), tests and web app                            |

---

## Roadmap

- [x] Password reset
- [x] A real email provider (Resend or Brevo) and a Render deploy with daily backups ([docs/DEPLOY.md](docs/DEPLOY.md))
- [x] Admin review of critic requests, and patron covers
- [x] Admin statistics, book catalog and member management; paid Patron membership
- [x] Dark theme and Christmas Mode (free for everyone)
- [x] The API on Vercel next to the web app, with a request log and limits ([docs/DEPLOY.md](docs/DEPLOY.md))
- [x] One-command demo data (`npm run demo`)

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](.github/CONTRIBUTING.md) to get set up (it takes about two minutes) and
see the conventions, and please follow the [Code of Conduct](.github/CODE_OF_CONDUCT.md). Report security issues
privately: see [SECURITY.md](.github/SECURITY.md).

## Credits

Built by Ш.Тэмүжин, С.Сүхбат and Т.Цэгц. Book data and covers come from [Open Library](https://openlibrary.org).
Released under the [MIT License](LICENSE).
