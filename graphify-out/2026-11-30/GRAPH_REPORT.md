# Graph Report - kniga  (2026-11-30)

## Corpus Check
- 68 files · ~95,592 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 2, .css 1)

## Summary
- 863 nodes · 2449 edges · 38 communities (34 shown, 4 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 166 edges (avg confidence: 0.85)
- Token cost: 380,465 input · 0 output

## Graph Freshness
- Built from commit: `7a4a7f5c`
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
- Package Dependencies
- Vendored ReactDOM E
- Vendored React Core
- Mockup Support Runtime
- Postgres Schema
- SQLite Schema
- be
- Mockup Support Helpers A
- Mockup Support Helpers B
- Ce
- Mockup Support Helpers C
- Mockup Support Helpers D
- Mockup Support Helpers E
- xe
- Vendored ReactDOM J
- AsciiBook Component
- Animated Book SVG
- Spinning Logo SVG
- Sample Cover: LOTR
- Sample Cover: Homer
- Mockup Support Helpers F
- fi
- Mockup Support Helpers H
- Auth & Security Model
- Sample Cover: East of Eden
- Sample Cover: Harry Potter
- Tags Feature
- Reviews Feature
- Unbuilt Roadmap
- CLAUDE.md

## God Nodes (most connected - your core abstractions)
1. `m()` - 47 edges
2. `api()` - 45 edges
3. `xk()` - 41 edges
4. `react` - 30 edges
5. `HttpError` - 29 edges
6. `Cover()` - 26 edges
7. `ri()` - 25 edges
8. `react-router-dom` - 23 edges
9. `dh()` - 21 edges
10. `listsRouter()` - 20 edges

## Surprising Connections (you probably didn't know these)
- `Component.books()` --semantically_similar_to--> `58-book seeded starting catalog`  [INFERRED] [semantically similar]
  design/profile-mockup/Main.dc.html → README.md
- `Kniga theme tokens (.kn dark / .kn-light)` --semantically_similar_to--> `Figma design tokens in src/styles.css`  [INFERRED] [semantically similar]
  design/profile-mockup/Main.dc.html → README.md
- `Favorite books Top 4 editor (drag, arrows, Change)` --semantically_similar_to--> `Top 4 favourite books`  [INFERRED] [semantically similar]
  design/profile-mockup/Main.dc.html → README.md
- `Main.dc.html profile mockup` --conceptually_related_to--> `Profile page /u/:username`  [INFERRED]
  design/profile-mockup/Main.dc.html → README.md
- `Ratings half-star histogram` --conceptually_related_to--> `UC-06 Half-star rating`  [INFERRED]
  design/profile-mockup/Main.dc.html → README.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Mockup localStorage persistence flow (kniga-top4, kniga-theme)** — design_profile_mockup_main_dc_persist, design_profile_mockup_main_dc_componentdidmount, design_profile_mockup_main_dc_rendervals [EXTRACTED 1.00]
- **Profile mockup sections rendered by renderVals** — design_profile_mockup_main_dc_top4_editor, design_profile_mockup_main_dc_book_picker, design_profile_mockup_main_dc_ratings_histogram, design_profile_mockup_main_dc_top_reviews, design_profile_mockup_main_dc_tags_aside, design_profile_mockup_main_dc_theme_toggle [EXTRACTED 1.00]
- **KNIGA implemented use cases (UC-01..UC-10)** — readme_uc01_signup_login, readme_uc02_search_books, readme_uc05_mark_as_read, readme_uc06_half_star_rating, readme_uc07_review, readme_uc08_like, readme_uc09_tags, readme_uc10_want_to_read [EXTRACTED 1.00]

## Communities (38 total, 4 thin omitted)

### Community 0 - "React Frontend App"
Cohesion: 0.08
Nodes (93): react, react-router-dom, api(), ApiError, localToday(), App(), AppShell(), AuthContext (+85 more)

### Community 1 - "Express Backend API"
Cohesion: 0.05
Nodes (88): express, createApp(), requireJson(), authRouter(), createSession(), currentUser(), DEV_GUEST, DUMMY_HASH (+80 more)

### Community 2 - "Python Book Animation Scripts"
Cohesion: 0.08
Nodes (30): build_frames(), dot(), frame_line(), gold_on_cover(), gold_on_spine(), hit_box(), letter_band(), main() (+22 more)

### Community 3 - "Profile Mockup & Features"
Cohesion: 0.05
Nodes (40): Main.dc.html profile mockup, Choose-a-book picker dialog, Component.books(), Component (DCLogic), Component.componentDidMount(), Component.persist(), Ratings half-star histogram, Component.renderVals() (+32 more)

### Community 4 - "Vendored ReactDOM A"
Cohesion: 0.12
Nodes (36): aa(), ai(), bi(), ci(), ef(), Eh(), fb(), $g() (+28 more)

### Community 5 - "Vendored ReactDOM B"
Cohesion: 0.12
Nodes (51): ac(), Bf(), de(), df(), dh(), b(), c(), d() (+43 more)

### Community 6 - "xk"
Cohesion: 0.14
Nodes (26): F(), af(), B(), Bk(), cf(), Dc(), hf(), Ih() (+18 more)

### Community 7 - "m"
Cohesion: 0.11
Nodes (28): Cc(), cd(), Eg(), Gk(), $h(), hc(), hh(), jd() (+20 more)

### Community 8 - "Package Dependencies"
Cohesion: 0.07
Nodes (30): dependencies, express@4.21.1, pg@^8.23.1, react@18.3.1, react-dom@18.3.1, react-router-dom@6.26.2, description, devDependencies (+22 more)

### Community 9 - "Vendored ReactDOM E"
Cohesion: 0.06
Nodes (32): $a(), Ab(), Bd(), dd(), di(), Fa(), fd(), Gc() (+24 more)

### Community 10 - "Vendored React Core"
Cohesion: 0.12
Nodes (18): Z(), B(), C(), D(), E(), fa(), K(), M() (+10 more)

### Community 11 - "Mockup Support Runtime"
Cohesion: 0.11
Nodes (15): cn(), Ct(), _e(), fn(), hn(), Ie(), je(), _n() (+7 more)

### Community 12 - "Postgres Schema"
Cohesion: 0.14
Nodes (29): books, books_title, comments, comments_target, dislikes, dislikes_target, email_verifications, entry_tags (+21 more)

### Community 13 - "SQLite Schema"
Cohesion: 0.15
Nodes (27): books, books_title, comments, comments_target, dislikes, dislikes_target, email_verifications, entry_tags (+19 more)

### Community 14 - "be"
Cohesion: 0.38
Nodes (11): be(), Ee(), gt(), j(), L(), mt(), O(), se() (+3 more)

### Community 15 - "Mockup Support Helpers A"
Cohesion: 0.31
Nodes (8): a(), c(), Y(), ze(), a(), c(), l(), s()

### Community 16 - "Mockup Support Helpers B"
Cohesion: 0.18
Nodes (13): ae(), H(), le(), ne(), Oe(), Qt(), re(), st() (+5 more)

### Community 17 - "Ce"
Cohesion: 0.08
Nodes (37): Ag(), bc(), be(), Bg(), Ce(), Cg(), ec(), ed() (+29 more)

### Community 19 - "Mockup Support Helpers C"
Cohesion: 0.36
Nodes (8): un(), b(), d(), g(), m(), S(), v(), w()

### Community 20 - "Mockup Support Helpers D"
Cohesion: 0.24
Nodes (10): an(), e(), n(), at(), dt(), fe(), he(), me() (+2 more)

### Community 21 - "Mockup Support Helpers E"
Cohesion: 0.25
Nodes (8): B(), It(), Lt(), Ot(), Pt(), tt(), Ut(), zt()

### Community 23 - "xe"
Cohesion: 0.40
Nodes (5): Dg(), pd(), vd(), xe(), zh()

### Community 24 - "Vendored ReactDOM J"
Cohesion: 0.14
Nodes (15): ah(), bh(), ch(), Ck(), Hk(), Ie(), me(), oj() (+7 more)

### Community 25 - "AsciiBook Component"
Cohesion: 0.39
Nodes (7): AsciiBook(), BOXES, coverDetail(), GLYPHS, mul(), rotation(), titlePixel()

### Community 26 - "Animated Book SVG"
Cohesion: 0.40
Nodes (6): KNIGA Animated ASCII Book (kniga-book.svg), 52-frame ASCII Book Animation (f0-f51), CSS step-end Keyframe Frame Sequencer, Five-star Rating Motif, Page-turn Transition, Tagline: read. rate. remember.

### Community 27 - "Spinning Logo SVG"
Cohesion: 0.47
Nodes (6): Kniga Spinning Book Logo (ASCII-art SVG), ASCII-Art Leather Book with Gold KNIGA Title, Reduced-Motion Accessibility Fallback, 48-Frame Flipbook Spin Animation, Twinkling Star Background, 'k n i g a' Wordmark with Fleurons

### Community 29 - "Sample Cover: LOTR"
Cohesion: 0.67
Nodes (4): 50th Anniversary One-Volume Edition, J.R.R. Tolkien, The Lord of the Rings Book Cover (Mockup Asset), The Lord of the Rings

### Community 30 - "Sample Cover: Homer"
Cohesion: 0.50
Nodes (4): Bernard Knox (introductions and notes), Book Cover: Homer - The Iliad / The Odyssey (Fagles translation), Homer (author), Robert Fagles (translator)

### Community 31 - "Mockup Support Helpers F"
Cohesion: 0.50
Nodes (4): Bt(), Ft(), P(), Wt()

### Community 32 - "fi"
Cohesion: 0.17
Nodes (16): bj(), $d(), Db(), dj(), ej(), fi(), Ha(), kg() (+8 more)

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

## Knowledge Gaps
- **31 isolated node(s):** `CSS step-end Keyframe Frame Sequencer`, `Page-turn Transition`, `'k n i g a' Wordmark with Fleurons`, `Twinkling Star Background`, `50th Anniversary One-Volume Edition` (+26 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 133 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `express` connect `Express Backend API` to `Package Dependencies`?**
  _High betweenness centrality (0.051) - this node is a cross-community bridge._
- **Are the 9 inferred relationships involving `xk()` (e.g. with `F()` and `c()`) actually correct?**
  _`xk()` has 9 INFERRED edges - model-reasoned connections that need verification._
- **What connects `CSS step-end Keyframe Frame Sequencer`, `Page-turn Transition`, `'k n i g a' Wordmark with Fleurons` to the rest of the system?**
  _31 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `React Frontend App` be split into smaller, more focused modules?**
  _Cohesion score 0.07586611861421022 - nodes in this community are weakly interconnected._
- **Why does `react` connect `React Frontend App` to `Package Dependencies`, `AsciiBook Component`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._
- **Should `Express Backend API` be split into smaller, more focused modules?**
  _Cohesion score 0.05172413793103448 - nodes in this community are weakly interconnected._
- **Why does `F()` connect `xk` to `Vendored ReactDOM A`, `Vendored ReactDOM B`, `Vendored React Core`, `Mockup Support Runtime`, `Mockup Support Helpers C`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._