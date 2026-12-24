# Security and privacy review

Reviewed 2026-12-24, at the end of Phase 10. This covers the app as it runs today: one person, one computer, with the server on the loopback interface. **The app is not ready for public hosting.** The last section lists what that would need.

## What the app holds

| Data | Where | Sensitivity |
| --- | --- | --- |
| Connected account ID, display name, profile snapshots (up to 20) | SQLite `server/prisma/origin-companion.db` | Private player identifier and play history |
| What you entered: manual progress, goals, preferences, watchlist, inventory, crafting plan | SQLite | Personal, low risk |
| Game data, market item list and price snapshots, last world state | SQLite | Public data |
| Sidebar state, last session plan choice | Browser local storage | Not personal |
| App files (scripts, styles, fonts, icons) | Service worker cache, production builds only | Public |

The app never asks for a password, session cookie or authentication token, and stores none.

## Controls in place

**Network exposure**

- The API listens on `127.0.0.1` only (`server/src/index.ts`).
- `requireLoopbackHost` answers only requests whose `Host` is `localhost`, `127.0.0.1` or `[::1]`. This stops DNS rebinding, where a web page points its own domain at 127.0.0.1 and then reads the API as same-origin.
- `rejectCrossSiteWrites` refuses POST, PUT, PATCH and DELETE requests whose `Origin` is not the app (`CLIENT_URL`, `PREVIEW_URL` and their loopback aliases).
  - This matters for the two `text/plain` uploads (profile import and backup restore). Browsers send those cross-site without a CORS preflight.
  - Requests without an `Origin` header (curl, tests) are accepted: they come from programs on the computer, not from web pages.
- CORS allows the same origins only. Helmet sets its default headers (nosniff, frame and referrer policies, a restrictive CSP for API responses).

**Input**

- Every route validates its body, query and path with Zod. Strict objects refuse unknown fields.
- Body limits: 100 KB JSON, 15 MB profile import, 2 MB backup restore.
- Imported profiles and backups are parsed and validated before anything is written. A backup restore is one transaction, so an invalid file changes nothing.
- Rate limits (in memory, per route group) cover lookups and every write.

**Upstream requests**

- Hosts are fixed in code:
  - `api.warframe.com` (profile, only when a live lookup runs);
  - `api.github.com` and `raw.githubusercontent.com` (WFCD game data);
  - `api.warframe.market` (prices);
  - `api.warframestat.us` (world state).
  
  None of them can be changed by a request.
- Timeouts, response size limits, caching, spacing, backoff on 429 and stale-data fallbacks apply.
- Profile lookups have their own guard: a per-hour budget, a pause after failures, and a cooldown that you configure.
- Only the account ID is sent to Warframe. Nothing about you is sent to the other sources. A generic User-Agent identifies the app.

**Output and logging**

- Errors reach clients as safe messages. Unexpected errors become a generic 500.
- The server log records only method, path and error name, never bodies, query strings or account IDs.
- Validation issues report the path and message without echoing the received values.
- The backup export is sent with `Cache-Control: no-store`. It contains no account ID or snapshots.

**Client**

- No `dangerouslySetInnerHTML` or `eval`. Game data and market text render as plain text.
- External links use `rel="noopener noreferrer"`.
- The service worker precaches only the built app files and never caches `/api` answers (checked by `npm run smoke:pwa`).
- Updates wait for you to choose "Reload".

**Repository**

- `.env`, every `*.db` file (including `server/prisma/backups/`), profile exports and smoke screenshots are ignored by Git.
- Fixtures use synthetic IDs and names.

## Findings and decisions

1. **Cross-site writes (fixed in Phase 10).** Before this phase, any web page open in the same browser could POST a `text/plain` body to `http://localhost:3001`. That could replace the imported profile, and later restore a backup. Origin and Host checks now refuse such requests (tests in `server/src/middleware/local-only.test.ts`; also in `npm run smoke`).
2. **GET requests from other sites still reach the server.** CORS prevents the page from reading the answer. Some GETs cause upstream lookups (market item pages), so a hostile page could spend part of the request budget. Rate limits and caching bound this. Accepted for local use.
3. **Dependency advisories** (`npm audit`, 2026-12-24): 4 high and 4 moderate, all in tooling.
   - `prisma` CLI → `@prisma/config` → `effect` (ReDoS), and `mysql2` (SQL injection under a MySQL mode). The app uses SQLite, and the CLI runs only for migrations. The suggested fix downgrades Prisma to 6.x, a breaking change. **Not applied;** revisit when Prisma publishes a fixed 7.x.
   - `vite-plugin-pwa` → `workbox-build` → `glob`/`minimatch` (moderate). Build time only, on our own files; the suggested fix downgrades the plugin. **Not applied.**
4. **The live profile endpoint is undocumented.** It may change, or the game may restrict it. Lookups are spaced and budgeted, and the app never probes it with made-up IDs.
5. **Third-party terms.** warframe.market's API rules could not be read automatically (their docs refuse scripted fetches), and WarframeStat.us states no terms. Read https://docs.warframe.market/docs/rules/overview/ yourself before relying on the Market page or publishing the app.

## Before any public deployment

These are required; none are implemented:

- **Authentication and per-user isolation.** Today there is one implicit user and one database. Every table would need an owner, and every query would need to filter by it.
- **Hosting design:**
  - HTTPS;
  - a reverse proxy with `trust proxy` set deliberately;
  - `Host` and `Origin` allow-lists for the real domain (replacing the loopback-only checks);
  - history fallback for client routes;
  - long cache headers for hashed assets only.
- **CSRF protection** suited to the chosen session mechanism (for example SameSite cookies plus a token or custom header), and a Content Security Policy for the HTML document.
- **Shared rate limiting and request budgets.** The in-memory limits reset on restart and do not cover several instances. Upstream budgets must be per deployment, not per user, to respect each source's terms.
- **Database:** PostgreSQL or another managed database, backups, migrations in deploy, encryption at rest for player identifiers, and retention and deletion on request.
- **Legal and privacy:** a privacy notice, the sources' attribution and terms (WFCD MIT, warframe.market rules, Digital Extremes' fan content and API positions), and no use of the undocumented profile endpoint without confirming it is allowed.
- **Operations:** logging without personal data, dependency updates, and a security contact.
