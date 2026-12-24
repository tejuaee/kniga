# Graph Report - kniga  (2026-12-24)

## Corpus Check
- 165 files · ~168,554 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 6, .css 3, .example 1)

## Summary
- 1581 nodes · 4307 edges · 87 communities (79 shown, 8 thin omitted)
- Extraction: 96% EXTRACTED · 4% INFERRED · 0% AMBIGUOUS · INFERRED: 186 edges (avg confidence: 0.85)
- Token cost: 380,465 input · 0 output

## Graph Freshness
- Built from commit: `e8d3ef90`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- App.jsx
- HttpError
- Python Book Animation Scripts
- Profile Mockup & Features
- Vendored ReactDOM A
- Vendored ReactDOM B
- xk
- m
- package.json
- react-dom.js
- Vendored React Core
- Mockup Support Runtime
- Postgres Schema
- SQLite Schema
- ci.yml
- Mockup Support Helpers A
- Profile.jsx
- compilerOptions
- harness.js
- Mockup Support Helpers C
- Mockup Support Helpers D
- Mockup Support Helpers E
- Code of Conduct
- unit.test.js
- 20261214002517_init.sql
- AsciiBook Component
- Animated Book SVG
- Spinning Logo SVG
- devDependencies
- Sample Cover: LOTR
- Sample Cover: Homer
- ImageEditor.jsx
- Ce
- Mockup Support Helpers H
- Auth & Security Model
- Sample Cover: East of Eden
- Sample Cover: Harry Potter
- scripts
- body
- Tags Feature
- Reviews Feature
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
- be
- auth.js
- app.js
- logs.js
- HttpError
- users.js
- Kniga — test checklist (use cases, end to end)
- Design
- Search.jsx
- reviews-paging.test.js
- Kniga — database (ERD)
- supabase/README.md
- steps
- services
- deploy.test.js
- db/backup.js
- react
- H
- Kniga — putting it online (week 14)
- pictures.test.js
- openDb
- hardening.test.js
- payments
- Loading
- Icons.jsx
- sn
- demo-data.js
- vercel.json
- api
- repository
- admin.js
- app.js
- payments.test.js
- oauth.test.js

## God Nodes (most connected - your core abstractions)
1. `api()` - 83 edges
2. `HttpError` - 51 edges
3. `m()` - 47 edges
4. `Loading()` - 46 edges
5. `react` - 45 edges
6. `xk()` - 41 edges
7. `ApiError` - 35 edges
8. `react-router-dom` - 35 edges
9. `useAuth()` - 34 edges
10. `now()` - 32 edges

## Surprising Connections (you probably didn't know these)
- `1a. Vercel (with the Supabase database)` --references--> `applyVercelDefaults()`  [INFERRED]
  docs/DEPLOY.md → server/config.js
- `Where things go` --references--> `useServer()`  [INFERRED]
  CONTRIBUTING.md → server/test/harness.js
- `Where things go` --references--> `now()`  [INFERRED]
  CONTRIBUTING.md → server/db/index.js
- `Week 14 (built in code, Figma frames still to draw)` --references--> `ProfileHeader()`  [INFERRED]
  design/README.md → src/pages/Profile.jsx
- `Week 14 (built in code, Figma frames still to draw)` --references--> `PatronNotice()`  [INFERRED]
  design/README.md → src/pages/Profile.jsx

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Mockup localStorage persistence flow (kniga-top4, kniga-theme)** — design_profile_mockup_main_dc_persist, design_profile_mockup_main_dc_componentdidmount, design_profile_mockup_main_dc_rendervals [EXTRACTED 1.00]
- **Profile mockup sections rendered by renderVals** — design_profile_mockup_main_dc_top4_editor, design_profile_mockup_main_dc_book_picker, design_profile_mockup_main_dc_ratings_histogram, design_profile_mockup_main_dc_top_reviews, design_profile_mockup_main_dc_tags_aside, design_profile_mockup_main_dc_theme_toggle [EXTRACTED 1.00]
- **KNIGA implemented use cases (UC-01..UC-10)** — readme_uc01_signup_login, readme_uc02_search_books, readme_uc05_mark_as_read, readme_uc06_half_star_rating, readme_uc07_review, readme_uc08_like, readme_uc09_tags, readme_uc10_want_to_read [EXTRACTED 1.00]

