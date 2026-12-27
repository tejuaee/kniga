# Kniga — putting it online

The whole site is one Node server (API + built web app) and one Postgres database. `render.yaml` describes both
for [Render](https://render.com); any host that runs `npm ci && npm run build` and `npm start` with the same
environment variables works too.

There are two ways to host it. **Vercel** (section 1a) is where https://kniga-cyan.vercel.app already lives and redeploys
on every merge to `main`. **Render** (section 1b) runs it as one ordinary server. Use one of them.

## 1a. Vercel (with the Supabase database)

`vercel.json` builds the web app and sends every `/api/*` request to one function, `api/index.js`, which runs the same
Express app as `npm start`. The function needs a database, so set this once:

1. Supabase → the project → **Connect** → **Transaction pooler** → copy the connection string (port **6543**) and put
   your database password in it. The transaction pooler is the one made for functions.
2. Vercel → the kniga project → **Settings → Environment Variables**, for **Production**:

   | Variable                                    | Value                                                    |
   | ------------------------------------------- | -------------------------------------------------------- |
   | `DATABASE_URL`                              | the connection string from step 1 (**required**)         |
   | `MAIL_FROM` + `RESEND_API_KEY`              | real email, see section 2; without it nobody gets a link |
   | `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` | only for "Continue with Google"                          |

   `APP_URL`, `DB_CLIENT` and `TRUST_PROXY` are filled in by themselves (`applyVercelDefaults` in `server/config.js`).

3. **Deployments → ⋯ → Redeploy**, because variables only apply to new deployments.
4. Check: `https://<your-site>/api/health` answers `{"ok":true,"database":"postgres"}`. A 503 means the function runs
   but can't reach the database; the reason is in Vercel → **Logs**.
5. Google sign-in and the admin role: steps 5 and 6 of section 1b, with the Supabase connection string.

Good to know: each running function instance counts rate limits on its own, so under load the real limits are a little
higher than on one server. Vercel refuses request bodies over 4.5 MB; the picture editor sends a smaller, cropped
picture, so this only affects files sent straight to the API.

## 1b. Server and database (Render)

1. Render → **New → Blueprint** → connect the GitHub repository → it finds `render.yaml`.
2. It asks for the variables marked `sync: false`:
   - `APP_URL`: the site's address, e.g. `https://kniga.onrender.com` (Render shows it after the first deploy; you
     can fill it in then and redeploy).
   - `MAIL_FROM`, `RESEND_API_KEY` (or `BREVO_API_KEY` instead): see step 2. Leave them empty at first if needed.
   - `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`: the same values as in your `.env`.
3. **Apply**. Render creates `kniga-db` (Postgres), builds and starts `kniga`. The server creates every table on
   its first start (`server/db/schema.postgres.sql`).
4. Check: `https://<your-site>/api/health` answers `{"ok":true,"database":"postgres"}`. The Render log of a
   correctly configured server shows no lines starting with ⚠️.
5. Google sign-in: Google Cloud console → Credentials → your OAuth client → add
   `https://<your-site>/api/auth/google/callback` to **Authorized redirect URIs**.
6. Make yourself admin: on your own computer, with the database's **External Database URL** (Render → kniga-db →
   Connections):

   ```bash
   DB_CLIENT=postgres DATABASE_URL='<external url>' npm run make-admin -- <username>
   ```

What the server does for you in production (`npm start`): session cookies are `Secure`, HTTPS is remembered with
HSTS, the demo guest login is off, and `TRUST_PROXY=1` makes rate limits count real visitors instead of Render's
proxy.

**Done when:** the site opens at its online address, and data is still there after Render → kniga → **Manual
Deploy → Restart service**.

> Free plan: the web service sleeps after a while without visitors, so the first page after a pause takes up to a
> minute. Free Postgres databases expire after a fixed time; check the date on the kniga-db page before the demo.

## 2. Real email (Resend or Brevo)

Gmail only trusts mail from a domain that proves it sent it. That needs a domain you control (a cheap one is fine).
Sending "from" a `@gmail.com` address through a provider lands in spam or is rejected.

**Resend** (simplest):

1. resend.com → **Domains → Add domain** → add the DNS records it lists (SPF `TXT`, DKIM `TXT`, and the `MX` for
   the bounce subdomain) at your domain's DNS host. Wait until all are **Verified**.
2. Add a DMARC record too, e.g. `TXT` `_dmarc` → `v=DMARC1; p=none;`. Gmail expects one.
3. **API Keys → Create** (permission: sending only) → put it in Render as `RESEND_API_KEY`.
4. `MAIL_FROM` = `Kniga <no-reply@your-domain>`, with the verified domain.

**Brevo** works the same way: Senders, domains → authenticate the domain (DNS records) → SMTP & API → API keys →
`BREVO_API_KEY`. If both keys are set, Resend is used.

A failed send never breaks sign-up or "Forgot password"; it is written to the Render log as
`✉️ Email to … failed (resend): HTTP 403: …` with the provider's reason.

