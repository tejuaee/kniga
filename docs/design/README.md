# Design

## Week 13 screens (Figma)

**File:** [Kniga — Week 13 screens](https://www.figma.com/design/mRujKfdCZe6LyOdUlacQYa)

Built from the app's own tokens (`src/styles/styles.css`) so the designs and the code match.

### Foundations and components (frame "Components")

- **Variables** — collection `Kniga Tokens`: `color/*` (bg, panel, field, line, text, muted, head, accent-ink,
  primary, danger, …) and `radius/*` (sm 8, md 12, lg 20, xl 28, pill).
- **Text styles** — `Kniga/Display`, `Title`, `Book title` (Newsreader), `Eyebrow`, `Section title`
  (JetBrains Mono), `Body`, `Lead`, `Label`, `Small` (Hanken Grotesk).
- **Components** — `Button` (Primary / Secondary / Ghost / Danger × md / sm), `Field`, `Status pill`
  (Pending / Approved / Rejected / Private), `Book cover` (3 tones × lg / sm), `Nav / Desktop`,
  `Nav / Phone` (closed / open menu).

### Screens

| Screen                               | Matches                             | Status      |
| ------------------------------------ | ----------------------------------- | ----------- |
| Desktop / List page                  | `src/pages/Lists.jsx` (`/list/:id`) | Done        |
| Desktop / Settings                   | `src/pages/Settings.jsx`            | Done        |
| Desktop / Critic request — form      | `src/pages/CriticRequest.jsx`       | Needs check |
| Desktop / Critic request — pending   | `src/pages/CriticRequest.jsx`       | Needs check |
| Desktop / Admin — critic requests    | `src/pages/Admin.jsx` (`/admin`)    | Needs check |
| Phone (375px) — Home, Search, Book, Profile, Diary, List, Settings | phone CSS in `src/styles/styles.css` | To do |

"Needs check" screens were generated but not yet reviewed visually. The phone screens weren't started: the Figma
Starter plan's MCP tool-call limit was reached. The live app already works at 375px, so it can be used as the
reference for them.

## Week 14 (built in code, Figma frames still to draw)

| Screen                                  | Matches                                                  | Status      |
| --------------------------------------- | -------------------------------------------------------- | ----------- |
| Desktop + Phone / Front page (signed out) | `src/pages/Landing.jsx` (`/` when signed out)            | Code done   |
| Dialog / Profile photo (crop, preview)  | `src/components/ImageEditor.jsx` (`kind="avatar"`)       | Code done   |
| Dialog / Profile cover (crop, preview)  | `src/components/ImageEditor.jsx` (`kind="cover"`)        | Code done   |
| Dialog / Covers are for Patrons         | `PatronNotice` in `src/pages/Profile.jsx`                | Code done   |
| Desktop + Phone / Profile with cover    | `ProfileHeader` in `src/pages/Profile.jsx`, `.profile-cover` | Code done   |
| Settings / Appearance (Light, Dark, Christmas) | `src/components/Appearance.jsx`, `src/styles/dark.css`, `src/styles/christmas.css` | Code done   |

All use the existing tokens and components (Button, Badge, Book cover), so the Figma frames can be drawn from the
running app.

## Profile mockup

`profile-mockup/` is the original profile-page design export, kept for reference only.