## Communities (87 total, 8 thin omitted)

### Community 0 - "App.jsx"
Cohesion: 0.10
Nodes (31): App(), AppShell(), HomeRoute(), NotFoundRoute(), Shell(), AuthContext, AuthProvider(), GuestOnly() (+23 more)

### Community 1 - "HttpError"
Cohesion: 0.15
Nodes (32): Where things go, otherMember(), refuseDuplicate(), toBook(), HttpError, isId(), parseId(), assertBooksExist() (+24 more)

### Community 2 - "Python Book Animation Scripts"
Cohesion: 0.08
Nodes (30): build_frames(), dot(), frame_line(), gold_on_cover(), gold_on_spine(), hit_box(), letter_band(), main() (+22 more)

### Community 3 - "Profile Mockup & Features"
Cohesion: 0.05
Nodes (40): Main.dc.html profile mockup, Choose-a-book picker dialog, Component.books(), Component (DCLogic), Component.componentDidMount(), Component.persist(), Ratings half-star histogram, Component.renderVals() (+32 more)

### Community 4 - "Vendored ReactDOM A"
Cohesion: 0.09
Nodes (43): aa(), af(), ai(), bi(), ci(), Dg(), ef(), Eh() (+35 more)

### Community 5 - "Vendored ReactDOM B"
Cohesion: 0.16
Nodes (42): ac(), Bf(), dh(), b(), c(), d(), e(), f() (+34 more)

### Community 6 - "xk"
Cohesion: 0.08
Nodes (40): F(), B(), Bg(), bj(), Bk(), cf(), Cg(), $d() (+32 more)

### Community 7 - "m"
Cohesion: 0.08
Nodes (38): Ag(), Cc(), cd(), de(), df(), Eg(), gj(), Gk() (+30 more)

### Community 8 - "package.json"
Cohesion: 0.11
Nodes (17): description, eslint@^9.39.5, @types/express@^5.0.6, @types/pg@^8.23.1, typescript@^7.0.2, engines, node, keywords (+9 more)

### Community 9 - "react-dom.js"
Cohesion: 0.04
Nodes (68): $a(), Ab(), ah(), bc(), Bd(), be(), bh(), ch() (+60 more)

### Community 10 - "Vendored React Core"
Cohesion: 0.12
Nodes (20): q(), Z(), B(), C(), D(), E(), fa(), K() (+12 more)

### Community 11 - "Mockup Support Runtime"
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

### Community 15 - "Mockup Support Helpers A"
Cohesion: 0.31
Nodes (8): a(), c(), Y(), ze(), a(), c(), l(), s()

### Community 16 - "Profile.jsx"
Cohesion: 0.13
Nodes (41): ActivityFeed(), BookReview(), BookReviews(), SORTS, Cover(), PALETTE, toneFor(), EntryCard() (+33 more)

### Community 17 - "compilerOptions"
Cohesion: 0.06
Nodes (31): compilerOptions, allowJs, checkJs, forceConsistentCasingInFileNames, noEmit, noFallthroughCasesInSwitch, skipLibCheck, target (+23 more)

### Community 18 - "harness.js"
Cohesion: 0.12
Nodes (16): srv, srv, srv, srv, srv, srv, srv, srv (+8 more)

### Community 19 - "Mockup Support Helpers C"
Cohesion: 0.36
Nodes (8): un(), b(), d(), g(), m(), S(), v(), w()

### Community 20 - "Mockup Support Helpers D"
Cohesion: 0.25
Nodes (9): an(), e(), n(), at(), dt(), fe(), he(), me() (+1 more)

