# Graph Report - kniga  (2026-12-24)

## Corpus Check
- 165 files · ~168,648 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 6, .css 3, .example 1)

## Summary
- 1544 nodes · 4264 edges · 85 communities (72 shown, 13 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 178 edges (avg confidence: 0.85)
- Token cost: 380,465 input · 0 output

## Graph Freshness
- Built from commit: `69072992`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- States.jsx
- HttpError
- Python Book Animation Scripts
- Profile Mockup & Features
- react-dom.js
- ia
- ri
- xk
- package.json
- m
- react.js
- support.js
- Postgres Schema
- SQLite Schema
- ci.yml
- Code of Conduct
- Profile.jsx
- compilerOptions
- harness.js
- Ce
- H
- be
- un
- unit.test.js
- 20261214002517_init.sql
- AsciiBook Component
- me
- Ut
- devDependencies
- ze
- vitest
- ImageEditor.jsx
- Design
- Profile page — design reference
- Auth & Security Model
- sn
- on
- scripts
- body
- UC-09 Tags
- UC-07 Write a review (spoiler flag)
- Unbuilt Roadmap
- types.d.ts
- CLAUDE.md
- body
- eslint.config.js
- updates
- dependencies
- contact_links
- vite
- pull_request_template.md
- .prettierrc.json
- eslint@^9.39.5
- auth.js
- app.js
- users.js
- HttpError
- @testing-library/dom@^10.4.2
- Kniga — test checklist (use cases, end to end)
- @types/node@^22.20.8
- api
- reviews-paging.test.js
- Kniga — database (ERD)
- supabase/README.md
- steps
- services
- deploy.test.js
- db/backup.js
- App.jsx
- Spinning 3D ASCII book (generate_book.py, kniga-book-3d.svg)
- Kniga — putting it online (week 14)
- pictures.test.js
- openDb
- hardening.test.js
- payments
- Loading
- Icons.jsx
- 58-book seeded starting catalog
- demo-data.js
- vercel.json
- Patron.jsx
- repository
- admin.js
- payments.test.js

## God Nodes (most connected - your core abstractions)
1. `api()` - 83 edges
2. `HttpError` - 51 edges
3. `m()` - 47 edges
4. `Loading()` - 46 edges
5. `react` - 45 edges
6. `xk()` - 41 edges
7. `react-router-dom` - 35 edges
8. `ApiError` - 35 edges
9. `useAuth()` - 34 edges
10. `now()` - 32 edges

## Surprising Connections (you probably didn't know these)
- `1a. Vercel (with the Supabase database)` --references--> `applyVercelDefaults()`  [INFERRED]
  docs/DEPLOY.md → server/config.js
- `Where things go` --references--> `now()`  [INFERRED]
  .github/CONTRIBUTING.md → server/db/index.js
- `Where things go` --references--> `useServer()`  [INFERRED]
  .github/CONTRIBUTING.md → server/test/harness.js
- `Where things go` --references--> `HttpError`  [INFERRED]
  .github/CONTRIBUTING.md → server/http.js
- `Where things go` --references--> `parseId()`  [INFERRED]
  .github/CONTRIBUTING.md → server/http.js

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **KNIGA implemented use cases (UC-01..UC-10)** — readme_uc01_signup_login, readme_uc02_search_books, readme_uc05_mark_as_read, readme_uc06_half_star_rating, readme_uc07_review, readme_uc08_like, readme_uc09_tags, readme_uc10_want_to_read [EXTRACTED 1.00]

## Communities (85 total, 13 thin omitted)

### Community 0 - "States.jsx"
Cohesion: 0.14
Nodes (8): AuthProvider(), ErrorBoundary, PageError(), NotFound(), applyTheme(), loadChristmasFonts(), restoreTheme(), set()

### Community 1 - "HttpError"
Cohesion: 0.15
Nodes (32): Where things go, otherMember(), refuseDuplicate(), toBook(), HttpError, isId(), parseId(), assertBooksExist() (+24 more)

### Community 2 - "Python Book Animation Scripts"
Cohesion: 0.08
Nodes (30): build_frames(), dot(), frame_line(), gold_on_cover(), gold_on_spine(), hit_box(), letter_band(), main() (+22 more)

### Community 3 - "Profile Mockup & Features"
Cohesion: 0.08
Nodes (23): Google Fonts (Hanken Grotesk, Newsreader, JetBrains Mono, Source Serif 4), index.html app shell (Kniga — your reading diary), /src/main.jsx entry module, Backend: Express + node:sqlite, Configuration env vars (PORT, DATABASE_PATH, APP_URL), Database schema (users, books, log_entries, tags, entry_tags + additions), Reading diary (Letterboxd-style), favorite_books table (+15 more)

### Community 4 - "react-dom.js"
Cohesion: 0.04
Nodes (68): $a(), Ab(), ah(), bc(), Bd(), be(), bh(), ch() (+60 more)

### Community 5 - "ia"
Cohesion: 0.09
Nodes (43): aa(), af(), ai(), bi(), ci(), Dg(), ef(), Eh() (+35 more)

### Community 6 - "ri"
Cohesion: 0.16
Nodes (42): ac(), Bf(), dh(), b(), c(), d(), e(), f() (+34 more)

### Community 7 - "xk"
Cohesion: 0.08
Nodes (40): F(), B(), Bg(), bj(), Bk(), cf(), Cg(), $d() (+32 more)

### Community 8 - "package.json"
Cohesion: 0.14
Nodes (13): description, @types/express@^5.0.6, @types/pg@^8.23.1, engines, node, keywords, license, name (+5 more)

### Community 9 - "m"
Cohesion: 0.08
Nodes (38): Ag(), Cc(), cd(), de(), df(), Eg(), gj(), Gk() (+30 more)

### Community 10 - "react.js"
Cohesion: 0.12
Nodes (20): q(), Z(), B(), C(), D(), E(), fa(), K() (+12 more)

### Community 11 - "support.js"
Cohesion: 0.11
Nodes (15): Bt(), _e(), fn(), Ft(), hn(), Ie(), je(), _n() (+7 more)

### Community 12 - "Postgres Schema"
Cohesion: 0.09
Nodes (43): books, books_author_trgm, books_isbn, books_title, books_title_trgm, comments, comments_target, critic_requests (+35 more)

### Community 13 - "SQLite Schema"
Cohesion: 0.10
Nodes (39): books, books_isbn, books_title, comments, comments_target, critic_requests, critic_requests_one_pending, critic_requests_user (+31 more)

### Community 14 - "ci.yml"
Cohesion: 0.07
Nodes (35): name, needs, runs-on, steps, concurrency, cancel-in-progress, group, jobs (+27 more)

### Community 15 - "Code of Conduct"
Cohesion: 0.11
Nodes (15): Attribution, Code of Conduct, Enforcement, Our pledge, Our standards, Scope, Before you open a pull request, Commits and pull requests (+7 more)

### Community 16 - "Profile.jsx"
Cohesion: 0.16
Nodes (31): Week 14 (built in code, Figma frames still to draw), uploadImage(), ActivityFeed(), Cover(), PALETTE, toneFor(), PencilIcon(), RepeatIcon() (+23 more)

### Community 17 - "compilerOptions"
Cohesion: 0.06
Nodes (31): compilerOptions, allowJs, checkJs, forceConsistentCasingInFileNames, noEmit, noFallthroughCasesInSwitch, skipLibCheck, target (+23 more)

### Community 18 - "harness.js"
Cohesion: 0.11
Nodes (18): srv, srv, srv, srv, srv, srv, srv, DEFAULTS (+10 more)

### Community 19 - "Ce"
Cohesion: 0.20
Nodes (15): Ce(), ed(), fc(), gh(), Ij(), Lb(), mj(), oh() (+7 more)

### Community 20 - "H"
Cohesion: 0.20
Nodes (12): ae(), H(), le(), ne(), Oe(), Qt(), re(), st() (+4 more)

### Community 21 - "be"
Cohesion: 0.38
Nodes (11): be(), Ee(), gt(), j(), L(), mt(), O(), se() (+3 more)

### Community 22 - "un"
Cohesion: 0.36
Nodes (8): un(), b(), d(), g(), m(), S(), v(), w()

### Community 23 - "unit.test.js"
Cohesion: 0.16
Nodes (19): findDocs, getStatus(), REVIEW_PAGE, SEARCH_PAGE, searchOpenLibrary(), inList(), one(), excerpt() (+11 more)

### Community 24 - "20261214002517_init.sql"
Cohesion: 0.12
Nodes (35): books, books_title, comments, comments_target, critic_requests, critic_requests_one_pending, critic_requests_user, dislikes (+27 more)

### Community 25 - "AsciiBook Component"
Cohesion: 0.39
Nodes (7): AsciiBook(), BOXES, coverDetail(), GLYPHS, mul(), rotation(), titlePixel()

### Community 26 - "me"
Cohesion: 0.25
Nodes (9): an(), e(), n(), at(), dt(), fe(), he(), me() (+1 more)

### Community 27 - "Ut"
Cohesion: 0.25
Nodes (8): B(), It(), Lt(), Ot(), Pt(), tt(), Ut(), zt()

### Community 28 - "devDependencies"
Cohesion: 0.13
Nodes (15): devDependencies, concurrently@10.1.0, jsdom@^31.2.0, prettier@^3.10.2, supabase@^3.6.0, @types/react@^19.3.3, @types/react-dom@^19.3.0, typescript@^7.0.2 (+7 more)

### Community 29 - "ze"
Cohesion: 0.31
Nodes (8): a(), c(), Y(), ze(), a(), c(), l(), s()

### Community 30 - "vitest"
Cohesion: 0.29
Nodes (5): @testing-library/react@^16.3.3, vitest@^5.1.2, @testing-library/react, vitest, setup()

### Community 31 - "ImageEditor.jsx"
Cohesion: 0.35
Nodes (13): ImageEditor(), render(), TEXT, baseScale(), checkImageFile(), clampOffset(), cropRect(), IMAGE_TYPES (+5 more)

### Community 32 - "Design"
Cohesion: 0.33
Nodes (5): Design, Foundations and components (frame "Components"), Profile mockup, Screens, Week 13 screens (Figma)

### Community 33 - "Profile page — design reference"
Cohesion: 0.40
Nodes (4): Contents, Profile page — design reference, Uploaded files, Viewing

### Community 34 - "Auth & Security Model"
Cohesion: 0.50
Nodes (3): Dev log, Sign-in page revamp (#7), UC-01 Sign up / log in

### Community 35 - "sn"
Cohesion: 0.67
Nodes (4): cn(), Ct(), rn(), sn()

### Community 36 - "on"
Cohesion: 0.83
Nodes (4): on(), c(), f(), l()

### Community 37 - "scripts"
Cohesion: 0.07
Nodes (28): scripts, backup, build, check, covers, db:diff, db:dump, db:new (+20 more)

### Community 38 - "body"
Cohesion: 0.14
Nodes (13): description, label, placeholder, render, body, attributes, id, type (+5 more)

### Community 42 - "types.d.ts"
Cohesion: 0.12
Nodes (11): AppOptions, Db, GoogleOptions, GoogleProfile, OpenLibraryDoc, OpenLibrarySearch, PaymentOptions, PublicUser (+3 more)

### Community 44 - "body"
Cohesion: 0.17
Nodes (11): description, label, body, attributes, id, type, validations, description (+3 more)

### Community 45 - "eslint.config.js"
Cohesion: 0.18
Nodes (10): eslint-config-prettier@^10.2.0, @eslint/js@^9.39.5, eslint-plugin-react@^7.37.5, eslint-plugin-react-hooks@^7.1.1, globals@^17.15.0, eslint-config-prettier, @eslint/js, eslint-plugin-react (+2 more)

### Community 46 - "updates"
Cohesion: 0.14
Nodes (13): dependency-type, dev-dependencies, dependency-name, update-types, interval, updates, directory, groups (+5 more)

### Community 47 - "dependencies"
Cohesion: 0.25
Nodes (8): dependencies, express@5.3.0, pg@^8.23.1, react@19.3.1, react-dom@19.3.1, react-router-dom@7.18.7, pg, react-dom

### Community 48 - "contact_links"
Cohesion: 0.33
Nodes (5): blank_issues_enabled, contact_links, about, name, url

### Community 49 - "vite"
Cohesion: 0.40
Nodes (4): vite@8.4.2, @vitejs/plugin-react@6.3.1, vite, @vitejs/plugin-react

### Community 50 - "pull_request_template.md"
Cohesion: 0.50
Nodes (3): Checklist, How I tested it, What and why

### Community 51 - ".prettierrc.json"
Cohesion: 0.50
Nodes (3): printWidth, singleQuote, trailingComma

### Community 53 - "auth.js"
Cohesion: 0.16
Nodes (24): accountRouter(), confirmPassword(), CHRISTMAS_PRICE_CENTS, authRouter(), checkEmail(), checkPassword(), checkUsername(), createSession() (+16 more)

### Community 54 - "app.js"
Cohesion: 0.19
Nodes (19): createApp(), requireJson(), loadUser(), parseCookies(), trustProxySetting(), errorHandler(), isExposedClientError(), exchangeWithGoogle() (+11 more)

### Community 55 - "users.js"
Cohesion: 0.18
Nodes (22): count(), escapeLike(), getEntry(), hydrate(), latestToday(), listEntries(), logsRouter(), markRead() (+14 more)

### Community 56 - "HttpError"
Cohesion: 0.17
Nodes (22): express, currentUser(), requireAuth(), booksRouter(), CRITIC_LINKS_MAX, CRITIC_NOTE_MAX, CRITIC_NOTE_MIN, criticsRouter() (+14 more)

### Community 58 - "Kniga — test checklist (use cases, end to end)"
Cohesion: 0.18
Nodes (10): 1. Visitors and accounts (UC-01), 2. Books and search (UC-02, UC-03), 3. Diary, ratings, reviews, tags (UC-05 – UC-10), 4. Profile, photo, Patron cover, 5. Social: follow, feed, likes, comments, notifications (week 12), 6. Lists (week 13), 7. Settings (week 13), 8. Critics and admin (weeks 13–14) (+2 more)

### Community 60 - "api"
Cohesion: 0.16
Nodes (22): api(), ApiError, AppearanceCard(), ChristmasPreview(), SHELF, user, withOffer(), useTheme() (+14 more)

### Community 61 - "reviews-paging.test.js"
Cohesion: 0.17
Nodes (10): createSqliteDb(), migrate(), srv, buildErd(), DESCRIPTIONS, OUT, parseSchema(), renderErd() (+2 more)

### Community 64 - "steps"
Cohesion: 0.06
Nodes (30): env, runs-on, steps, concurrency, cancel-in-progress, group, BACKUP_PASSPHRASE, DATABASE_URL (+22 more)

### Community 65 - "services"
Cohesion: 0.08
Nodes (23): databases, databaseName, name, plan, region, user, fromDatabase, key (+15 more)

### Community 66 - "deploy.test.js"
Cohesion: 0.18
Nodes (11): deliver(), escapeHtml(), mailProviderFromEnv(), outbox, parseAddress(), send(), toHtml(), srv (+3 more)

### Community 67 - "db/backup.js"
Cohesion: 0.17
Nodes (13): BACKUP_FORMAT, BACKUP_VERSION, checkBackup(), decode(), dumpDb(), encode(), ID_TABLES, insert() (+5 more)

### Community 68 - "App.jsx"
Cohesion: 0.14
Nodes (35): react, react-router-dom, App(), AppShell(), HomeRoute(), NotFoundRoute(), Shell(), AuthContext (+27 more)

### Community 70 - "Kniga — putting it online (week 14)"
Cohesion: 0.18
Nodes (10): 1a. Vercel (with the Supabase database), 1b. Server and database (Render), 2. Real email (Resend or Brevo), 3. Uploaded pictures, 4. Daily backups, 5. The log, 6. Indexes, Environment variables (+2 more)

### Community 72 - "pictures.test.js"
Cohesion: 0.33
Nodes (4): JPEG, PNG, srv, WEBP

### Community 73 - "openDb"
Cohesion: 0.26
Nodes (9): handler(), start(), applyVercelDefaults(), productionProblems(), openDb(), seed(), port, server (+1 more)

### Community 74 - "hardening.test.js"
Cohesion: 0.25
Nodes (8): applySchema(), connect(), createPostgresDb(), useSsl(), cached(), asked, lines, srv

### Community 76 - "Loading"
Cohesion: 0.18
Nodes (26): AdminBooks(), AdminOverview(), Avatar(), BookReview(), BookReviews(), SORTS, Comments(), CriticBadge() (+18 more)

### Community 77 - "Icons.jsx"
Cohesion: 0.15
Nodes (33): localToday(), ThemeMenuPicker(), BellIcon(), CameraIcon(), ChevronIcon(), ClockIcon(), HeartOutlineIcon(), MenuIcon() (+25 more)

### Community 79 - "demo-data.js"
Cohesion: 0.33
Nodes (8): DEMO_ADMIN, DEMO_CRITIC, DEMO_PASSWORD, DEMO_READERS, REVIEWS, rng(), seedDemo(), TAGS

### Community 80 - "vercel.json"
Cohesion: 0.18
Nodes (10): includeFiles, maxDuration, buildCommand, framework, functions, api/index.js, outputDirectory, regions (+2 more)

### Community 81 - "Patron.jsx"
Cohesion: 0.40
Nodes (8): MonthBars(), monthName(), dollars(), message(), Offer(), Patron(), ReadingStats(), TestCheckout()

### Community 82 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 83 - "admin.js"
Cohesion: 0.22
Nodes (18): adminRouter(), ROLES, STATUSES, toAdminUser(), toRequest(), validateBook(), endSessions(), isPatron() (+10 more)

### Community 85 - "payments.test.js"
Cohesion: 0.33
Nodes (4): demo, live, off, paid

## Knowledge Gaps
- **19 isolated node(s):** `/src/main.jsx entry module`, `Google Fonts (Hanken Grotesk, Newsreader, JetBrains Mono, Source Serif 4)`, `Spinning 3D ASCII book (generate_book.py, kniga-book-3d.svg)`, `Backend: Express + node:sqlite`, `Configuration env vars (PORT, DATABASE_PATH, APP_URL)` (+14 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 414 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **13 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `express` connect `HttpError` to `HttpError`, `package.json`, `dependencies`, `admin.js`, `auth.js`, `app.js`, `unit.test.js`, `users.js`?**
  _High betweenness centrality (0.098) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `api()` (e.g. with `Appearance.test.jsx` and `withOffer()`) actually correct?**
  _`api()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `/src/main.jsx entry module`, `Google Fonts (Hanken Grotesk, Newsreader, JetBrains Mono, Source Serif 4)`, `Spinning 3D ASCII book (generate_book.py, kniga-book-3d.svg)` to the rest of the system?**
  _19 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `States.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.1380952380952381 - nodes in this community are weakly interconnected._
- **Why does `react` connect `App.jsx` to `States.jsx`, `package.json`, `Loading`, `Icons.jsx`, `dependencies`, `Profile.jsx`, `Patron.jsx`, `AsciiBook Component`, `api`, `ImageEditor.jsx`?**
  _High betweenness centrality (0.052) - this node is a cross-community bridge._
- **Should `Python Book Animation Scripts` be split into smaller, more focused modules?**
  _Cohesion score 0.07591836734693877 - nodes in this community are weakly interconnected._
- **Why does `react-router-dom` connect `App.jsx` to `States.jsx`, `package.json`, `Loading`, `Icons.jsx`, `dependencies`, `Profile.jsx`, `Patron.jsx`, `api`?**
  _High betweenness centrality (0.039) - this node is a cross-community bridge._