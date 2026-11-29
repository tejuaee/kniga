# Graph Report - kniga  (2026-11-27)

## Corpus Check
- 71 files · ~91,421 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 3 file(s) not represented in the graph (top: (none) 2, .css 1)

## Summary
- 829 nodes · 2307 edges · 42 communities (39 shown, 3 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 164 edges (avg confidence: 0.85)
- Token cost: 380,465 input · 0 output

## Community Hubs (Navigation)
- React Frontend App
- Express Backend API
- Python Book Animation Scripts
- Profile Mockup & Features
- Vendored ReactDOM A
- Vendored ReactDOM B
- Vendored ReactDOM C
- Vendored ReactDOM D
- Package Dependencies
- Vendored ReactDOM E
- Vendored React Core
- Mockup Support Runtime
- Postgres Schema
- SQLite Schema
- Vendored ReactDOM F
- Mockup Support Helpers A
- Mockup Support Helpers B
- ReactDOM Hydration Scheduler
- Vendored ReactDOM G
- Mockup Support Helpers C
- Mockup Support Helpers D
- Mockup Support Helpers E
- Vendored ReactDOM H
- Vendored ReactDOM I
- Vendored ReactDOM J
- AsciiBook Component
- Animated Book SVG
- Spinning Logo SVG
- Vendored ReactDOM K
- Sample Cover: LOTR
- Sample Cover: Homer
- Mockup Support Helpers F
- Mockup Support Helpers G
- Mockup Support Helpers H
- Auth & Security Model
- Sample Cover: East of Eden
- Sample Cover: Harry Potter
- Vendored ReactDOM L
- Vendored ReactDOM M
- Tags Feature
- Reviews Feature
- Unbuilt Roadmap

## God Nodes (most connected - your core abstractions)
1. `m()` - 47 edges
2. `xk()` - 41 edges
3. `api()` - 41 edges
4. `react` - 29 edges
5. `ri()` - 25 edges
6. `Cover()` - 23 edges
7. `react-router-dom` - 22 edges
8. `dh()` - 21 edges
9. `HttpError` - 21 edges
10. `usersRouter()` - 19 edges

## Surprising Connections (you probably didn't know these)
- `Favorite books Top 4 editor (drag, arrows, Change)` --semantically_similar_to--> `Top 4 favourite books`  [INFERRED] [semantically similar]
  design/profile-mockup/Main.dc.html → README.md
- `Kniga theme tokens (.kn dark / .kn-light)` --semantically_similar_to--> `Figma design tokens in src/styles.css`  [INFERRED] [semantically similar]
  design/profile-mockup/Main.dc.html → README.md
- `Component.books()` --semantically_similar_to--> `58-book seeded starting catalog`  [INFERRED] [semantically similar]
  design/profile-mockup/Main.dc.html → README.md
- `Sign-in page revamp (#7)` --conceptually_related_to--> `UC-01 Sign up / log in`  [INFERRED]
  docs/DEVLOG.md → README.md
- `Ratings half-star histogram` --conceptually_related_to--> `UC-06 Half-star rating`  [INFERRED]
  design/profile-mockup/Main.dc.html → README.md

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **KNIGA implemented use cases (UC-01..UC-10)** — readme_uc01_signup_login, readme_uc02_search_books, readme_uc05_mark_as_read, readme_uc06_half_star_rating, readme_uc07_review, readme_uc08_like, readme_uc09_tags, readme_uc10_want_to_read [EXTRACTED 1.00]
- **Profile mockup sections rendered by renderVals** — design_profile_mockup_main_dc_top4_editor, design_profile_mockup_main_dc_book_picker, design_profile_mockup_main_dc_ratings_histogram, design_profile_mockup_main_dc_top_reviews, design_profile_mockup_main_dc_tags_aside, design_profile_mockup_main_dc_theme_toggle [EXTRACTED 1.00]
- **Mockup localStorage persistence flow (kniga-top4, kniga-theme)** — design_profile_mockup_main_dc_persist, design_profile_mockup_main_dc_componentdidmount, design_profile_mockup_main_dc_rendervals [EXTRACTED 1.00]

## Communities (42 total, 3 thin omitted)

### Community 0 - "React Frontend App"
Cohesion: 0.08
Nodes (86): react, react-router-dom, api(), ApiError, localToday(), App(), AppShell(), AuthContext (+78 more)

### Community 1 - "Express Backend API"
Cohesion: 0.06
Nodes (73): express, createApp(), requireJson(), authRouter(), createSession(), currentUser(), DEV_GUEST, DUMMY_HASH (+65 more)

### Community 2 - "Python Book Animation Scripts"
Cohesion: 0.08
Nodes (30): build_frames(), dot(), frame_line(), gold_on_cover(), gold_on_spine(), hit_box(), letter_band(), main() (+22 more)

### Community 3 - "Profile Mockup & Features"
Cohesion: 0.05
Nodes (40): Main.dc.html profile mockup, Choose-a-book picker dialog, Component.books(), Component (DCLogic), Component.componentDidMount(), Component.persist(), Ratings half-star histogram, Component.renderVals() (+32 more)

### Community 4 - "Vendored ReactDOM A"
Cohesion: 0.09
Nodes (41): ah(), ai(), Bf(), bi(), eb(), ef(), Eg(), Eh() (+33 more)

### Community 5 - "Vendored ReactDOM B"
Cohesion: 0.18
Nodes (39): ac(), ci(), dh(), b(), c(), d(), e(), f() (+31 more)

### Community 6 - "Vendored ReactDOM C"
Cohesion: 0.09
Nodes (38): F(), B(), Bg(), bj(), Bk(), cf(), Cg(), $d() (+30 more)

### Community 7 - "Vendored ReactDOM D"
Cohesion: 0.09
Nodes (32): Ag(), Bd(), Cc(), cd(), de(), df(), Dg(), gj() (+24 more)

### Community 8 - "Package Dependencies"
Cohesion: 0.07
Nodes (30): dependencies, express@4.21.1, pg@^8.23.1, react@18.3.1, react-dom@18.3.1, react-router-dom@6.26.2, description, devDependencies (+22 more)

### Community 9 - "Vendored ReactDOM E"
Cohesion: 0.08
Nodes (13): $a(), Ab(), ff(), Fh(), mb(), sc(), Td(), vf() (+5 more)

### Community 10 - "Vendored React Core"
Cohesion: 0.11
Nodes (22): q(), Z(), B(), C(), D(), Fa(), Qh(), E() (+14 more)

### Community 11 - "Mockup Support Runtime"
Cohesion: 0.10
Nodes (16): ae(), cn(), Ct(), _e(), fn(), Ie(), je(), le() (+8 more)

### Community 12 - "Postgres Schema"
Cohesion: 0.16
Nodes (25): books, books_title, comments, comments_target, dislikes, dislikes_target, email_verifications, entry_tags (+17 more)

### Community 13 - "SQLite Schema"
Cohesion: 0.17
Nodes (23): books, books_title, comments, comments_target, dislikes, dislikes_target, email_verifications, entry_tags (+15 more)

### Community 14 - "Vendored ReactDOM F"
Cohesion: 0.13
Nodes (21): aa(), af(), gf(), gi(), hi(), Id(), Ih(), ii() (+13 more)

### Community 15 - "Mockup Support Helpers A"
Cohesion: 0.21
Nodes (14): be(), a(), c(), gt(), L(), ue(), we(), Y() (+6 more)

### Community 16 - "Mockup Support Helpers B"
Cohesion: 0.24
Nodes (14): Ee(), H(), j(), mt(), O(), Oe(), re(), se() (+6 more)

### Community 17 - "ReactDOM Hydration Scheduler"
Cohesion: 0.23
Nodes (11): Hg(), mc(), nc(), ob(), re(), sh(), Ud(), Xc() (+3 more)

### Community 18 - "Vendored ReactDOM G"
Cohesion: 0.25
Nodes (11): Ce(), ed(), fc(), Ij(), Lb(), Rc(), tc(), tg() (+3 more)

### Community 19 - "Mockup Support Helpers C"
Cohesion: 0.36
Nodes (8): un(), b(), d(), g(), m(), S(), v(), w()

### Community 20 - "Mockup Support Helpers D"
Cohesion: 0.25
Nodes (9): an(), e(), n(), at(), dt(), fe(), he(), me() (+1 more)

### Community 21 - "Mockup Support Helpers E"
Cohesion: 0.25
Nodes (8): B(), It(), Lt(), Ot(), Pt(), tt(), Ut(), zt()

### Community 22 - "Vendored ReactDOM H"
Cohesion: 0.22
Nodes (9): fd(), hj(), Ib(), ig(), jg(), Pc(), pj(), Qj() (+1 more)

### Community 23 - "Vendored ReactDOM I"
Cohesion: 0.32
Nodes (8): bc(), be(), ec(), Fg(), fj(), lc(), ub(), vj()

### Community 24 - "Vendored ReactDOM J"
Cohesion: 0.29
Nodes (8): bh(), ch(), Ck(), Ie(), me(), Qc(), sj(), tj()

### Community 25 - "AsciiBook Component"
Cohesion: 0.39
Nodes (7): AsciiBook(), BOXES, coverDetail(), GLYPHS, mul(), rotation(), titlePixel()

### Community 26 - "Animated Book SVG"
Cohesion: 0.40
Nodes (6): KNIGA Animated ASCII Book (kniga-book.svg), 52-frame ASCII Book Animation (f0-f51), CSS step-end Keyframe Frame Sequencer, Five-star Rating Motif, Page-turn Transition, Tagline: read. rate. remember.

### Community 27 - "Spinning Logo SVG"
Cohesion: 0.47
Nodes (6): Kniga Spinning Book Logo (ASCII-art SVG), ASCII-Art Leather Book with Gold KNIGA Title, Reduced-Motion Accessibility Fallback, 48-Frame Flipbook Spin Animation, Twinkling Star Background, 'k n i g a' Wordmark with Fleurons

### Community 28 - "Vendored ReactDOM K"
Cohesion: 0.40
Nodes (5): Hk(), oj(), Rk(), uj(), Yg()

### Community 29 - "Sample Cover: LOTR"
Cohesion: 0.67
Nodes (4): 50th Anniversary One-Volume Edition, J.R.R. Tolkien, The Lord of the Rings Book Cover (Mockup Asset), The Lord of the Rings

### Community 30 - "Sample Cover: Homer"
Cohesion: 0.50
Nodes (4): Bernard Knox (introductions and notes), Book Cover: Homer - The Iliad / The Odyssey (Fagles translation), Homer (author), Robert Fagles (translator)

### Community 31 - "Mockup Support Helpers F"
Cohesion: 0.50
Nodes (4): Bt(), Ft(), P(), Wt()

### Community 32 - "Mockup Support Helpers G"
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

### Community 37 - "Vendored ReactDOM L"
Cohesion: 0.67
Nodes (3): dd(), ka(), b()

### Community 38 - "Vendored ReactDOM M"
Cohesion: 1.00
Nodes (3): gh(), mj(), Xg()

## Knowledge Gaps
- **31 isolated node(s):** `UC-02 Search books`, `UC-05 Mark as read`, `UC-07 Write a review (spoiler flag)`, `UC-08 Like (heart)`, `UC-09 Tags` (+26 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 128 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `express` connect `Express Backend API` to `Package Dependencies`?**
  _High betweenness centrality (0.045) - this node is a cross-community bridge._
- **Are the 9 inferred relationships involving `xk()` (e.g. with `F()` and `c()`) actually correct?**
  _`xk()` has 9 INFERRED edges - model-reasoned connections that need verification._
- **What connects `UC-02 Search books`, `UC-05 Mark as read`, `UC-07 Write a review (spoiler flag)` to the rest of the system?**
  _31 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `React Frontend App` be split into smaller, more focused modules?**
  _Cohesion score 0.07756897241103558 - nodes in this community are weakly interconnected._
- **Why does `react` connect `React Frontend App` to `Package Dependencies`, `AsciiBook Component`?**
  _High betweenness centrality (0.033) - this node is a cross-community bridge._
- **Are the 12 inferred relationships involving `ri()` (e.g. with `c()` and `d()`) actually correct?**
  _`ri()` has 12 INFERRED edges - model-reasoned connections that need verification._
- **Should `Express Backend API` be split into smaller, more focused modules?**
  _Cohesion score 0.057821782178217825 - nodes in this community are weakly interconnected._