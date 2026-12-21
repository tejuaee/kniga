# Graph Report - kniga  (2026-11-30)

## Corpus Check
- 96 files · ~103,530 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 7 file(s) not represented in the graph (top: (none) 5, .example 1, .css 1)

## Summary
- 1105 nodes · 2827 edges · 54 communities (49 shown, 5 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 170 edges (avg confidence: 0.85)
- Token cost: 380,465 input · 0 output

## Graph Freshness
- Built from commit: `7f611e34`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- React Frontend App
- Express Backend API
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
- Mockup Support Helpers B
- compilerOptions
- harness.js
- Mockup Support Helpers C
- Mockup Support Helpers D
- Mockup Support Helpers E
- Code of Conduct
- uk
- Vendored ReactDOM J
- AsciiBook Component
- Animated Book SVG
- Spinning Logo SVG
- devDependencies
- Sample Cover: LOTR
- Sample Cover: Homer
- Mockup Support Helpers F
- hn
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
- repository
- prettier@^3.10.1

## God Nodes (most connected - your core abstractions)
1. `m()` - 47 edges
2. `api()` - 46 edges
3. `xk()` - 41 edges
4. `HttpError` - 31 edges
5. `react` - 30 edges
6. `Cover()` - 26 edges
7. `ri()` - 25 edges
8. `react-router-dom` - 23 edges
9. `dh()` - 21 edges
10. `listsRouter()` - 21 edges

## Surprising Connections (you probably didn't know these)
- `Where things go` --references--> `useServer()`  [INFERRED]
  CONTRIBUTING.md → server/test/harness.js
- `Where things go` --references--> `now()`  [INFERRED]
  CONTRIBUTING.md → server/db/index.js
- `Where things go` --references--> `HttpError`  [INFERRED]
  CONTRIBUTING.md → server/http.js
- `Where things go` --references--> `parseId()`  [INFERRED]
  CONTRIBUTING.md → server/http.js
- `Component.books()` --semantically_similar_to--> `58-book seeded starting catalog`  [INFERRED] [semantically similar]
  design/profile-mockup/Main.dc.html → README.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Mockup localStorage persistence flow (kniga-top4, kniga-theme)** — design_profile_mockup_main_dc_persist, design_profile_mockup_main_dc_componentdidmount, design_profile_mockup_main_dc_rendervals [EXTRACTED 1.00]
- **Profile mockup sections rendered by renderVals** — design_profile_mockup_main_dc_top4_editor, design_profile_mockup_main_dc_book_picker, design_profile_mockup_main_dc_ratings_histogram, design_profile_mockup_main_dc_top_reviews, design_profile_mockup_main_dc_tags_aside, design_profile_mockup_main_dc_theme_toggle [EXTRACTED 1.00]
- **KNIGA implemented use cases (UC-01..UC-10)** — readme_uc01_signup_login, readme_uc02_search_books, readme_uc05_mark_as_read, readme_uc06_half_star_rating, readme_uc07_review, readme_uc08_like, readme_uc09_tags, readme_uc10_want_to_read [EXTRACTED 1.00]

## Communities (54 total, 5 thin omitted)

### Community 0 - "React Frontend App"
Cohesion: 0.07
Nodes (97): react, react-router-dom, @testing-library/react, vitest, api(), ApiError, localToday(), App() (+89 more)

### Community 1 - "Express Backend API"
Cohesion: 0.05
Nodes (96): Where things go, express, createApp(), requireJson(), authRouter(), createSession(), currentUser(), DEV_GUEST (+88 more)

### Community 2 - "Python Book Animation Scripts"
Cohesion: 0.08
Nodes (30): build_frames(), dot(), frame_line(), gold_on_cover(), gold_on_spine(), hit_box(), letter_band(), main() (+22 more)

### Community 3 - "Profile Mockup & Features"
Cohesion: 0.05
Nodes (40): Main.dc.html profile mockup, Choose-a-book picker dialog, Component.books(), Component (DCLogic), Component.componentDidMount(), Component.persist(), Ratings half-star histogram, Component.renderVals() (+32 more)

### Community 4 - "Vendored ReactDOM A"
Cohesion: 0.10
Nodes (34): ah(), Dg(), fb(), $g(), gf(), gi(), hb(), hi() (+26 more)

### Community 5 - "Vendored ReactDOM B"
Cohesion: 0.17
Nodes (40): aa(), ac(), ci(), dh(), b(), c(), d(), e() (+32 more)

### Community 6 - "xk"
Cohesion: 0.12
Nodes (30): F(), B(), Bk(), cf(), Db(), Dc(), di(), fi() (+22 more)

### Community 7 - "m"
Cohesion: 0.09
Nodes (35): af(), Cc(), cd(), de(), df(), Eg(), gj(), Gk() (+27 more)

### Community 8 - "package.json"
Cohesion: 0.12
Nodes (15): description, @testing-library/dom@^10.4.2, @types/express@^4.17.25, typescript@^7.0.2, engines, node, keywords, license (+7 more)

### Community 9 - "react-dom.js"
Cohesion: 0.04
Nodes (70): $a(), Ab(), Ag(), bc(), Bd(), be(), Bg(), bj() (+62 more)

### Community 10 - "Vendored React Core"
Cohesion: 0.11
Nodes (22): q(), Z(), B(), C(), D(), ld(), Qh(), E() (+14 more)

### Community 11 - "Mockup Support Runtime"
Cohesion: 0.10
Nodes (16): ae(), cn(), Ct(), _e(), fn(), Ie(), je(), le() (+8 more)

### Community 12 - "Postgres Schema"
Cohesion: 0.14
Nodes (29): books, books_title, comments, comments_target, dislikes, dislikes_target, email_verifications, entry_tags (+21 more)

### Community 13 - "SQLite Schema"
Cohesion: 0.15
Nodes (27): books, books_title, comments, comments_target, dislikes, dislikes_target, email_verifications, entry_tags (+19 more)

### Community 14 - "ci.yml"
Cohesion: 0.07
Nodes (35): name, needs, runs-on, steps, concurrency, cancel-in-progress, group, jobs (+27 more)

### Community 15 - "Mockup Support Helpers A"
Cohesion: 0.21
Nodes (14): be(), a(), c(), gt(), L(), ue(), we(), Y() (+6 more)

### Community 16 - "Mockup Support Helpers B"
Cohesion: 0.22
Nodes (15): Ee(), H(), j(), mt(), O(), Oe(), re(), se() (+7 more)

### Community 17 - "compilerOptions"
Cohesion: 0.06
Nodes (31): compilerOptions, allowJs, checkJs, forceConsistentCasingInFileNames, noEmit, noFallthroughCasesInSwitch, skipLibCheck, target (+23 more)

### Community 18 - "harness.js"
Cohesion: 0.16
Nodes (11): outbox, srv, srv, srv, DEFAULTS, today(), useServer(), srv (+3 more)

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

### Community 23 - "uk"
Cohesion: 0.15
Nodes (17): ai(), Bf(), bi(), eb(), ef(), Eh(), ff(), kb() (+9 more)

### Community 24 - "Vendored ReactDOM J"
Cohesion: 0.14
Nodes (15): bh(), ch(), Ck(), Hk(), Id(), Ie(), ii(), ji() (+7 more)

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
Cohesion: 0.12
Nodes (17): devDependencies, concurrently@9.0.1, eslint@^9.39.5, jsdom@^31.0.1, @testing-library/react@^16.3.3, @types/node@^22.20.7, @types/pg@^8.23.1, @types/react@^18.3.32 (+9 more)

### Community 29 - "Sample Cover: LOTR"
Cohesion: 0.67
Nodes (4): 50th Anniversary One-Volume Edition, J.R.R. Tolkien, The Lord of the Rings Book Cover (Mockup Asset), The Lord of the Rings

### Community 30 - "Sample Cover: Homer"
Cohesion: 0.50
Nodes (4): Bernard Knox (introductions and notes), Book Cover: Homer - The Iliad / The Odyssey (Fagles translation), Homer (author), Robert Fagles (translator)

### Community 31 - "Mockup Support Helpers F"
Cohesion: 0.50
Nodes (4): Bt(), Ft(), P(), Wt()

### Community 32 - "hn"
Cohesion: 0.50
Nodes (4): hn(), Rt(), X(), qe()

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
Cohesion: 0.12
Nodes (16): scripts, build, check, covers, dev, dev:api, dev:web, format (+8 more)

### Community 38 - "body"
Cohesion: 0.14
Nodes (13): description, label, placeholder, render, body, attributes, id, type (+5 more)

### Community 42 - "types.d.ts"
Cohesion: 0.15
Nodes (8): AppOptions, Db, OpenLibraryDoc, OpenLibrarySearch, PublicUser, Queries, Row, SqlParam

### Community 44 - "body"
Cohesion: 0.17
Nodes (11): description, label, body, attributes, id, type, validations, description (+3 more)

### Community 45 - "eslint.config.js"
Cohesion: 0.18
Nodes (10): eslint-config-prettier@^10.1.9, @eslint/js@^9.39.5, eslint-plugin-react@^7.37.5, eslint-plugin-react-hooks@^5.2.0, globals@^17.14.0, eslint-config-prettier, @eslint/js, eslint-plugin-react (+2 more)

### Community 46 - "updates"
Cohesion: 0.18
Nodes (10): dependency-type, dev-dependencies, interval, updates, directory, groups, open-pull-requests-limit, package-ecosystem (+2 more)

### Community 47 - "dependencies"
Cohesion: 0.25
Nodes (8): dependencies, express@4.21.1, pg@^8.23.1, react@18.3.1, react-dom@18.3.1, react-router-dom@6.26.2, pg, react-dom

### Community 48 - "contact_links"
Cohesion: 0.33
Nodes (5): blank_issues_enabled, contact_links, about, name, url

### Community 49 - "vite"
Cohesion: 0.40
Nodes (4): vite@5.4.8, @vitejs/plugin-react@4.3.2, vite, @vitejs/plugin-react

### Community 50 - "pull_request_template.md"
Cohesion: 0.50
Nodes (3): Checklist, How I tested it, What and why

### Community 51 - ".prettierrc.json"
Cohesion: 0.50
Nodes (3): printWidth, singleQuote, trailingComma

### Community 52 - "repository"
Cohesion: 0.67
Nodes (3): repository, type, url

## Knowledge Gaps
- **31 isolated node(s):** `CSS step-end Keyframe Frame Sequencer`, `Page-turn Transition`, `'k n i g a' Wordmark with Fleurons`, `Twinkling Star Background`, `50th Anniversary One-Volume Edition` (+26 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 260 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `express` connect `Express Backend API` to `package.json`, `dependencies`?**
  _High betweenness centrality (0.064) - this node is a cross-community bridge._
- **Are the 9 inferred relationships involving `xk()` (e.g. with `F()` and `c()`) actually correct?**
  _`xk()` has 9 INFERRED edges - model-reasoned connections that need verification._
- **What connects `CSS step-end Keyframe Frame Sequencer`, `Page-turn Transition`, `'k n i g a' Wordmark with Fleurons` to the rest of the system?**
  _31 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `React Frontend App` be split into smaller, more focused modules?**
  _Cohesion score 0.06985715775205922 - nodes in this community are weakly interconnected._
- **Why does `react` connect `React Frontend App` to `package.json`, `AsciiBook Component`, `dependencies`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._
- **Should `Express Backend API` be split into smaller, more focused modules?**
  _Cohesion score 0.05396825396825397 - nodes in this community are weakly interconnected._
- **Why does `react-router-dom` connect `React Frontend App` to `package.json`, `dependencies`?**
  _High betweenness centrality (0.026) - this node is a cross-community bridge._