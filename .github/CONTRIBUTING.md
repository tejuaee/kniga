# Contributing to KNIGA

Thanks for helping. KNIGA is small on purpose: plain JavaScript checked by TypeScript, one Express server, one
React app, and SQLite by default, so you can go from clone to a running app in about two minutes.

## Set up

```bash
git clone https://github.com/tejuaee/kniga.git && cd kniga
npm install
npm run dev          # API on :3001, web app on :5173
```

You need **Node 22.13 or newer** (for the built-in `node:sqlite`). No database server, no API keys. In development,
confirmation emails are printed in the API terminal, and the login page has a **Continue as dev guest** button.

## Before you open a pull request

```bash
npm run check        # lint + format check + type-check + all tests + production build
```

CI runs the same thing on Node 22 and 24. If it passes locally, it will pass there.

| Command                 | What it does                                                     |
| ----------------------- | ---------------------------------------------------------------- |
| `npm run lint`          | ESLint (flat config in `eslint.config.js`)                       |
| `npm run format`        | Prettier, in place                                               |
| `npm run typecheck`     | `tsc` over the server (strict), its tests, and the web app       |
| `npm test`              | API tests (`node:test`) and web tests (Vitest + Testing Library) |
| `npm run test:coverage` | API tests with a coverage report; fails under 85% lines          |

## Where things go

- **A new API endpoint:** add it to the router for its area in `server/` (`books.js`, `logs.js`, `lists.js`,
  `social.js`, `users.js`, `auth.js`). Wrap async handlers in `h()`, validate input at the edge, throw
  `HttpError` for anything the client did wrong, and parse route ids with `parseId()`.
- **SQL:** must run on both SQLite and Postgres. The rules are at the top of `server/db/index.js` (`?`
  placeholders, `RETURNING id`, times from `now()`, no database-specific functions). Schema changes go in
  **both** `schema.sqlite.sql` and `schema.postgres.sql`.
- **Tests:** API behaviour goes in `server/test/<area>.test.js` using the harness (`useServer()`,
  `srv.signup()`), and pure helpers go in `server/test/unit.test.js`. Components get a `*.test.jsx` next to
  them.
- **Types:** add JSDoc to every new function in `server/`. Shared shapes live in `server/types.d.ts`.

## Commits and pull requests

We use [Conventional Commits](https://www.conventionalcommits.org/):

```
feat(lists): let readers reorder books by drag and drop
fix(auth): don't 500 on a malformed session cookie
test(social): cover unlike after dislike
docs: explain the Postgres setup
refactor(books): move Open Library calls into open-library.js
chore(deps): bump vite to 5.4.9
```

- One logical change per commit, and the subject line in the imperative ("add", not "added"), under ~72 characters.
- Branch from `main` with a short name: `feat/list-reorder`, `fix/cookie-decode`.
- Keep PRs small enough to review in one sitting. Say what changed and why, and how you tested it (the PR
  template asks).
- Bug fixes come with a test that fails without the fix.

## Reporting bugs and asking for features

Use the issue templates. For security problems, see [SECURITY.md](SECURITY.md) and report privately.

By contributing you agree that your work is released under the [MIT License](../LICENSE), and to follow our
[Code of Conduct](CODE_OF_CONDUCT.md).
