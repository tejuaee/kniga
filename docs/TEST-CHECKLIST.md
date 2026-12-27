# Kniga — test checklist (use cases, end to end)

Run this on the **online version**, from a fresh account, top to bottom. Use two browsers (or one normal and one
private window) for the steps that need two readers, A and B.

- Mark each row: ✅ works, ❌ broken, ⏭ skipped (say why).
- Every ❌ gets a GitHub Issue (bug report template) with steps, what happened, a screenshot, and an assignee from the
  table below. Put the issue number in the last column.
- Do a second pass at 375px wide (phone, or DevTools device mode) for the rows marked 📱.

| Area                                                       | Assign issues to |
| ---------------------------------------------------------- | ---------------- |
| Sign-in, server, email, uploads, deployment, security      | Ш.Тэмүжин        |
| Lists, critics, admin, Patron, book page, demo data        | С.Сүхбат         |
| Screens, phone layout, empty/error states, tests, diagrams | Т.Цэгц           |

**Run:** date \_\_\_\_\_\_ · tester \_\_\_\_\_\_ · URL \_\_\_\_\_\_ · browser / phone \_\_\_\_\_\_

UC numbers are the ones in the UML use case document; rows without one are features added after it.

## 1. Visitors and accounts (UC-01)

| ID   | Steps                                                              | Expected                                                                                    | Result | Issue |
| ---- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------- | ------ | ----- |
| 1.1  | Signed out, open `/` 📱                                            | Front page: what Kniga is, popular books, newest reviews (no spoilers), "Sign up" → sign up |        |       |
| 1.2  | Click a popular book on the front page                             | Sign-up page; after signing up you land on that book                                        |        |       |
| 1.3  | Sign up with a bad email, a taken username, a short password       | Each field says what's wrong; nothing is created                                            |        |       |
| 1.4  | Sign up properly 📱                                                | Signed in on the home page; a confirmation email arrives in Gmail (inbox, not spam)         |        |       |
| 1.5  | Click the link in the email                                        | "Email confirmed"; the banner asking to confirm is gone                                     |        |       |
| 1.6  | Log out, log in with the **username**, then with the **email**     | Both work; "Remember me" keeps you signed in after closing the browser                      |        |       |
| 1.7  | Log in with a wrong password many times                            | Error each time, then "too many attempts, try later"                                        |        |       |
| 1.8  | Forgot password → enter email → open the link → set a new password | New password works; the old one doesn't; other signed-in browsers are logged out            |        |       |
| 1.9  | Open the same reset link again; open one older than an hour        | "This link has expired or was already used"                                                 |        |       |
| 1.10 | Continue with Google (new account)                                 | Account created and signed in; Settings offers "set a password"                             |        |       |
| 1.11 | Continue with Google using the email of an existing account        | Signs into that same account (no duplicate)                                                 |        |       |
| 1.12 | Open `/diary` while signed out                                     | Sent to log in; after logging in, back on `/diary`                                          |        |       |

## 2. Books and search (UC-02, UC-03)

| ID  | Steps                                                    | Expected                                                                  | Result | Issue |
| --- | -------------------------------------------------------- | ------------------------------------------------------------------------- | ------ | ----- |
| 2.1 | Search a title, an author, an ISBN 📱                    | Matching books with covers; tabs for books and members                    |        |       |
| 2.2 | Search a book that isn't in the catalog yet              | Found through Open Library and added; its page opens                      |        |       |
| 2.3 | Search with 1 letter, with nonsense                      | No error; "type at least 2 letters" / "no results" with a hint            |        |       |
| 2.4 | Open a book page 📱                                      | Cover, author, year, description, average rating, ratings chart, reviews  |        |       |
| 2.5 | Book page reviews: sort by new / popular; scroll past 20 | Order changes; more reviews load; no slowdown with 100+ reviews           |        |       |
| 2.6 | A book reviewed by an approved critic                    | Critic badge next to the name; critics' and members' averages shown apart |        |       |

## 3. Diary, ratings, reviews, tags (UC-05 – UC-10)

| ID  | Steps                                                              | Expected                                                                    | Result | Issue |
| --- | ------------------------------------------------------------------ | --------------------------------------------------------------------------- | ------ | ----- |
| 3.1 | Log a book with a date, ½-star rating, review, tags, ♥ 📱          | Shows on Home "Recent logs", in the Diary, on the profile and the book page |        |       |
| 3.2 | Log a date in the future; a rating like 4.3 (via the API)          | Refused with a clear message                                                |        |       |
| 3.3 | Log the same book again as a re-read                               | Second entry with the re-read icon; book counted once in "Books"            |        |       |
| 3.4 | Edit an entry (rating, review, tags); delete an entry              | Changes show everywhere; after delete the book stays "Read"                 |        |       |
| 3.5 | Mark "Read" without an entry; "Want to read"; ♥ from the book page | Status saved; Want to read count on the profile changes                     |        |       |
| 3.6 | Review with "contains spoilers"                                    | Hidden behind a click for others; never on the signed-out front page        |        |       |
| 3.7 | Tags: type an existing tag                                         | Suggested; saved lowercase, no duplicates                                   |        |       |
| 3.8 | Diary with nothing logged; Home with nothing logged                | Explains what goes there and offers "Log a book"                            |        |       |

## 4. Profile, photo, Patron cover