### Community 21 - "Mockup Support Helpers E"
Cohesion: 0.25
Nodes (8): B(), It(), Lt(), Ot(), Pt(), tt(), Ut(), zt()

### Community 22 - "Code of Conduct"
Cohesion: 0.11
Nodes (15): Attribution, Code of Conduct, Enforcement, Our pledge, Our standards, Scope, Before you open a pull request, Commits and pull requests (+7 more)

### Community 23 - "unit.test.js"
Cohesion: 0.13
Nodes (20): findDocs, getStatus(), REVIEW_PAGE, SEARCH_PAGE, searchOpenLibrary(), inList(), one(), all (+12 more)

### Community 24 - "20261214002517_init.sql"
Cohesion: 0.12
Nodes (35): books, books_title, comments, comments_target, critic_requests, critic_requests_one_pending, critic_requests_user, dislikes (+27 more)

### Community 25 - "AsciiBook Component"
Cohesion: 0.39
Nodes (7): AsciiBook(), BOXES, coverDetail(), GLYPHS, mul(), rotation(), titlePixel()

### Community 26 - "Animated Book SVG"
Cohesion: 0.40
Nodes (6): KNIGA Animated ASCII Book (kniga-book.svg), 52-frame ASCII Book Animation (f0-f51), CSS step-end Keyframe Frame Sequencer, Five-star Rating Motif, Page-turn Transition, Tagline: read. rate. remember.

### Community 27 - "Spinning Logo SVG"
Cohesion: 0.47
Nodes (6): Kniga Spinning Book Logo (ASCII-art SVG), ASCII-Art Leather Book with Gold KNIGA Title, Reduced-Motion Accessibility Fallback, 48-Frame Flipbook Spin Animation, Twinkling Star Background, 'k n i g a' Wordmark with Fleurons

### Community 28 - "devDependencies"
Cohesion: 0.11
Nodes (19): devDependencies, concurrently@10.1.0, jsdom@^31.2.0, prettier@^3.10.2, supabase@^3.6.0, @testing-library/dom@^10.4.2, @testing-library/react@^16.3.3, @types/node@^22.20.8 (+11 more)

### Community 29 - "Sample Cover: LOTR"
Cohesion: 0.67
Nodes (4): 50th Anniversary One-Volume Edition, J.R.R. Tolkien, The Lord of the Rings Book Cover (Mockup Asset), The Lord of the Rings

### Community 30 - "Sample Cover: Homer"
Cohesion: 0.50
Nodes (4): Bernard Knox (introductions and notes), Book Cover: Homer - The Iliad / The Odyssey (Fagles translation), Homer (author), Robert Fagles (translator)

### Community 31 - "ImageEditor.jsx"
Cohesion: 0.35
Nodes (13): ImageEditor(), render(), TEXT, baseScale(), checkImageFile(), clampOffset(), cropRect(), IMAGE_TYPES (+5 more)

### Community 32 - "Ce"
Cohesion: 0.20
Nodes (15): Ce(), ed(), fc(), gh(), Ij(), Lb(), mj(), oh() (+7 more)

### Community 33 - "Mockup Support Helpers H"
Cohesion: 0.83
Nodes (4): on(), c(), f(), l()