**Done when:** sign up with a real Gmail address → the confirmation email arrives in **Inbox**, not Spam. Then try
"Forgot password" the same way. In Gmail, ⋮ → **Show original** should say `SPF: PASS`, `DKIM: PASS`, `DMARC: PASS`.

## 3. Uploaded pictures

Nothing to set up. Profile photos and Patron covers are stored in the database (`user_images`), so they survive
restarts and redeploys, and backups include them. The server refuses files over 5 MB and anything that isn't
really a JPEG, PNG or WebP (it checks the file's first bytes, not its name).

## 4. Daily backups

`.github/workflows/backup.yml` runs every day at 02:00 Ulaanbaatar time. It dumps every table, encrypts the file
with a passphrase, and keeps it for 30 days as a workflow artifact.

Set it up once, in GitHub → the repository → **Settings → Secrets and variables → Actions → New repository
secret**:

| Secret                | Value                                                                       |
| --------------------- | --------------------------------------------------------------------------- |
| `BACKUP_DATABASE_URL` | Render's **External** Database URL, or Supabase's **Session pooler** string |
| `BACKUP_PASSPHRASE`   | A long random password. Keep a copy outside GitHub: without it, no restore  |

Then **Actions → Backup → Run workflow** once, and check that the run has a `kniga-….json.gz.gpg` artifact.

### Restoring (and the restore test)

1. Download the artifact (a zip) from the run and unzip it.
2. Decrypt it:

   ```bash
   gpg --decrypt --output kniga-backup.json.gz kniga-<date>.json.gz.gpg
   ```

3. **Test first, on a local copy.** This never touches the online database:

   ```bash
   DB_CLIENT=sqlite DATABASE_PATH=data/restore-test.db npm run restore -- kniga-backup.json.gz --yes
   DB_CLIENT=sqlite DATABASE_PATH=data/restore-test.db npm run dev:api
   ```

   Sign in as one of the online accounts at http://localhost:5173 and check its diary, lists and pictures.

4. Only if the online database is lost or broken, restore into it. This replaces **everything** in it:

   ```bash
   DB_CLIENT=postgres DATABASE_URL='<external url>' npm run restore -- kniga-backup.json.gz --yes
   ```

`npm run backup` also works by hand at any time (`data/backups/kniga-<date>.json.gz`, or pass a file name).

**Done when:** the Backup workflow has a green run with an artifact, and step 3 has been done once from it.

## 5. The log

Online, the server writes one JSON line per API request: time, request id, method, path, status, milliseconds and user
id. When something breaks, the error is printed as `❌ POST /api/logs [<request id>]` with its stack, and the same id is
in the response's `X-Request-Id` header. Passwords, tokens, query strings and email addresses are not in these lines.

## 6. Indexes

The schema adds indexes for the pages that page through many rows: the feed (`log_entries (user_id, id)`), a book's
reviews (`log_entries (book_id, id)`), the front page's newest reviews (`log_entries (created_at)`), a book's reader
count (`user_books (book_id)`) and ISBN search. On Postgres, book search by part of a title or author uses trigram
indexes (`pg_trgm`); a host that doesn't allow that extension still starts, and search just reads every book.
They are created on start, so nothing needs to be run by hand.

## Environment variables

| Variable                                    | Online value                   | Purpose                                                                                                                                     |
| ------------------------------------------- | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `DB_CLIENT`                                 | `postgres`                     | Which database                                                                                                                              |
| `DATABASE_URL`                              | from Render                    | Postgres connection string                                                                                                                  |
| `DATABASE_POOL_MAX`                         | (unset)                        | Connections per server (10; 3 on Vercel)                                                                                                    |
| `DATABASE_SSL`                              | (unset)                        | `false` to connect without TLS, `true` to force it                                                                                          |
| `APP_URL`                                   | `https://<your-site>`          | Links in emails, Google redirect                                                                                                            |
| `TRUST_PROXY`                               | `1`                            | Number of proxies in front of the app                                                                                                       |
| `MAIL_FROM`                                 | `Kniga <no-reply@your-domain>` | Sender of every email                                                                                                                       |
| `RESEND_API_KEY` / `BREVO_API_KEY`          | from the provider              | Real email; without one, emails go to the log                                                                                               |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | from Google Cloud              | Google sign-in                                                                                                                              |
| `STRIPE_SECRET_KEY`                         | `sk_live_…` or `sk_test_…`     | Sells Patron memberships through Stripe Checkout. In Stripe → Webhooks, send `checkout.session.completed` to `<APP_URL>/api/patron/webhook` |
| `PAYMENTS_DEMO`                             | (unset)                        | `true` turns on the test checkout: anyone can become a Patron without paying. For demos only; ignored when a Stripe key is set              |
| `CHRISTMAS_PAID`                            | (unset)                        | `true` locks Christmas Mode until a verified $1 purchase; leave unset and it is free for everyone                                           |
