# Dev log

What landed on `main` each week (from the git history). Details are in the pull requests.

## 2026-11-16 · Week 10

- Sign-up, log-in, email confirmation, diary entries and the profile page (#1).

## 2026-11-23 · Week 12

- Book covers from Open Library (#2, #3), follow / unfollow and the activity feed (#4).
- Reviewed the sign-in page revamp (#7) and noted follow-ups.

## 2026-11-30 · Week 13

- Password reset with single-use, one-hour links; sign in with Google; Settings (password, email, username, delete
  account).
- Lists with likes and comments; critic verification requests.
- Phone layout (375px) with a hamburger menu; 404, error, loading and empty states (#25).
- Upgraded to Express 5, React 19, Vite 8 and Vitest 5 (#26–#30).

## 2026-12-07 · Week 14

- Signed-out front page, profile photo and cover editor, ERD and the end-to-end test checklist (#31).
- Admin page, critic badge, Patron covers, review sorting and paging.

## 2026-12-14 · Week 14–15

- Render deployment, real email (Resend / Brevo), daily encrypted backups and indexes (#34, #35).
- Supabase migrations and database scripts (#36).

## 2026-12-21 · Hand-off week

- Final report (PDF) and README for the hand-off (#38, #39).
- Free Dark theme and Christmas Mode; `npm run demo` for presentation data (#41).
- The API runs on Vercel next to the web app; request log, comment and resend limits, Open Library cache; search can
  always ask Open Library; Christmas Mode is free for everyone; `npm run backup` / `restore` work again; text contrast meets WCAG AA.
- Admin page: statistics, add / edit / delete books, roles, suspending members, removing reviews. Patron membership can be
  bought (Stripe Checkout, or a test checkout) and comes with reading stats.