### Community 34 - "Auth & Security Model"
Cohesion: 0.50
Nodes (3): Dev log, Sign-in page revamp (#7), UC-01 Sign up / log in

### Community 35 - "Sample Cover: East of Eden"
Cohesion: 1.00
Nodes (3): East of Eden Book Cover (John Steinbeck), East of Eden, John Steinbeck

### Community 36 - "Sample Cover: Harry Potter"
Cohesion: 0.67
Nodes (3): J.K. Rowling, Harry Potter and the Sorcerer's Stone (Book 1), Harry Potter and the Sorcerer's Stone Book Cover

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

### Community 52 - "be"
Cohesion: 0.38
Nodes (11): be(), Ee(), gt(), j(), L(), mt(), O(), se() (+3 more)

### Community 53 - "auth.js"
Cohesion: 0.20
Nodes (25): accountRouter(), confirmPassword(), CHRISTMAS_PRICE_CENTS, authRouter(), checkEmail(), checkPassword(), checkUsername(), createSession() (+17 more)

### Community 54 - "app.js"
Cohesion: 0.31
Nodes (11): parseCookies(), exchangeWithGoogle(), fail(), googleFromEnv(), oauthRouter(), pickUsername(), redirectUri(), safeNext() (+3 more)

### Community 55 - "logs.js"
Cohesion: 0.33
Nodes (11): escapeLike(), getEntry(), hydrate(), latestToday(), listEntries(), logsRouter(), markRead(), normalizeTag() (+3 more)

### Community 56 - "HttpError"
Cohesion: 0.17
Nodes (21): express, currentUser(), requireAuth(), CRITIC_LINKS_MAX, CRITIC_NOTE_MAX, CRITIC_NOTE_MIN, criticsRouter(), isWebLink() (+13 more)

### Community 57 - "users.js"
Cohesion: 0.33
Nodes (11): count(), unnotify(), BIO_MAX, favorites(), findUser(), followerCount(), ratingCounts(), readerCards() (+3 more)

### Community 58 - "Kniga — test checklist (use cases, end to end)"
Cohesion: 0.18
Nodes (10): 1. Visitors and accounts (UC-01), 2. Books and search (UC-02, UC-03), 3. Diary, ratings, reviews, tags (UC-05 – UC-10), 4. Profile, photo, Patron cover, 5. Social: follow, feed, likes, comments, notifications (week 12), 6. Lists (week 13), 7. Settings (week 13), 8. Critics and admin (weeks 13–14) (+2 more)

### Community 59 - "Design"
Cohesion: 0.33
Nodes (5): Design, Foundations and components (frame "Components"), Profile mockup, Screens, Week 13 screens (Figma)

### Community 60 - "Search.jsx"
Cohesion: 0.28
Nodes (7): FollowButton(), SearchIcon(), OpenLibrarySearch(), ReaderList(), setFollowing(), Search(), TABS

### Community 61 - "reviews-paging.test.js"
Cohesion: 0.17
Nodes (10): createSqliteDb(), migrate(), buildErd(), DESCRIPTIONS, OUT, parseSchema(), renderErd(), ROOT (+2 more)

### Community 64 - "steps"
Cohesion: 0.06
Nodes (30): env, runs-on, steps, concurrency, cancel-in-progress, group, BACKUP_PASSPHRASE, DATABASE_URL (+22 more)

### Community 65 - "services"
Cohesion: 0.08
Nodes (23): databases, databaseName, name, plan, region, user, fromDatabase, key (+15 more)

### Community 66 - "deploy.test.js"
Cohesion: 0.23
Nodes (10): deliver(), escapeHtml(), mailProviderFromEnv(), outbox, parseAddress(), send(), toHtml(), proxied (+2 more)

### Community 67 - "db/backup.js"
Cohesion: 0.17
Nodes (13): [command, file], yes, BACKUP_FORMAT, BACKUP_VERSION, checkBackup(), decode(), dumpDb(), encode() (+5 more)

### Community 68 - "react"
Cohesion: 0.17
Nodes (25): react, react-router-dom, ApiError, BookForm(), FIELDS, AuthLayout(), FeaturedWindow(), SUBJECTS (+17 more)

### Community 69 - "H"
Cohesion: 0.20
Nodes (12): ae(), H(), le(), ne(), Oe(), Qt(), re(), st() (+4 more)

### Community 70 - "Kniga — putting it online (week 14)"
Cohesion: 0.18
Nodes (10): 1a. Vercel (with the Supabase database), 1b. Server and database (Render), 2. Real email (Resend or Brevo), 3. Uploaded pictures, 4. Daily backups, 5. The log, 6. Indexes, Environment variables (+2 more)

### Community 72 - "pictures.test.js"
Cohesion: 0.33
Nodes (4): JPEG, PNG, srv, WEBP

### Community 73 - "openDb"
Cohesion: 0.23
Nodes (10): handler(), start(), applyVercelDefaults(), christmasIsFree(), productionProblems(), openDb(), seed(), port (+2 more)

### Community 74 - "hardening.test.js"
Cohesion: 0.25
Nodes (7): applySchema(), connect(), createPostgresDb(), useSsl(), asked, lines, srv

### Community 76 - "Loading"
Cohesion: 0.21
Nodes (21): AdminBooks(), message(), AdminOverview(), Avatar(), Comments(), CriticBadge(), EmptyState(), LoadError() (+13 more)

### Community 77 - "Icons.jsx"
Cohesion: 0.20
Nodes (24): Week 14 (built in code, Figma frames still to draw), uploadImage(), ChevronIcon(), PlusIcon(), XIcon(), BookSearch(), LogModal(), Modal() (+16 more)

### Community 78 - "sn"
Cohesion: 0.67
Nodes (4): cn(), Ct(), rn(), sn()

### Community 79 - "demo-data.js"
Cohesion: 0.33
Nodes (8): DEMO_ADMIN, DEMO_CRITIC, DEMO_PASSWORD, DEMO_READERS, REVIEWS, rng(), seedDemo(), TAGS

### Community 80 - "vercel.json"
Cohesion: 0.18
Nodes (10): includeFiles, maxDuration, buildCommand, framework, functions, api/index.js, outputDirectory, regions (+2 more)

### Community 81 - "api"
Cohesion: 0.16
Nodes (17): @testing-library/react, vitest, api(), localToday(), user, withOffer(), MonthBars(), monthName() (+9 more)

### Community 82 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

### Community 83 - "admin.js"
Cohesion: 0.26
Nodes (15): adminRouter(), ROLES, STATUSES, toAdminUser(), toRequest(), validateBook(), isPatron(), requireAdmin() (+7 more)

### Community 84 - "app.js"
Cohesion: 0.33
Nodes (10): createApp(), requireJson(), booksRouter(), trustProxySetting(), errorHandler(), isExposedClientError(), paymentsFromEnv(), createLimiter() (+2 more)

### Community 85 - "payments.test.js"
Cohesion: 0.33
Nodes (4): demo, live, off, paid

### Community 86 - "oauth.test.js"
Cohesion: 0.40
Nodes (3): PROFILES, srv, ./types.js

## Knowledge Gaps
- **31 isolated node(s):** `CSS step-end Keyframe Frame Sequencer`, `Page-turn Transition`, `'k n i g a' Wordmark with Fleurons`, `Twinkling Star Background`, `50th Anniversary One-Volume Edition` (+26 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 422 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `express` connect `HttpError` to `HttpError`, `package.json`, `dependencies`, `admin.js`, `app.js`, `auth.js`, `logs.js`, `unit.test.js`, `app.js`, `users.js`?**
  _High betweenness centrality (0.099) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `api()` (e.g. with `Appearance.test.jsx` and `withOffer()`) actually correct?**
  _`api()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `CSS step-end Keyframe Frame Sequencer`, `Page-turn Transition`, `'k n i g a' Wordmark with Fleurons` to the rest of the system?**
  _31 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `App.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.10048309178743961 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `App.jsx`, `package.json`, `Loading`, `Icons.jsx`, `dependencies`, `Profile.jsx`, `api`, `AsciiBook Component`, `Search.jsx`, `ImageEditor.jsx`?**
  _High betweenness centrality (0.061) - this node is a cross-community bridge._
- **Should `Python Book Animation Scripts` be split into smaller, more focused modules?**
  _Cohesion score 0.07591836734693877 - nodes in this community are weakly interconnected._
- **Why does `react-router-dom` connect `react` to `App.jsx`, `package.json`, `Loading`, `Icons.jsx`, `dependencies`, `Profile.jsx`, `api`, `Search.jsx`?**
  _High betweenness centrality (0.041) - this node is a cross-community bridge._