| ID  | Steps                                                                                        | Expected                                                                   | Result | Issue |
| --- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------ | ----- |
| 4.1 | Edit bio (try 301 characters); set Top 4 📱                                                  | Saved; bio stops at 300                                                    |        |       |
| 4.2 | Click your avatar → choose a photo → drag, zoom (slider, wheel, + / −, arrow keys) → Save 📱 | Round preview matches the crop; new photo on the profile and in the nav    |        |       |
| 4.3 | Choose a PDF; choose a 6 MB photo                                                            | Refused before upload: "JPG, PNG or WebP" / "limit is 5 MB"                |        |       |
| 4.4 | Same files sent straight to the API (bypassing the page)                                     | Server refuses them too                                                    |        |       |
| 4.5 | Remove current photo                                                                         | Back to the letter avatar                                                  |        |       |
| 4.6 | Not a Patron: click "Add cover"                                                              | Explains covers are for Patrons; nothing uploads                           |        |       |
| 4.7 | As a Patron: add a cover, crop it, save; view the profile on a phone 📱                      | Wide cover across the top; the avatar overlaps it; the name stays readable |        |       |
| 4.8 | Visit someone else's profile                                                                 | No edit buttons; Follow button instead                                     |        |       |

## 5. Social: follow, feed, likes, comments, notifications (week 12)

| ID  | Steps                                               | Expected                                                            | Result | Issue |
| --- | --------------------------------------------------- | ------------------------------------------------------------------- | ------ | ----- |
| 5.1 | A follows B; B logs a book                          | B's entry in A's activity feed; follower / following counts change  |        |       |
| 5.2 | A likes, then dislikes B's review; comments on it   | Like and dislike never both on; comment shows; B gets notifications |        |       |
| 5.3 | B opens notifications; marks all read               | Bell count goes to 0                                                |        |       |
| 5.4 | A tries to edit or delete B's comment (via the API) | 403                                                                 |        |       |
| 5.5 | Feed with 100+ entries; scroll                      | Loads page by page; no slowdown                                     |        |       |

## 6. Lists (week 13)

| ID  | Steps                                                          | Expected                                                        | Result | Issue |
| --- | -------------------------------------------------------------- | --------------------------------------------------------------- | ------ | ----- |
| 6.1 | Create a list; add books from the book page ("Add to list") 📱 | List page shows them in order; profile Lists tab shows the list |        |       |
| 6.2 | Reorder, remove a book, rename, delete the list                | All saved                                                       |        |       |
| 6.3 | Make it private; open its link as B                            | B can't see it                                                  |        |       |
| 6.4 | B likes and comments on A's public list                        | A gets notifications                                            |        |       |
| 6.5 | B tries to change A's list (via the API)                       | 403                                                             |        |       |

## 7. Settings (week 13)

| ID  | Steps                                                            | Expected                                                                                  | Result | Issue |
| --- | ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------ | ----- |
| 7.1 | Change password (wrong current password first)                   | Asks for the current one; other browsers get logged out                                   |        |       |
| 7.2 | Change email                                                     | Confirmation sent to the new address; old address can't log in                            |        |       |
| 7.3 | Change username to a taken one, then a free one                  | Taken: refused. Free: profile URL changes                                                 |        |       |
| 7.4 | Delete the account (type the username)                           | Logged out; profile, entries, lists, comments gone; others' counts update                 |        |       |
| 7.5 | Settings → Appearance → Dark; reload; log in on a second browser | Dark everywhere, after reload and on the other browser; Light again after logging out     |        |       |
| 7.6 | Settings → Appearance → Christmas; open a book page; reload      | Snow and fir branch, ornaments on the book page; still on after reload; no price anywhere |        |       |

## 8. Critics and admin (weeks 13–14)

| ID  | Steps                                                     | Expected                                                                    | Result | Issue |
| --- | --------------------------------------------------------- | --------------------------------------------------------------------------- | ------ | ----- |
| 8.1 | Send a critic request with links and a note               | Status "Pending"; can't send a second one                                   |        |       |
| 8.2 | Bad links (`javascript:`, not a URL, 6 links)             | Refused field by field                                                      |        |       |
| 8.3 | Open the admin page as a normal reader                    | Not allowed (403 / not found)                                               |        |       |
| 8.4 | Admin approves A, rejects B                               | A becomes a critic (badge) and gets a notification; B sees "Rejected"       |        |       |
| 8.5 | Admin deletes an offensive comment                        | Gone for everyone                                                           |        |       |
| 8.6 | Admin → Books: add a book, then search for it as a reader | Found, with its own page; adding it again is refused                        |        |       |
| 8.7 | Admin → Books: delete a book somebody has logged          | Refused; nobody's diary changes                                             |        |       |
| 8.8 | Admin suspends a member, then lifts it                    | Logged out and can't log in; can again afterwards                           |        |       |
| 8.9 | Buy a Patron membership in the test checkout              | Badge and reading stats appear; Admin → Overview lists it as a test payment |        |       |

## 9. Whole site

| ID  | Steps                                                           | Expected                                                 | Result | Issue |
| --- | --------------------------------------------------------------- | -------------------------------------------------------- | ------ | ----- |
| 9.1 | Open `/nonsense` signed in and signed out                       | 404 page with a way back                                 |        |       |
| 9.2 | Every page at 375px 📱                                          | No sideways scrolling; hamburger menu works              |        |       |
| 9.3 | Slow network (DevTools "Slow 3G")                               | Loading states, no blank pages                           |        |       |
| 9.4 | Restart the server (redeploy), then reload                      | Still signed in; all data still there                    |        |       |
| 9.5 | Address bar                                                     | `https://`, no browser warning; session cookie is Secure |        |       |
| 9.6 | Keyboard only: Tab through log in, log a book, the photo editor | Everything reachable, focus visible, Esc closes dialogs  |        |       |
