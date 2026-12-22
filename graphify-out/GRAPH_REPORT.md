# Graph Report - kniga  (2026-12-22)

## Corpus Check
- 155 files · ~160,277 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 11 file(s) not represented in the graph (top: (none) 6, .css 3, .example 1)

## Summary
- 1531 nodes · 4091 edges · 83 communities (75 shown, 8 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 185 edges (avg confidence: 0.85)
- Token cost: 380,465 input · 0 output

## Graph Freshness
- Built from commit: `4ab648a1`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- auth.jsx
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
- api
- reviews-paging.test.js
- Kniga — database (ERD)
- supabase/README.md
- steps
- services
- deploy.test.js
- db/backup.js
- react
- ok
- Kniga — putting it online (week 14)
- pictures.test.js
- openDb
- hardening.test.js
- Loading
- Icons.jsx
- sn
- demo-data.js
- vercel.json
- States.jsx
- repository

## God Nodes (most connected - your core abstractions)
1. `api()` - 73 edges
2. `m()` - 47 edges
3. `HttpError` - 45 edges
4. `react` - 42 edges
5. `xk()` - 41 edges
6. `Loading()` - 39 edges
7. `react-router-dom` - 32 edges
8. `useAuth()` - 31 edges
9. `ApiError` - 31 edges
10. `createApp()` - 29 edges

## Surprising Connections (you probably didn't know these)
- `1a. Vercel (with the Supabase database)` --references--> `applyVercelDefaults()`  [INFERRED]
  docs/DEPLOY.md → server/config.js
- `Where things go` --references--> `useServer()`  [INFERRED]
  CONTRIBUTING.md → server/test/harness.js
- `Where things go` --references--> `HttpError`  [INFERRED]
  CONTRIBUTING.md → server/http.js
- `Where things go` --references--> `now()`  [INFERRED]
  CONTRIBUTING.md → server/db/index.js
- `Where things go` --references--> `parseId()`  [INFERRED]
  CONTRIBUTING.md → server/http.js

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Mockup localStorage persistence flow (kniga-top4, kniga-theme)** — design_profile_mockup_main_dc_persist, design_profile_mockup_main_dc_componentdidmount, design_profile_mockup_main_dc_rendervals [EXTRACTED 1.00]
- **Profile mockup sections rendered by renderVals** — design_profile_mockup_main_dc_top4_editor, design_profile_mockup_main_dc_book_picker, design_profile_mockup_main_dc_ratings_histogram, design_profile_mockup_main_dc_top_reviews, design_profile_mockup_main_dc_tags_aside, design_profile_mockup_main_dc_theme_toggle [EXTRACTED 1.00]
- **KNIGA implemented use cases (UC-01..UC-10)** — readme_uc01_signup_login, readme_uc02_search_books, readme_uc05_mark_as_read, readme_uc06_half_star_rating, readme_uc07_review, readme_uc08_like, readme_uc09_tags, readme_uc10_want_to_read [EXTRACTED 1.00]

## Communities (83 total, 8 thin omitted)

### Community 0 - "auth.jsx"
Cohesion: 0.14
Nodes (16): AuthContext, AuthProvider(), SHELF, ThemeMenuPicker(), useTheme(), BellIcon(), MenuIcon(), Nav() (+8 more)

### Community 1 - "HttpError"
Cohesion: 0.15
Nodes (36): Where things go, adminRouter(), STATUSES, toAdminUser(), toRequest(), requireAdmin(), escapeLike(), inList() (+28 more)

### Community 2 - "Python Book Animation Scripts"
Cohesion: 0.08
Nodes (30): build_frames(), dot(), frame_line(), gold_on_cover(), gold_on_spine(), hit_box(), letter_band(), main() (+22 more)

### Community 3 - "Profile Mockup & Features"
Cohesion: 0.05
Nodes (40): Main.dc.html profile mockup, Choose-a-book picker dialog, Component.books(), Component (DCLogic), Component.componentDidMount(), Component.persist(), Ratings half-star histogram, Component.renderVals() (+32 more)

### Community 4 - "Vendored ReactDOM A"
Cohesion: 0.09
Nodes (40): aa(), af(), ah(), Eg(), $g(), gf(), gi(), hc() (+32 more)

### Community 5 - "Vendored ReactDOM B"
Cohesion: 0.15
Nodes (44): ac(), Bf(), dh(), b(), c(), d(), e(), f() (+36 more)

### Community 6 - "xk"
Cohesion: 0.08
Nodes (40): F(), B(), Bg(), bj(), Bk(), cf(), Cg(), $d() (+32 more)

### Community 7 - "m"
Cohesion: 0.13
Nodes (24): Ag(), Cc(), cd(), de(), df(), gj(), Gk(), $h() (+16 more)

### Community 8 - "package.json"
Cohesion: 0.11
Nodes (17): description, prettier@^3.10.2, @types/express@^5.0.6, @types/node@^22.20.8, @types/pg@^8.23.1, engines, node, keywords (+9 more)

### Community 9 - "react-dom.js"
Cohesion: 0.05
Nodes (46): $a(), Ab(), Bd(), bh(), ch(), Ck(), dd(), Fa() (+38 more)

### Community 10 - "Vendored React Core"
Cohesion: 0.12
Nodes (20): q(), Z(), B(), C(), D(), E(), fa(), K() (+12 more)

### Community 11 - "Mockup Support Runtime"
Cohesion: 0.10
Nodes (16): ae(), Bt(), _e(), fn(), Ft(), Ie(), je(), le() (+8 more)

### Community 12 - "Postgres Schema"
Cohesion: 0.10
Nodes (41): books, books_author_trgm, books_isbn, books_title, books_title_trgm, comments, comments_target, critic_requests (+33 more)

### Community 13 - "SQLite Schema"
Cohesion: 0.11
Nodes (37): books, books_isbn, books_title, comments, comments_target, critic_requests, critic_requests_one_pending, critic_requests_user (+29 more)

### Community 14 - "ci.yml"
Cohesion: 0.07
Nodes (35): name, needs, runs-on, steps, concurrency, cancel-in-progress, group, jobs (+27 more)

### Community 15 - "Mockup Support Helpers A"
Cohesion: 0.21
Nodes (11): a(), c(), hn(), Rt(), X(), Y(), ze(), a() (+3 more)

### Community 16 - "Profile.jsx"
Cohesion: 0.18
Nodes (31): ActivityFeed(), BookReviews(), Cover(), PALETTE, toneFor(), HeartIcon(), PencilIcon(), RepeatIcon() (+23 more)

### Community 17 - "compilerOptions"
Cohesion: 0.06
Nodes (31): compilerOptions, allowJs, checkJs, forceConsistentCasingInFileNames, noEmit, noFallthroughCasesInSwitch, skipLibCheck, target (+23 more)

### Community 18 - "harness.js"
Cohesion: 0.11
Nodes (18): srv, srv, srv, srv, srv, srv, DEFAULTS, today() (+10 more)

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
Cohesion: 0.16
Nodes (22): booksRouter(), findDocs, getStatus(), REVIEW_PAGE, SEARCH_PAGE, searchOpenLibrary(), toBook(), one() (+14 more)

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
Nodes (19): devDependencies, concurrently@10.1.0, eslint@^9.39.5, jsdom@^31.2.0, supabase@^3.6.0, @testing-library/dom@^10.4.2, @testing-library/react@^16.3.3, @types/react@^19.3.3 (+11 more)

### Community 29 - "Sample Cover: LOTR"
Cohesion: 0.67
Nodes (4): 50th Anniversary One-Volume Edition, J.R.R. Tolkien, The Lord of the Rings Book Cover (Mockup Asset), The Lord of the Rings

### Community 30 - "Sample Cover: Homer"
Cohesion: 0.50
Nodes (4): Bernard Knox (introductions and notes), Book Cover: Homer - The Iliad / The Odyssey (Fagles translation), Homer (author), Robert Fagles (translator)

### Community 31 - "ImageEditor.jsx"
Cohesion: 0.24
Nodes (15): vitest@^5.1.2, vitest, ImageEditor(), render(), TEXT, baseScale(), checkImageFile(), clampOffset() (+7 more)

### Community 32 - "Ce"
Cohesion: 0.10
Nodes (31): bc(), be(), Ce(), ec(), ed(), fc(), Fg(), fj() (+23 more)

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
Cohesion: 0.13
Nodes (10): AppOptions, Db, GoogleOptions, GoogleProfile, OpenLibraryDoc, OpenLibrarySearch, PublicUser, Queries (+2 more)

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
Cohesion: 0.33
Nodes (6): dependencies, express@5.3.0, react@19.3.1, react-dom@19.3.1, react-router-dom@7.18.7, react-dom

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
Cohesion: 0.22
Nodes (18): be(), Ee(), gt(), H(), j(), L(), mt(), O() (+10 more)

### Community 53 - "auth.js"
Cohesion: 0.16
Nodes (26): accountRouter(), confirmPassword(), CHRISTMAS_PRICE_CENTS, authRouter(), checkEmail(), checkPassword(), checkUsername(), createSession() (+18 more)

### Community 54 - "app.js"
Cohesion: 0.20
Nodes (17): createApp(), requireJson(), parseCookies(), errorHandler(), isExposedClientError(), exchangeWithGoogle(), fail(), googleFromEnv() (+9 more)

### Community 55 - "logs.js"
Cohesion: 0.36
Nodes (10): getEntry(), hydrate(), latestToday(), listEntries(), logsRouter(), markRead(), normalizeTag(), saveTags() (+2 more)

### Community 56 - "HttpError"
Cohesion: 0.17
Nodes (20): express, currentUser(), requireAuth(), CRITIC_LINKS_MAX, CRITIC_NOTE_MAX, CRITIC_NOTE_MIN, criticsRouter(), isWebLink() (+12 more)

### Community 57 - "users.js"
Cohesion: 0.31
Nodes (12): pageParam(), count(), unnotify(), BIO_MAX, favorites(), findUser(), followerCount(), ratingCounts() (+4 more)

### Community 58 - "Kniga — test checklist (use cases, end to end)"
Cohesion: 0.18
Nodes (10): 1. Visitors and accounts (UC-01), 2. Books and search (UC-02, UC-03), 3. Diary, ratings, reviews, tags (UC-05 – UC-10), 4. Profile, photo, Patron cover, 5. Social: follow, feed, likes, comments, notifications (week 12), 6. Lists (week 13), 7. Settings (week 13), 8. Critics and admin (weeks 13–14) (+2 more)

### Community 59 - "Design"
Cohesion: 0.33
Nodes (5): Design, Foundations and components (frame "Components"), Profile mockup, Screens, Week 13 screens (Figma)

### Community 60 - "api"
Cohesion: 0.20
Nodes (15): Week 14 (built in code, Figma frames still to draw), api(), uploadImage(), user, withOffer(), FollowButton(), OpenLibrarySearch(), ReaderList() (+7 more)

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
Nodes (10): deliver(), escapeHtml(), mailProviderFromEnv(), outbox, parseAddress(), send(), toHtml(), srv (+2 more)

### Community 67 - "db/backup.js"
Cohesion: 0.17
Nodes (13): [command, file], yes, BACKUP_FORMAT, BACKUP_VERSION, checkBackup(), decode(), dumpDb(), encode() (+5 more)

### Community 68 - "react"
Cohesion: 0.13
Nodes (40): react, react-router-dom, ApiError, App(), AppShell(), HomeRoute(), NotFoundRoute(), Shell() (+32 more)

### Community 69 - "ok"
Cohesion: 0.15
Nodes (22): U(), ai(), bi(), ci(), Dg(), ef(), Eh(), fb() (+14 more)

### Community 70 - "Kniga — putting it online (week 14)"
Cohesion: 0.18
Nodes (10): 1a. Vercel (with the Supabase database), 1b. Server and database (Render), 2. Real email (Resend or Brevo), 3. Uploaded pictures, 4. Daily backups, 5. The log, 6. Indexes, Environment variables (+2 more)

### Community 72 - "pictures.test.js"
Cohesion: 0.33
Nodes (4): JPEG, PNG, srv, WEBP

### Community 73 - "openDb"
Cohesion: 0.23
Nodes (10): handler(), start(), applyVercelDefaults(), productionProblems(), trustProxySetting(), openDb(), seed(), port (+2 more)

### Community 74 - "hardening.test.js"
Cohesion: 0.23
Nodes (9): pg@^8.23.1, pg, applySchema(), connect(), createPostgresDb(), useSsl(), asked, lines (+1 more)

### Community 76 - "Loading"
Cohesion: 0.22
Nodes (18): Avatar(), BookReview(), SORTS, Comments(), CriticBadge(), EntryCard(), CommentIcon(), LikeButton() (+10 more)

### Community 77 - "Icons.jsx"
Cohesion: 0.17
Nodes (27): localToday(), CameraIcon(), ChevronIcon(), ClockIcon(), HeartOutlineIcon(), PlusIcon(), SearchIcon(), stroke (+19 more)

### Community 78 - "sn"
Cohesion: 0.67
Nodes (4): cn(), Ct(), rn(), sn()

### Community 79 - "demo-data.js"
Cohesion: 0.33
Nodes (8): DEMO_ADMIN, DEMO_CRITIC, DEMO_PASSWORD, DEMO_READERS, REVIEWS, rng(), seedDemo(), TAGS

### Community 80 - "vercel.json"
Cohesion: 0.18
Nodes (10): includeFiles, maxDuration, buildCommand, framework, functions, api/index.js, outputDirectory, regions (+2 more)

### Community 81 - "States.jsx"
Cohesion: 0.27
Nodes (3): ErrorBoundary, PageError(), NotFound()

### Community 82 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

## Knowledge Gaps
- **31 isolated node(s):** `CSS step-end Keyframe Frame Sequencer`, `Page-turn Transition`, `'k n i g a' Wordmark with Fleurons`, `Twinkling Star Background`, `50th Anniversary One-Volume Edition` (+26 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 411 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **8 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `express` connect `HttpError` to `HttpError`, `package.json`, `dependencies`, `auth.js`, `app.js`, `unit.test.js`, `logs.js`, `users.js`?**
  _High betweenness centrality (0.075) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `api()` (e.g. with `Appearance.test.jsx` and `withOffer()`) actually correct?**
  _`api()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **What connects `CSS step-end Keyframe Frame Sequencer`, `Page-turn Transition`, `'k n i g a' Wordmark with Fleurons` to the rest of the system?**
  _31 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `auth.jsx` be split into smaller, more focused modules?**
  _Cohesion score 0.14492753623188406 - nodes in this community are weakly interconnected._
- **Why does `react` connect `react` to `auth.jsx`, `package.json`, `Loading`, `Icons.jsx`, `dependencies`, `Profile.jsx`, `States.jsx`, `AsciiBook Component`, `api`, `ImageEditor.jsx`?**
  _High betweenness centrality (0.047) - this node is a cross-community bridge._
- **Are the 9 inferred relationships involving `xk()` (e.g. with `F()` and `c()`) actually correct?**
  _`xk()` has 9 INFERRED edges - model-reasoned connections that need verification._
- **Should `Python Book Animation Scripts` be split into smaller, more focused modules?**
  _Cohesion score 0.07591836734693877 - nodes in this community are weakly interconnected._