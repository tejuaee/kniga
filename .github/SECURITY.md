# Security policy

## Reporting a vulnerability

Please **don't open a public issue** for security problems.

Report it privately through GitHub: **[Security → Report a vulnerability](https://github.com/tejuaee/kniga/security/advisories/new)**.

Include what you found, how to reproduce it, and what an attacker could do with it. You'll get a reply within a
week. Once a fix is released you'll be credited in the advisory, unless you'd rather not be.

## Supported versions

Only the latest `main` is supported. There are no long-term release branches yet.

## What's in scope

The API in `server/` and the web app in `src/`. Things we especially care about:

- authentication and sessions (`server/auth.js`)
- one reader reading or changing another reader's private data (private lists, diary entries, notifications)
- injection through search, tags or reviews

The demo guest login (`--dev-guest`) is a deliberate shared account for local development. It is refused when
`NODE_ENV=production`; a way around that refusal **is** in scope.
