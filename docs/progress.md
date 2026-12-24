# Progress and decisions

Verified status of each milestone, decisions taken during implementation, and known gaps.
Commands are run from the repository root.

## Phase 1.1 — Initialization (verified 2026-12-19)

- npm workspaces `client`, `server`, `shared`; root scripts `dev`, `dev:client`, `dev:server`, `typecheck`, `build`.
- `GET /api/health` returns the agreed contract; unknown routes return JSON 404.
- Server listens on `127.0.0.1:3001` only; Vite serves 5173 (strict) and proxies `/api`.
- `.env` is ignored by Git.

## Phase 1.2 — Frontend configuration (verified and repaired 2026-12-19)

Repairs made after verification:

- Fixed `x1` → `xl` class typos in `AppLogo` and `PageHeader` (page titles were rendering at body size).
- All shadcn primitives now import `cn` from `@/lib/utils` (they imported a separate `cn` npm package, which was removed).
- Reduced-motion rule now also sets `animation-iteration-count: 1`, so infinite animations stop instead of flickering.
- ESLint: `react-refresh/only-export-components` is disabled for generated `src/components/ui/**` only.
- Design preview shows the real API error message.
- Removed unused `@fontsource-variable/inter`, the `shadcn` CLI runtime dependency (use `npx shadcn@latest add …`), and Vite template assets.

Note: lucide-react 1.x marks icons `aria-hidden="true"` by default unless an accessibility prop is passed.

## Phase 1.3 — Application shell (implemented 2026-12-19)

What exists:

- `client/src/layouts/AppShell.tsx` composes the shell; pieces live in `client/src/layouts/shell/`.
- Desktop (≥ 1024px, Tailwind `lg`): fixed sidebar, 16rem expanded / 4.5rem collapsed, grouped as in the spec. Collapsed items keep screen-reader labels and show tooltips.
- Below 1024px: bottom navigation (Overview, Assistant, Roadmap, Market, More). More opens a bottom sheet with the other seven modules. The sheet closes on navigation, on browser Back and when the window grows to desktop width. After a module is picked, focus moves to the main content.
- Sticky header with the current module name and a live API status badge. No notification counts.
- Skip link, a single `main` landmark, `aria-current="page"` on active links, and safe-area insets (`viewport-fit=cover`).
- Navigation is defined once in `client/src/layouts/navigation.ts`.
- `client/src/stores/ui-store.ts` (Zustand `persist`) saves only `{ sidebarCollapsed }` under the localStorage key `origin-companion:ui`. Malformed stored values are ignored.
- Backend health is shared through `client/src/hooks/use-server-health.ts` (one TanStack Query key, polled every 30s).

Deviation from the milestone plan (documented here as required):

- **Minimal routing ahead of Phase 1.4.** Active navigation needed the URL, so React Router was introduced early with a single placeholder route. Resolved in Phase 1.4.

Implementation notes:

- Do not pass a function `className` or children to a component wrapped by a Radix `asChild` trigger (Tooltip, Dialog, Sheet). Radix `Slot` stringifies function class names. `SidebarLink` works out its own active state for this reason.
- `AppLogo`'s brand line is `text-lg` with no wrapping, so it fits the 16rem sidebar.

Verification (2026-12-19):

- `npm run typecheck`, `npm run lint -w client` and `npm run build` pass.
- A headless-Chrome smoke script drove the dev server: 63/63 checks passed with no console errors or warnings. It covered:
  - 320, 375, 430, 768, 1024, 1280 and 1920px: no horizontal overflow, the right navigation for each width, tab labels fit, 64px tap targets.
  - More drawer: opens, closes, Escape, Back, focus handling.
  - Sidebar: collapse, persistence across reload, tooltips, active state.
  - Keyboard: skip link, visible focus, Enter navigation.
  - Unknown route, deep link, malformed stored preference, reduced motion.
  - Simulated API outage.
- Not covered: real touch devices, iOS safe-area rendering, and screen-reader output.

## Phase 1.4 — Routing and pages (implemented 2026-12-19)

What exists:

- `client/src/router.tsx` defines the routes; `App.tsx` renders `RouterProvider` from `react-router/dom`.
- The `react-router` package (v7.18.7, unchanged version) replaces `react-router-dom`, following the v7 recommendation.
- Every module in `navigation.ts` has its own route and page file in `client/src/pages/`. Pages are `React.lazy` chunks shown inside a `Suspense` boundary in the shell, so the header and navigation render straight away.
- Modules not built yet use `features/modules/UpcomingModulePage.tsx`. It states the planned roadmap phase and capabilities and shows no sample data.
- **Overview** is the connect-account state. It explains that there is no player data until an account is connected, that a password or session cookies will never be requested, and that setup arrives in Phase 2. Its panels (next objective, session plan, live activities, sync status) say what they are waiting for.
- **Settings** has an Account card (not connected), a "Stored on this device" note listing exactly what is in localStorage, and planned preferences.
- **404:** `*` renders `NotFoundPage` inside the shell, showing the requested address and a link back to Overview.
- **Errors:** a pathless route with `errorElement` catches page errors and failed chunk loads inside the shell, so navigation stays usable, and offers a reload. A root `errorElement` covers failures of the shell itself.
- **Dev-only design preview:** `/dev/design-system` exists only when `import.meta.env.DEV` is true, and Settings links to it in dev builds. The production bundle was checked: it contains neither the page nor the link.
- Each route carries `handle: { title, group }`. `hooks/use-route-meta.ts` reads it to drive the header, `document.title` and the `main` landmark label.

Decisions:

- **Focus after navigation:** client-side navigation moves focus to `main`, so keyboard and screen-reader users start on the new page. First load does not move focus, so the skip link stays the first Tab stop.
- **Vendor chunks:** `vite.config.ts` splits `react`/`react-dom`/`react-router` and other `node_modules` into separate chunks (rolldown `codeSplitting` groups). This removed the 500 kB warning. Build output: app 24 kB, vendor 169 kB, react 312 kB, and each page 0.4–5 kB.

Verification (2026-12-19):

- `npm run typecheck`, `npm run lint -w client` and `npm run build` pass.
- Dev smoke test: 85/85 checks passed with no console errors or warnings. It covered all Phase 1.3 checks plus:
  - Every module route: the page heading, header, active navigation item, document title and `main` label all agree.
  - The Overview connect-account state and its link to Settings.
  - The dev route and the Settings developer link.
  - Focus moving to the page after navigation.
  - No horizontal overflow at 320px on Overview, Settings, a module page and a long 404 address.
  - A failed page chunk shows the error inside the shell.
- Production-build test (`vite preview`): 4/4 passed with no console errors. Overview renders with the API reachable through the proxy, the deep link `/codex` works, `/dev/design-system` is a 404, and Settings has no developer card.
- Not covered: real touch devices, iOS safe-area rendering, and screen-reader output.

## Phase 1.5 — Database foundation (implemented 2026-12-19)

What exists:

- **Prisma ORM 7.10.1** (`prisma`, `@prisma/client` and `@prisma/adapter-better-sqlite3`, all the same version) with `better-sqlite3` 12. The npm `latest` tag for `prisma` points at 8.0.0-rc, so the stable 7.10.1 was chosen on purpose.
- Prisma 7 conventions are followed:
  - The `prisma-client` generator writes to `server/src/generated/prisma` (ESM, `.js` import extensions for NodeNext). This folder is ignored by Git and regenerated by `postinstall`, `build` and `typecheck`.
  - The connection URL lives in `server/prisma.config.ts`, not in the schema.
  - The runtime uses the better-sqlite3 driver adapter.
- **Database file:** `server/prisma/origin-companion.db`, from the default `DATABASE_URL=file:./prisma/origin-companion.db`, validated in `src/config/env.ts`. Relative paths resolve against the server folder at runtime (`src/config/database-url.ts`) and in the CLI (`prisma.config.ts`), so both always use the same file. `*.db` files are ignored by Git.
- **Initial migration** `prisma/migrations/*_init` creates `app_settings`. It is a key/value table for server-side settings such as the future sync refresh cooldown, introduced as the first real need for persistence (CLAUDE.md §11).
- **Settings repository:** `src/repositories/app-setting.repository.ts` validates keys and stores values as JSON text. On read it validates values with a Zod schema and returns `null` for missing, invalid or corrupt values instead of throwing.
- **Database health:** `GET /api/health/database` returns `ApiResponse<DatabaseHealthResponse>` (`status`, `provider`, `latencyMs`, `timestamp`). It answers 200 when online and 503 with `status: "offline"` otherwise, with no internal error details. The original `/api/health` contract is unchanged. The dev design preview shows the live database status.
- **Startup:** `npm run dev` runs `prisma migrate deploy` first (`predev`), so committed migrations are applied automatically. The server shuts down gracefully on SIGINT/SIGTERM and closes the database.
- Prisma CLI telemetry is disabled by default (`CHECKPOINT_DISABLE`).
- `server/.env.example` documents all variables.

Scripts (server workspace; run from the root with `-w server`): `db:generate`, `db:migrate` (create a migration in development), `db:deploy`, `db:status`, `db:studio`, `test`, `test:watch`. The root `npm test` runs the server and client tests (from Phase 1.6).

Tests: Vitest 5 and Supertest. `vitest.config.ts` gives each run a throwaway SQLite file in the OS temp folder. A global setup applies the committed migrations with `prisma migrate deploy`, so the migration itself is tested, and removes the file afterwards. The suite covers:

- URL resolution.
- The migration: table created, migration recorded.
- Repository persistence: write, read, update with timestamps, reading back through a second independent connection, missing, invalid and corrupt values, invalid keys, delete, and the primary-key constraint.
- Health online, health offline (database cannot be opened, and a failing query, without leaking details).
- HTTP: the `/api/health` contract, `/api/health/database`, and the JSON 404.

Verification (2026-12-19): `npm run typecheck`, `npm run lint -w client`, `npm run build` and `npm test` (21 tests, 4 files) pass. The live server ran `migrate deploy` on start, and `/api/health/database` returned online.

Known issue: `npm audit` reports a high-severity ReDoS in `effect`, which is used only by the Prisma CLI's config loader (`@prisma/config`). That is a development tool reading a local config file. The only offered fix is downgrading to Prisma 6 (breaking), so it is accepted for now and should be rechecked when Prisma 7.x updates.

## Phase 1.6 — Integration and testing (implemented 2026-12-19)

What exists:

- **Consistent API errors.** Every failure returns the `ApiResponse` envelope with `success: false` and a `message`.
  - The error handler is `server/src/middleware/error-handler.ts`.
  - Validation failures (400) add `errors: [{ path, message }]`, which is the shared `ValidationIssue` type.
  - Malformed JSON gets 400 "Malformed JSON body". Bodies over 100 kB get 413.
  - `HttpError` helpers (`server/src/utils/http-error.ts`) carry 404, 409, 429, 502 and 503 answers.
  - Anything else becomes a generic 500. Stack traces and internal messages never reach the response. Logs contain only the method, path and error name, never bodies or query strings.
- **Request validation:** `validate({ body, query, params })` in `server/src/middleware/validate.ts`. Parsed values are stored on `res.locals.validated` because `req.query` is read-only in Express 5. Handlers read them with `getValidated(res)`.
- **App factory:** `createApp()` in `server/src/app.ts`. Tests build isolated apps with test-only routes. `trust proxy` stays off while the server is loopback-only.
- **Client API layer** (`client/src/services/api.ts`):
  - `ApiError` carries the HTTP status and validation issues.
  - Requests time out after 15s.
  - Failures get plain-language messages: server unreachable, timeout, or proxy answered without a backend.
  - `apiGet` and `apiSend` are the shared helpers for later phases.
- **Client tests:** Vitest with jsdom (`client/vitest.config.ts`, which reuses the Vite config and aliases) and Testing Library. jsdom is held at 29.x because jsdom 30 and later need Node ≥ 22.22.2, and this machine has 22.16.0.
- **Committed browser smoke test:** `scripts/smoke/`, run with `npm run smoke` while `npm run dev` is running.
  - It has no dependencies. It drives a local headless Chrome or Edge over the DevTools Protocol (`SMOKE_BROWSER` overrides the executable path, `SMOKE_BASE` the URL).
  - Screenshots go to `scripts/smoke/output/`, which is ignored by Git.

Tests (`npm test` runs both workspaces):

- Server, 34 tests:
  - Everything from Phase 1.5.
  - Error handling: malformed JSON, oversize bodies, body/query/path validation with issues, coerced values reaching handlers, HttpError statuses, no leaked stack traces or messages, and unknown routes for every method.
- Client, 35 tests:
  - The navigation registry and active-state rules.
  - UI preference persistence, including malformed stored values.
  - The API client: envelope, error status and issues, network failure, timeout, non-JSON 5xx, non-envelope JSON, request headers, and 503 database health.
  - The feedback components' roles and actions.
  - Full router rendering in memory: the Overview connect-account state, module routes with active link and title, 404, the dev route, and focus moving after navigation.

Verification (2026-12-19):

- `npm run typecheck`, `npm run lint -w client`, `npm run build` and `npm test` (69 tests) pass.
- `npm run smoke` against the dev server: 85/85 passed with no console errors or warnings.
- Live probes returned the right answers: `/api/health` contract, JSON 404, and malformed JSON → 400 envelope.

## Phase 2 — Account integration (implemented 2026-12-19)

### Data source (researched, not documented by Digital Extremes)

- **Live lookup:** `https://api.warframe.com/cdn/getProfileViewingData.php?playerId=<24 hex>` (PC / cross-save).
  - The URL and response shape come from community tools (tenno-ledger, warframehub, a FrameHub gist).
  - Console-specific hosts exist in community notes but are not supported.
- **Observed shape:**
  - `{ Results: [ { AccountId: {$oid}, DisplayName, PlayerLevel (Mastery Rank), LoadOutInventory: { XPInfo: [{ItemType, XP}] }, Missions: [{Tag, Completes, Tier?}], Affiliations: [{Tag, Standing, Title}], PlayerSkills: { LPS_*: rank, LPP_*: points } } ], Stats: { MissionsCompleted, TimePlayedSec, … } }`.
  - `Stats` sits beside `Results`, not inside it.
  - Loadout, equipment usage, quests and inventory were **not** present, so the UI says so rather than guessing.
- **Risk:** community reports say frequent requests, especially with wrong IDs, can get the caller's IP temporarily blocked from logging in to the game. The design is conservative because of this:
  - IDs are validated locally (both client and server) and never sent malformed.
  - A persisted request guard (`integrations/warframe-profile/request-guard.ts`) allows at most 4 live requests per rolling hour, 60s apart, and pauses for 6 hours after a throttling answer (403/429/empty 409). Its history survives restarts and disconnects.
  - A per-account sync cooldown (default 2 hours, configurable 1–24 hours) applies to manual and launch syncs. The attempt is recorded before the request, so failures count too.
  - Fixed host, redirects refused, 15s timeout, 10 MB response limit, and one retry only for network/timeout/5xx failures.
  - `PROFILE_LIVE_SYNC=disabled` turns live lookups off entirely, leaving import as the only way in.
- **Verification gap:** the live lookup has **not** been exercised against the real endpoint. No real account ID was used, and the endpoint was deliberately not probed with fake IDs because of the block risk. The adapter is unit-tested against fixtures with every documented status code. The first real use should be one careful Connect with your own ID.

### What exists

- **Import fallback:** raw JSON, or a page saved from a browser (HTML-wrapped JSON, entity-decoded), up to 15 MB, sent as `text/plain` to `POST /api/account/import`.
- **Normalization** (`engines/profile/normalize-profile.ts`) is deterministic, with each field validated on its own:
  - Missing data stays `null`/unavailable, never zero. Malformed entries are skipped with a warning.
  - Mastery XP is labelled historical, not ownership.
  - Item names and families are inferred from identifier paths until Phase 3 game data.
  - Syndicate names come from a curated map. Other tags are shown as "name from internal tag".
  - Only `LPS_` keys are read as intrinsic ranks.
  - Mission records are grouped by raw `Tier`. Tier 1 is believed to be Steel Path but is labelled unverified.
- **Snapshots** (Prisma models `PlayerProfile` and `ProfileSnapshot`, migration `account_sync`):
  - Raw and normalized JSON are kept locally.
  - Identical content only advances `lastConfirmedAt`.
  - The latest 20 are retained.
  - Old normalizer output is rebuilt from raw on read (`NORMALIZER_VERSION`).
  - A failed sync keeps the last good snapshot and marks data stale. Data is also stale when older than 24 hours.
- **Concurrency:** account mutations are serialized, and concurrent syncs share one upstream request.
- **API** (`/api/account`): `GET /`, `DELETE /`, `POST /connect`, `POST /import`, `POST /sync` (`{trigger: "launch" | "manual"}`), `GET /profile`, `GET /snapshots`, `GET|PUT /preferences`.
  - Mutations are rate-limited (20/min).
  - Responses only ever contain the masked account ID (`0123…4567`).
  - `HttpError` can set `Retry-After`.
- **Client** (`features/account`, `features/profile`):
  - Overview offers both connect paths before an account exists. Afterwards it shows account stats, sync status and honest placeholders for later phases.
  - Profile has a full dashboard: stats, mastery evidence, mission records, syndicates, intrinsics, snapshot history, the list of what public data lacks, and data notes.
  - Settings has account details, sync status with a cooldown-aware "Sync now", update-from-file, disconnect with confirmation (deletes all local data), sync preferences, and an updated "Stored on this device" explanation.
  - A launch sync is requested once per page load. The server applies the cooldown.
- **Accounts connected by file import** are updated by importing newer files; they never trigger live requests. To switch to live sync, disconnect and connect with the account ID.

### Tests

- Server, 111 tests:
  - Document parsing (JSON, BOM, HTML-wrapped, entity-encoded, invalid inputs).
  - ID helpers.
  - Normalizer (unknown versus zero, duplicates, malformed entries, tiers, junctions, syndicates, intrinsics, display-name glyphs).
  - HTTP adapter (fixed URL, no malformed IDs sent, 409/403/429 mapping, retry once, timeout, size limits, unreadable bodies).
  - Request guard (interval, hourly cap, persistence, pause).
  - Account service against the SQLite test database (connect success and failure, throttling pause, conflicts, account mismatch, cooldown, changed and unchanged snapshots, failure keeps the last good data, concurrent dedupe, import-only accounts, retention pruning, re-normalization, staleness, disconnect, preferences).
  - Routes (validation, text import, default trigger, delete, preference validation).
- Client, 52 tests: a fetch-router mock drives the real app for:
  - Local ID validation (nothing sent).
  - Connecting with a normalized ID, and unknown values showing as "—".
  - Server error messages.
  - File import as text/plain.
  - One launch sync, and none for imported accounts.
  - Cooldown-disabled sync with stale warnings.
  - The profile dashboard.
  - Disconnect flow and saving preferences.

### Verification (2026-12-19)

- `npm run typecheck`, `npm run lint -w client`, `npm run build` and `npm test` (163 tests) pass.
- `npm run smoke`: 94/94 passed with no console errors.
  - New section 10 imports a synthetic profile through the real UI, checks Overview, Profile and Settings, checks for horizontal overflow at 320px while connected, then disconnects.
  - It runs only when no account is connected and never performs a live lookup.
- The dev server applied the `account_sync` migration on start.
- Smoke harness fix: it now scrolls instantly before clicking, because the app uses `scroll-behavior: smooth` and clicks were landing mid-scroll.

## Phase 3 — Game knowledge (implemented 2026-12-19)

### Data source

- **WFCD warframe-items** (`github.com/WFCD/warframe-items`, MIT license), the community-maintained export of public game metadata and Digital Extremes' published drop tables.
  - There is no single combined file (`All.json` returns 404), so 19 category files are downloaded in priority order: Warframes, Archwing, Primary, Secondary, Melee, Arch-Gun, Arch-Melee, SentinelWeapons, Sentinels, Pets, Mods, Arcanes, Resources, Relics, Quests, Gear, Node, Components, Misc.
  - The download is pinned to the latest data commit (resolved through the GitHub commits API, falling back to `master`). The commit SHA and its date are stored and shown as freshness.
  - Fixed hosts (`api.github.com`, `raw.githubusercontent.com`), redirects refused, 60s timeout and 25 MB limit per file, files fetched one at a time.
- **Attribution** is shown on the Codex page and with every item: WFCD (MIT), Digital Extremes trademarks, and that drop chances come from the published drop tables and can change with game updates.
- **Identifier match verified on real data:** WFCD `uniqueName` equals profile `ItemType` (for example the Mk1-Braton, Artax, Sunika Kubrow and Bonewidow paths), so profile items can be matched exactly rather than by name.
- **Real import (2026-12-19, commit `08bc19d`):** 10,629 unique entries, 0 skipped, 0 duplicates; 9,956 visible in the Codex (WFCD marks the rest `excludeFromCodex`); about 23 MB stored in SQLite; import transaction about 0.3s.

### What exists

- **Storage:** Prisma model `GameItem` (migration `game_items`), keyed by `uniqueName`, with indexed `category` and lower-cased name. The full source record is kept as JSON for detail views. Shared game data is separate from player data.
- **Refresh rules** (`services/game-data.service.ts`):
  - Only on request (the Codex "Download/Update game data" button or `POST /api/codex/refresh`); nothing downloads automatically.
  - Runs in the background; the status endpoint reports progress and the page polls every 2s while it runs.
  - One attempt per hour after success, one per minute after failure (429 with `Retry-After` otherwise).
  - The whole table is replaced in one transaction. A download with fewer than half the current entries is rejected and the previous data kept.
  - Data older than 7 days is marked stale.
- **Normalization** (`engines/game-data/`):
  - Lenient per-record Zod validation; malformed records are skipped and counted; the first file wins on duplicate identifiers.
  - Wiki links are kept only when they are `https://`.
  - **Disambiguation:** 190 visible names are shared by several entries (beginner/intermediate mod variants, nodes named like Warframes, generic component names). Each entry gets a short `detail` label such as "Max rank 3 · Beginner variant", "Uranus node" or "For Excalibur", shown in results and on the item.
  - Item detail: category stats (Warframe attributes; weapon damage, crit and status as percentages, disposition; mod polarity and drain; node mission type and faction), abilities, max-rank effects for mods and Arcanes (source text split on literal `\n` and repeated lines removed), drop locations sorted by chance (top 25 plus the total), components with their own drops, relic rewards rarest first with links, and "used in" links.
  - Max rank: mods use `fusionLimit`, Arcanes their level count, masterable items `maxLevelCap` or 30 (52 items have 40).
- **API** (`/api/codex`): `GET /status`, `POST /refresh` (202, rate-limited 5/min), `GET /search?q&category&limit(≤50)&offset` (exact, then prefix, then substring matches), `GET /item?id=` (404 for unknown or hidden entries).
- **Profile enrichment:** when game data exists, the profile view swaps identifier-derived names for official names, takes item families from WFCD categories, adds max ranks, and reports coverage (`metadata: {available, matchedItems, totalItems, fetchedAt}`). Matched names link to their Codex entry; unmatched ones still show "inferred from identifier". `NORMALIZER_VERSION` is now 2 so older snapshots are rebuilt with the full item list.
- **Client** (`pages/CodexPage.tsx`, `features/codex/`):
  - Empty state explains the data and offers the download, with size and attribution.
  - Search debounced by 250ms, category filter with counts, pagination; query, category, page and selected item live in the URL so entries can be linked and shared.
  - Stale results are dimmed and marked busy while a new search runs.
  - Two-column layout on desktop (sticky detail); on mobile the detail replaces the list with a "Back to results" button.
  - Status panel: freshness, entry count, source update time, last error, and the update button with its cooldown.

### Tests

- Server, 143 tests (32 new): WFCD source (commit pinning and fallback, fixed URLs, redirects refused, size limit, timeout and failure mapping), row building (validation, duplicates, hidden entries, wiki URL filtering, family mapping, disambiguation labels), item detail (stats per category, effect line splitting, drops ordering, components, relic rewards, used-in), enrichment, the service against the SQLite test database (first import, cooldown, failure keeps data, shrink protection, stale flag, search ranking, hidden entries), and routes.
- Client, 58 tests (6 new): Codex empty state and download, debounced search with category filter and variant labels, item detail with drops and source, failed lookup with retry, chance formatting, and profile names linking to the Codex when game data matched them.

### Verification (2026-12-19)

- `npm run typecheck`, `npm run lint -w client`, `npm run build` and `npm test` (201 tests) pass.
- The dev server applied the `game_items` migration on start.
- One real download from WFCD succeeded through `POST /api/codex/refresh`; spot checks: Serration lists its three variants with distinct labels, "Caliban" shows the Warframe and the Uranus node, Arcane Energize shows its effects on separate lines, Excalibur shows stats, four abilities and component drops, and a Lith relic shows six rewards with links. Unknown item → 404; a second refresh within the hour → 429.
- `npm run smoke`: 98/98 passed with no console errors. New section 11 searches the real data, opens an item, and checks the mobile detail layout and 320px overflow; it never starts a download. The upcoming-page check now uses Mastery (Phase 4), since the Codex is implemented.
- The synthetic smoke profile showed "Excalibur" matched by game data (official name, max rank 30, Codex link, "matched 1 of 1 items").

## Phase 4 — Progression tracking (implemented 2026-12-19)

### Rules and sources

- **Mastery rules** (Warframe Wiki, Mastery Rank and Affinity pages, read 2026-12-19; the wiki is community documentation):
  - 100 mastery points per rank for weapons, Zaw strikes, Kitgun chambers and Archwing/Sentinel weapons; 200 per rank for Warframes, companions, Archwings, K-Drives and Necramechs.
  - Cumulative affinity for rank N: 500 × N² for 100-point items, 1,000 × N² for 200-point items. Only verified up to rank 30, so ranks 31–40 are never derived from XP. Rank-40 items show "Rank 30+" until you mark them mastered. Necramechs are treated as rank-40 items although WFCD does not set a cap for them.
  - Mastery Rank N needs 2,500 × N² total up to MR 30, then 147,500 more per Legendary rank. Intrinsic ranks give 1,500 each and junctions 1,000 each.
- **Game data additions:** the download now also fetches `solNodes.json` (node names, mission types, factions) and `syndicatesData.json` from **WFCD warframe-worldstate-data** (MIT), pinned to its own latest data commit and stored in the new `GameReference` table in the same transaction as the items. The attribution text names both repositories.
  - Verified live with a script that downloads only the reference tables (commit `28da799`): 456 named nodes and 28 syndicates, for example SolNode203 → Abaddon (Europa), Capture, Corpus, and RadioLegion3Syndicate → Glassmaker.
  - Datasets downloaded before this phase have no reference tables until the next update. Until then, mission types and factions are blank and syndicate names fall back to the curated map.
- **Mission records:** the normalizer (version 3) now keeps every mission tag with its tier and completion count, so stored snapshots are rebuilt on read.

### What exists

- **Mastery** (`engines/progression/mastery.ts`, `/mastery`):
  - Every masterable WFCD item (812 visible on 2026-12-19), its status (mastered, in progress, no XP recorded), rank, XP, points and evidence (from your profile, marked by you, or no evidence).
  - Summary of items mastered and in progress, an equipment mastery estimate, and the profile's Mastery Rank with the next threshold.
  - "Sources this app can count" adds equipment, intrinsics and junctions, and says that nodes, Steel Path and untracked items also count, so it is never shown as your real total.
  - Breakdown by category, a filterable checklist (name, category, status, 60 at a time) and notes on the rules and their limits: amps, some modular parts and items WFCD does not mark masterable are not tracked, and items with XP outside the list are counted.
- **Star Chart** (`engines/progression/star-chart.ts`, `/star-chart`):
  - Regions in WFCD system order, each an expandable card with per-node mission type, faction, enemy level and status. Normal and Steel Path are separate modes; Steel Path is labelled unverified (profile tier 1).
  - Junctions are taken from `XToYJunction` tags, shown as "Earth → Venus" and counted against the wiki's 13.
  - Records outside the regions are grouped as Railjack, Dark Sectors, Events, Conclave or other locations. Tags that match nothing, and tiers other than base and 1, are counted, not interpreted.
  - A record with zero completions is not a completion, and a missing record reads "No record" (unknown), never "incomplete".
- **Quests** (Quests tab on `/star-chart`): public profile data has no quest progress, so the WFCD quest list is tracked by hand (not tracked, not started, in progress, complete). Descriptions stay hidden until revealed because they can spoil the story. The list includes a few keys that are not story quests, as WFCD does.
- **Manual progress** (Prisma `ManualProgress`, migration `progression`): your corrections for items, nodes (per mode) and quests.
  - They override evidence and are stored apart from snapshots, so they survive syncs, imports and disconnects.
  - Each key must exist in the local game data with the right category, and each kind accepts only its own statuses.
  - Settings → "Stored on this device" has a confirmed "Clear manual progress", and the disconnect dialog says manual progress is kept.
- **Syndicate names:** unverified syndicate tags now take their names from the reference table when game data is present.
- **API** (`/api/progression`): `GET /mastery`, `GET /star-chart`, `GET /quests`, `GET /manual`, `PUT /manual` (`{kind, key, status | null}`, strict, discriminated by kind), `DELETE /manual`. Mutations are limited to 120/min.
- **Client refresh:** account changes and a finished game data update now refresh the progression views, Codex results and the profile view.

### Tests

- Server, 168 tests (25 new): mastery rules (point classes, exact rank thresholds, caps, MR and Legendary thresholds), item status including rank-40 and manual cases, the mastery summary against the sample profile, reference table parsing, Star Chart grouping and ordering, Steel Path separation, manual precedence, junction labels, other and unmapped records, the quest log, syndicate enrichment, mission record normalization, the WFCD reference download, and the progression service and routes against SQLite (no sources, combined data, validation, overrides surviving a new import and a disconnect, clearing).
- Client, 63 tests (5 new): the Mastery page asking for game data, the summary, filters and a correction; the Star Chart mode switch with a Steel Path correction; hidden quest descriptions and a quest status; clearing manual progress from Settings.

### Verification (2026-12-19)

- `npm run typecheck`, `npm run lint -w client`, `npm run build` and `npm test` (231 tests) pass.
- The dev server applied the `progression` migration on start. With the real game data: 812 masterable items in 10 categories, 281 nodes in 24 regions, 48 quests.
- `npm run smoke`: 106/106 passed with no console errors.
  - Section 10 now also checks that the synthetic import marks Excalibur mastered and counts its Earth mission record.
  - New section 12 checks the Mastery checklist, expanding a region, the Steel Path mode and its notice, the quest list with hidden descriptions, and 320px overflow. It writes no manual entries.
  - The upcoming-page check now uses Roadmap (Phase 5).

## Phase 5 — Recommendation engine (implemented 2026-12-24)

### Rules

- **Objectives** (`engines/planner/catalog.ts`): 29 curated objectives across nine tracks (story, Star Chart, combat power, mastery, factions, Operator, special systems, economy, endgame).
  - Each has why, how, prerequisites, completion condition, effort range, impact, alternatives, sources (Warframe Wiki pages) and a spoiler level.
  - Two more kinds are built from your data: "Finish <region>" for started core regions, and "Finish levelling N items in progress".
  - The catalog is deliberately small and conservative. Game requirements change, so every objective links its sources and the dialog says to check them.
- **Conditions** (`engines/planner/conditions.ts`) are met, unmet or unknown, each with evidence. Kinds: Mastery Rank, quest log status, another objective, regions complete, Steel Path records, junction count, syndicate rank, intrinsic ranks, items in progress, an item type levelled, "any of", and manual.
  - Unknown is never treated as unmet. Missing quest data, missing game data and no profile all read as unknown.
- **Junction requirements** (Warframe Wiki junction pages, read 2026-12-24): all 13 junctions need Once Awake (Mars), Heart of Deimos (Jupiter), The Archwing (Saturn), Natah (Neptune), The Second Dream (Pluto), The War Within (Eris) and The Rising Tide (Sedna). Venus and Mercury need The Teacher and Vox Solaris, which the catalog does not track. Completing every node requires all junctions.
- **Inference:** a finished objective implies its direct objective requirements were met. Those become "Done (implied)" with inferred evidence, repeatedly until nothing changes.
  - Example: Steel Path records → Star Chart complete → all junctions → the seven quests above.
  - Only unknown requirements are inferred. A quest you set to "Not started", or unmet profile evidence, is never overridden.
  - "Finish <region>" also counts as done once the whole Star Chart is, because missing node records are common.
- **Status, in order:** dismissed (your choice), completed, blocked (an unmet requirement or a requirement loop), actionable.
- **Score** (actionable only, 0–100) = impact × 3.5 + readiness × 2.5 + goal relevance × 2 + urgency + ease, each 0–10. These are the CLAUDE.md starting weights, not validated.
  - Readiness counts unknown requirements as half met.
  - Goal relevance: no goals 5, first goal 10, other goals 7, no match 2.
  - Ease comes from the effort midpoint. Urgency is 0 until time-limited content exists (Phase 8).
  - Ties break by impact, then id.
- **Recommendations:** the top five actionable objectives. Tracks are ordered by dependency (requirements first), then impact. Cycles are detected and reported.
- **Spoiler protection** is on by default. Level 2 objectives (Archon Hunts, Focus) show a placeholder title, why, how, completion and sources until completed. Level 1 objectives only name quests.

### What exists

- **API** (`/api/planner`): `GET /roadmap` and `GET /preferences`, plus `PUT /preferences`, which is partial and strict, takes up to three different goal tracks and hideSpoilers, and is limited to 60/min. Preferences are stored in `AppSetting` (`planner.preferences`).
- **Objective corrections** reuse `PUT /api/progression/manual` with kind `objective`, status `complete` or `dismissed`, or null to clear it. Keys must be a catalog id or a generated id. They survive syncs and disconnects like other manual progress.
- **Roadmap page** (`/roadmap`):
  - Ready, blocked, done and dismissed counts.
  - "Recommended next", showing score, effort range, readiness, goal match, details, mark complete and dismiss.
  - Focus goals (pick up to three, ordered) and the spoiler toggle.
  - "To verify": tasks that would turn unknown requirements into known ones, linking to the quest log or account settings.
  - Tracks as expandable cards, a restorable dismissed list, and "How ranking works".
  - An objective dialog with requirements and their evidence, completion, score breakdown, alternatives, unlocks, sources and actions. It is deep-linkable as `?objective=<id>`.
- **Overview:** the connected Overview shows the top recommendation with a link to its details. The connect-account Overview links to the Roadmap.
- **Star Chart tabs** follow `?tab=quests`, so verification tasks can open the quest log.
- **Launch sync:** the client now skips the launch sync request while the known cooldown runs, instead of asking the server on every page load.

### Tests

- Server, 197 tests (29 new):
  - Engine: catalog integrity, conditions, readiness, ease, goals, cycles, blocking, manual precedence, inference without overriding explicit evidence, region completion via the Star Chart, spoiler masking, tracks and generated objectives.
  - Service and routes against SQLite: no data, an imported profile, blocking at MR 1, the spoiler toggle, preference validation, and objective complete, dismiss and clear.
- Client, 70 tests (7 new): recommendation order and dialog, following an unlock, deep link, marking complete, restore, goals and spoilers, the three-goal limit, error and retry, the Overview next objective, and skipping the launch sync during cooldown.

### Verification (2026-12-24)

- `npm run typecheck`, `npm run lint -w client`, `npm run build` and `npm test` pass.
- Game data was refreshed in the app, which stored the reference tables: items `a4ee621`, reference `80675d2`. Mission types and factions now appear on the Star Chart.
- The roadmap was checked against the connected account in the dev database. That account is Steel Path-capable at MR 12. The checks cover aggregate output only, and no identifiers are recorded here.
  - Before inference, its top recommendation was the opening quest.
  - After inference and the junction requirements, the top five were Arbitrations, The New War, a Focus school, Galvanized Chamber and a Kuva Lich, with 15 objectives done (most of them implied).
- `npm run smoke`: 101/101 passed with no console errors.
  - The account flow (section 10) was skipped because an account is connected.
  - The Overview check now covers the connected state when an account exists.
  - New section 13 checks the Roadmap sections, the details dialog with its URL, Escape, the 320px dialog and track layout. It writes no preferences or manual entries.
  - The upcoming-page check now uses Assistant (Phase 6).
  - **The harness now answers live account requests itself** (`/api/account/sync` and `/connect`), so a smoke run never reaches Warframe's servers. An earlier run that day sent one launch sync for the connected account before this guard existed, and it succeeded.

## Phase 6 — Personal assistant (implemented 2026-12-24)

### Session planner rules (`engines/planner/session.ts`)

- **Lengths and focuses:** 30, 60, 120 or 180 minutes, with one of six focuses:
  - balanced: roadmap order;
  - Platinum: objectives marked as leading to tradable rewards;
  - mastery: the mastery track;
  - power: combat and endgame;
  - story: story and Operator;
  - relaxed: easy objectives first, at most two steps, a quarter of the time left free.
  - With a focus, matching objectives come first, then roadmap score. If nothing matches, the plan says so and uses the top-ranked objectives.
- **Only ready objectives are scheduled.** Requirements come first: an objective whose required objective is not done is left out with "Needs X first", and the requirement can be scheduled instead.
- **Nothing is counted twice.**
  - Each objective appears once.
  - Objectives covering the same in-game work share a group: "Complete every Star Chart node" and "Finish <region>" are scheduled once per session.
- **Fitting the budget:**
  - A whole objective is scheduled when its upper estimate fits, and it gets that much time.
  - Longer ones get a time-boxed block: at least 30 minutes, or the session split evenly.
  - Left-over time goes to the first time-boxed step and stays below that objective's estimate.
  - Steps never add up to more than the budget. Tests check every length and focus.
- **Explanations:** each step says why it was picked (focus match, roadmap rank and score) and whether it fits or only makes progress. It also warns about unconfirmed requirements. The plan lists the objectives it left out and why.
- **Spoilers:** hidden story objectives are left out of sessions, and a note explains how to include them.
- **Platinum focus:**
  - Three objectives are marked: Void Relics (Prime parts and relics trade), faction syndicate rank (augment mods trade) and MR 2 (needed to trade).
  - The plan says that prices arrive with the Market module and never promises Platinum per hour.

### What exists

- **API:** `GET /api/planner/session?minutes=30|60|120|180&focus=…` (strict query, defaults 60 and balanced). It builds the roadmap and fits it to the session.
- **Assistant page** (`/assistant`):
  - **Next step:** the top recommendation with what, why, how, what it needs (with evidence), ways to get it (farm or trade), done when, and mark complete or dismiss. Up to four other options can replace it. A notice points to the Roadmap when no goals are set.
  - **Session planner:** length and focus buttons (`aria-pressed`) and a time bar. Steps are marked "Finish" or "Time-boxed" with minutes, reasons, how, a roadmap link and a "Done this session" checkbox. The checkboxes are local to the sitting and reset when the plan changes. Planning notes and the left-out list follow.
- **Session preference:** length and focus persist in `localStorage` (`origin-companion:session`, validated on load; nothing personal).
- **Overview:** the connected Overview shows the session plan for the saved length and focus. The connect-account Overview links to the Assistant.

### Tests

- Server, 209 tests (12 new): the budget is never exceeded for any length and focus; whole versus time-boxed steps; left-over time; Star Chart overlap; requirements first; focus ordering and notes; relaxed free time; hidden story objectives; an empty plan; and the session route (defaults, focus, invalid lengths, focuses and parameters).
- Client, 75 tests (5 new): the next step with other options; planning with a new length and focus that is remembered, with checkboxes and the left-out list; an empty plan; the Overview session panel; and session preference validation.

### Verification (2026-12-24)

- `npm run typecheck`, `npm run lint -w client`, `npm run build` and `npm test` pass.
- Against the connected dev account:
  - 60 minutes balanced: Arbitrations and Galvanized Chamber, 30 minutes each. The New War is left out until The Sacrifice is confirmed.
  - 120 minutes Platinum: Void Relics for its full estimate.
  - 180 minutes story: The Sacrifice in full, then time-boxed The Duviri Paradox and Chains of Harrow.
- `npm run smoke`: 104/104 passed with no console errors and no live account requests.
  - New section 14 checks the Assistant cards, the 4 length and 6 focus buttons, a relaxed 30-minute plan within budget that is remembered, and 320px overflow.
  - The upcoming-page check now uses Market (Phase 7).

## Phase 7 — Marketplace (implemented 2026-12-24)

### Data source (warframe.market)

- **Endpoints**, each checked once by hand on 2026-12-24 with a generic User-Agent:
  - API v2 (`apiVersion` 0.25.0) for the item list `/v2/items` (4,005 items), item and set structure `/v2/item/{slug}` and `/v2/item/{slug}/set`, and listings `/v2/orders/item/{slug}`.
  - Closed-order statistics exist only in v1 (`/v1/items/{slug}/statistics`, 90 days). The app uses that one v1 endpoint, and it may be retired.
- **Terms and rate limits are not verified.** `docs.warframe.market` (including its rules page) answers automated fetches with HTTP 403. Search results describe:
  - about 3 requests per second, stricter on some endpoints;
  - Cloudflare 429s, and 509 for too many concurrent connections;
  - limits that may change.
  
  **Please read https://docs.warframe.market/docs/rules/overview/ before relying on this module or releasing it publicly.**
- **Client behaviour** (`integrations/warframe-market/market-source.ts`), chosen to stay well under those numbers:
  - one request at a time, at least 600 ms apart, with in-flight deduplication;
  - 15 s timeouts and response size limits;
  - fixed host and validated slugs;
  - an identifying read-only User-Agent and no credentials.
  - A 429 or 509 starts a backoff from `Retry-After` (default 60 s, cap 1 h); nothing is sent until it ends.
- **Privacy:** user names, ids and reputation are dropped while parsing; only status, platform and cross-play are kept.
- **No automation:** there are no orders, trades or messages, and no automated actions on warframe.market.

### Rules

- **Listings are not trades.** Asks and bids come from players listed right now. Offline players are excluded.
  - The headline price uses players in game (who can trade now), or website-online players when nobody is in game.
  - The "typical" price is the median of the best five, shown with its sample size so a single outlier cannot set it. A 30,000 p troll listing was seen in real data.
- **Variants never mix.**
  - Ranked items are priced at a rank.
  - Relics are priced by refinement.
  - Mods that have both ranks and variants are priced per combination. warframe.market lists Serration as "regular" and "atragraph", at around 3 p and 110–300 p.
- **History is split in two, labelled apart:**
  - *Reported closed orders:* daily figures from orders that sellers marked as sold, reported by players and not verified.
  - *Your listing snapshots:* recorded locally when you open an item or refresh the watchlist, at most every 15 minutes per item, variant and platform, and kept 90 days.
- **Farm or buy:**
  - Expected runs are 1/p and the 90% figure is ⌈ln 0.1 / ln(1−p)⌉, from WFCD drop chances matched by the market `gameRef`. Part blueprints are mapped to WFCD components.
  - It shows the hours at a user-entered number of minutes per run against the typical ask, and the "Platinum per hour saved". Farming is always shown as the free option, and the estimates are stated not to be guarantees.
  - Relic chances are per relic opened.
- **Caching:**
  - listings for 5 minutes, statistics for 6 hours and set structure for 24 hours (in memory);
  - the item list in SQLite, refreshable once an hour and marked stale after 7 days.
- **Watchlist:**
  - up to 30 items with an optional target price, stored in SQLite;
  - refreshed only on request, stopping when warframe.market asks to slow down;
  - no background alerts.

### What exists

- **Database:** migration `20261224133406_market` adds `MarketItem`, `MarketSnapshot` and `MarketWatch`.
- **API** under `/api/market`:
  - `status`;
  - `POST items/refresh` (5/min, 1 h cooldown);
  - `search` (local only);
  - `item/:slug?rank=&subtype=`;
  - `item/:slug/set`;
  - `GET/PUT preferences` (platform and cross-play);
  - `GET/PUT watchlist`, `DELETE watchlist/:slug` and `POST watchlist/refresh` (6/min).
  
  Strict Zod validation throughout. A backoff becomes 503 with `Retry-After`; other upstream failures become 502 or 404.
- **Market page** (`/market`):
  - an item list download panel, debounced local search with paging, and platform and cross-play preferences;
  - item view: sellers and buyers, variant selector, links to warframe.market and the wiki, watch with target price, "Set or parts" (loaded on request), "Farm or buy" and "Price history" (tables);
  - watchlist card with refresh and remove.
  
  Attribution is shown. No external images are loaded.
- **Planner:** the Platinum-focus note now points to the Market page.

### Tests

- Server, 234 tests (25 new):
  - the source client against a fake fetch: headers, identity stripping, spacing, deduplication, 429/509 backoff, validation and v1 statistics;
  - engine rules;
  - routes against SQLite with a fake source: download cooldown, local search, item view with snapshots and cache, variants (including rank plus subtype), validation, backoff 503, history failure tolerance, set comparison, preferences and the watchlist (limits, refresh and backoff).
- Client, 83 tests (8 new): formatting; the download state with no lookups before it; debounced search; listings, history sections, farm estimate and rank switching; error and retry; set comparison on request; watchlist add, refresh and remove; and platform preference.

### Verification (2026-12-24)

- `npm run typecheck`, `npm run lint -w client`, `npm run build` and `npm test` pass.
- **Live end-to-end on the dev server:**
  - item list downloaded (4,005 items);
  - Serration looked up at rank 10 (13 live asks, 89 days of reported history, five Spy drop locations from WFCD);
  - no user identities in the API output.
- `npm run smoke`: 109/109 passed with no console errors and no live account requests.
  - New section 15 searches the local list, opens one item (at most two read-only warframe.market requests, cached by the server) and checks 375px and 320px layouts.
  - The upcoming-page check now uses World State (Phase 8).

## Phase 8 — World state (implemented 2026-12-24)

### Data source

- **WarframeStat.us** `https://api.warframestat.us/pc/?language=en` (WFCD, MIT): the game's public world state, parsed by the community. Checked 2026-12-24: HTTP 200, about 180 KB, Cloudflare `Cache-Control: max-age=120`.
  - No rate limit or usage terms were found in its docs or by search. The app asks it at most once a minute and normally every two minutes while someone is looking.
- **The source can lag.** During the check its own timestamp was about 100 minutes old, so every fissure had already ended.
  - The app shows the source timestamp and marks data older than 30 minutes as "Behind".
  - It hides anything that has ended.
  - It carries open-world cycles forward from their usual lengths for up to 12 hours, marked "estimated". The lengths were checked against the source: Cetus/Cambion 100+50 min, Orb Vallis 6m40s+20 min, Zariman 2×150 min, Earth 2×4 h, Duviri five 2-hour moods.
- **Official endpoint not used:** `content.warframe.com/dynamic/worldState.php` now answers 404. The official world state would need its own parser and language tables, and the adapter can be swapped later.
- **Arbitration** is reported as unavailable: the source returns an expired placeholder.

### Rules

- **Validation:** each section is validated on its own, and malformed entries are skipped. Sections that are missing or fail are listed as "Not in the current data".
- **Naming:**
  - node tags the source leaves unnamed (e.g. `TauNode124`) are named from the WFCD reference table in the local game data;
  - internal faction keys (`FC_…`) are made readable.
- **Access comes from roadmap evidence:**
  - Sortie: The War Within;
  - Archon Hunt: The New War;
  - Steel Path: every Star Chart node;
  - Circuit and Duviri: The Duviri Paradox;
  - Void Storms: Rising Tide;
  - Cambion Drift: Heart of Deimos;
  - Zariman: Angels of the Zariman.
  
  Each shows as Unlocked, Locked or Not confirmed. Other activities show no badge (no requirement tracked).
- **Spoilers:** the Archon Hunt is hidden (boss and missions) while the roadmap hides spoilers. Requirement names that the spoiler setting hides are replaced.
- **"Relevant now"** uses fixed rules:
  - order: alerts and events, Baro (here, or arriving within 3 days), Archon Hunt, Circuit, Teshin's Steel Path offer (only when Steel Path is confirmed), Sortie, Nightwave, then a fissure summary (Steel Path fissures when unlocked);
  - activities confirmed locked are left out of the list but still shown in their sections.
- **Stored copy:**
  - The last good copy is stored in SQLite (`worldstate.snapshot`), served after a restart, and kept when an update fails, with the error shown.
  - A 429 starts a backoff from `Retry-After`.
  - Manual "Check now" is limited to once a minute.

### What exists

- **API:** `GET /api/world-state` and `POST /api/world-state/refresh` (6/min, 1-minute spacing; 429 with `Retry-After`).
- **World State page** (`/world-state`):
  - "Relevant now" with kind badges and time left, plus a data card (freshness, stale warning, Check now, attribution, unavailable sections);
  - Void Fissures with Normal, Steel Path and Void Storm tabs (Steel Path first when unlocked);
  - Sortie, Archon Hunt, The Circuit, Steel Path Honors, Baro Ki'Teer, alerts/events/invasions, Nightwave and open-world cycles.
  
  Countdowns update every 15 s.
- **Overview:** a Live activities panel (top four highlights) replaces the placeholder in both the connected and connect-account views. The connect-account panel group is now titled "At a glance".

### Tests

- Server, 257 tests (23 new):
  - engine: sections, ended entries, node naming, spoiler hiding, malformed documents, cycle projection and limits, access labels, highlight order and locked activities;
  - source: fixed URL, errors and 429;
  - service and routes: two-minute cache, failure fallback with stale flag, no copy, wrong format, restart from storage, old source data, refresh limit and backoff, access from the roadmap with the spoiler toggle.
- Client, 89 tests (6 new): formatting, the full page, stale warning, unavailable state, Check now spacing, and the Overview panel limit.

### Verification (2026-12-24)

- `npm run typecheck`, `npm run lint -w client`, `npm run build` and `npm test` pass.
- Live through the dev server:
  - the source data was 1 h 47 min old;
  - two alerts (Gift From The Lotus), Baro arriving at Kronia Relay, Circuit choices, Teshin's Rifle Riven Mod (Steel Path confirmed for the connected account), Sortie (The War Within inferred), Nightwave, and cycles projected forward.
- `npm run smoke`: 113/113 passed with no console errors and no live account requests.
  - New section 16 checks the page, 375px and 320px layouts and the Overview panel.
  - The upcoming-page check now used Inventory (removed in Phase 9).

## Phase 9 — Advanced tools (implemented 2026-12-24)

### Evidence and honesty

- Warframe's public profile does not list what an account owns. The inventory therefore holds **only what you enter**.
- The page shows how many items the last profile sync lists with mastery XP, and says this is history, not ownership.
- Build basics mark a mod "In your inventory" only when you recorded it. Otherwise it shows "Not recorded", never "missing".

### Rules

- **Recipes** come from the WFCD game data already stored for the Codex (no new upstream requests).
  - WFCD lists each item's own recipe only. Part blueprints (a Warframe's Chassis, a weapon's Barrel) are ingredients to obtain; what they cost to build is not in the data.
  - Below the target, only equipment used as an ingredient (a weapon inside another weapon) is expanded. Resources that also have a blueprint, such as Orokin Cells (50,000 Alloy Plate, Nano Spores and 25,000 Salvage in the data), stay ingredients; planning one on its own opens its recipe.
  - Generic part names from the data ("Chassis", "Blueprint") are shown with their item's name ("Excalibur Chassis").
  - Crafts round up by the recipe's output quantity; credits add up over the tree; foundry time is each step plus its slowest ingredient (parallel builds). Expansion stops at depth 6 and on loops.
  - Requirements combine all targets, compare with recorded quantities and list the three best drop sources by chance.
- **Build basics** (Warframes, rifles/bows/snipers/launchers, shotguns, pistols, melee) are fixed, general rules:
  - principles per kind, plus a line on whether the item's own critical or status chance (20% threshold) favours crit or status;
  - a curated core mod list. Only mods found in the game data are shown, with their max-rank effect from the data. When several entries share a name, the one for this class that is not a beginner variant, with the highest rank, is chosen.
  - Links to the Warframe Wiki pages on Mods, Damage and Forma. They are not tuned builds for the specific item.
- **Limits:** 2,000 inventory entries, 25 crafting targets, quantities 0–10,000,000 (0 removes), target counts 0–99.

### What exists

- **Database:** migration `20261224141346_inventory` adds `inventory_items` and `craft_targets` (local, manual data only).
- **API:**
  - `GET /api/inventory` and `PUT /api/inventory/items`;
  - `GET`/`PUT /api/inventory/crafting`;
  - `GET /api/inventory/build-guide?id=`.
  
  Writes need the game data (400 otherwise) and a known item (404 otherwise).
- **Inventory page** (`/inventory`), with Items and Crafting plan tabs (`?tab=crafting`):
  - Items: game data search to add, quantity editing, remove, the evidence note;
  - Crafting plan: search to add, per-target count and recipe tree, total credits, longest foundry time, combined ingredients with have/missing, sources and inline quantity editing, data caveats.
- **Codex item view:** "Track in inventory" and "Add to crafting plan" (craftable items only), which turn into links once added; a "Build basics" section for supported Warframes and weapons.
- The unused upcoming-module placeholder was removed; every route now has its page.

### Tests

- Server, 273 tests (16 new):
  - engines: nested recipes, credits and slowest path, resource recipes only as targets, part naming, output-quantity rounding, unknown items and loops, combined requirements, lenient parsing, guide kinds, mod choice, stat advice, guide assembly;
  - service and routes: manual tracking and removal with the profile note, validation, game data required, crafting plan totals and missing counts, unknown items and bad counts, build guide with owned marks and unsupported items.
- Client, 94 tests (5 new): adding, editing and removing items with the evidence note, game data required, crafting plan totals and ingredients, foundry time formatting, Codex build basics and adding to the plan.

### Verification (2026-12-24)

- `npm run typecheck`, `npm run lint -w client`, `npm run build` and `npm test` pass.
- The migration was applied to the dev database with `npm run db:deploy -w server` (additive: two new tables), after a copy of the database was saved outside the repository.
- Live game data: build guides for Excalibur, Braton, Strun, Lato and Skana list real mods and effects. Crafting plans for Excalibur, two Bratons and Forma were checked on a **copy** of the dev database, so nothing was added to your inventory or plan.
- `npm run smoke`: 119/119 passed with no console errors and no live account requests. New section 17 (read-only) checks both tabs, 375px and 320px layouts and Excalibur's build basics and Codex actions. The old upcoming-page check was removed.

## Phase 10 — Polish and deployment readiness (implemented 2026-12-24)

Nothing was deployed or pushed. "Deployment" here means a local production build and the documented requirements for any public hosting.

### Installable app (PWA)

- `vite-plugin-pwa` 2.0.0 (dev dependency; supports Vite 8; no existing package versions changed in the lockfile).
- **Manifest:** name, short name "Origin", standalone display, dark theme and background colours.
- **Icons:** 192/512 px, a maskable 512 px icon and a 180 px Apple touch icon. They are rendered from `client/pwa-assets/*.svg` by `npm run icons` through a local headless Chrome; no new image dependency.
- **Service worker** (production builds only; registered from code):
  - precaches the built app: pages, scripts, styles, icons and Latin font subsets (72 files, about 1.2 MB);
  - client routes fall back to `index.html`, except `/api`;
  - **API answers are never cached**: they carry personal and time-sensitive data, and offline the app shows its existing "API offline" and error states;
  - updates prompt "Reload" instead of reloading on their own, and are checked hourly.
- `npm start` serves the production build on port 4173 (`vite preview`, proxying `/api`) and the compiled API. The server's `prestart` applies migrations.

### Backups

- `GET /api/backup` and `POST /api/backup/restore` (text body, 2 MB, rate-limited).
  - A versioned JSON file of what you entered: manual progress, goals and spoiler setting, sync and market preferences, watchlist, inventory, crafting plan.
  - No account ID, snapshots or downloaded data.
  - A restore validates against the same rules as manual entry (statuses per kind, limits, no duplicates, strict fields) and replaces those kinds of data in one transaction. An invalid file changes nothing and its problems are listed.
- Settings has a **Backup** card (download, restore with confirmation). It replaces the stale "Preferences" placeholder. The storage description now lists every table group and both browser keys.
- `npm run db:backup -w server` takes a full SQLite copy with the online backup API into `server/prisma/backups/` (ignored by Git; keeps 10).

### Security hardening and review

- The full review is in [security-review.md](security-review.md); running and installing are in [deployment.md](deployment.md); there is a new `README.md`.
- **Fixed:** web pages on other sites could send `text/plain` POSTs (profile import, backup restore) to the local API without a CORS preflight.
  - The server now refuses writes whose `Origin` is not the app.
  - It also answers only `Host: localhost/127.0.0.1/[::1]`, which blocks DNS rebinding.
  - `PREVIEW_URL` (default `http://localhost:4173`) joins `CLIENT_URL` as an allowed origin.
- The manual-progress status lists are now defined once (`MANUAL_STATUSES`) and shared by the API and the backup validation.

### Tests

- Server, 280 tests (7 new):
  - backup: export without the account, round trip with replace semantics and preference reset, invalid files leaving data unchanged;
  - local-only: host check, cross-site writes refused including `text/plain`, allowed origins, loopback expansion.
- Client, 99 tests (5 new): backup download name, restore with confirmation and summary, refused restore with issues, size limit, file naming.
- `npm run smoke` section 18 (read-only): backup card, `no-store` on the export, and a cross-site restore refused through the dev proxy.
- New `npm run smoke:pwa` against a production build: manifest, icons, touch icon, service worker control, caches without `/api`, offline deep link with "API offline", recovery, and 375 px overflow.

### Verification (2026-12-24)

- `npm run typecheck`, `npm run lint -w client`, `npm run build` and `npm test` pass.
- `npm run smoke`: 122/122 passed with no console errors and no live account requests.
- `npm run smoke:pwa` against `vite preview`: 8/8 passed with no console errors.
- The compiled server (`node server/dist/index.js`) was checked on a **copy** of the dev database:
  - health worked;
  - the backup export round-tripped through restore;
  - a foreign `Host` and a foreign `Origin` were refused with 403.

## Known gaps

- World state is PC only and depends on WarframeStat.us, which can lag behind the game; Arbitrations are not available from it.
- warframe.market's API terms and current rate limits could not be read automatically (see Phase 7). Closed-order history depends on the older v1 statistics endpoint.
- The live profile lookup works for a PC account connected through the app (connected 2026-12-19; launch syncs succeed). Console platforms are not supported, and the endpoint remains undocumented.
- The objective catalog is small and curated, and the score weights are unvalidated proposals. Quest progress is manual or inferred, never read from the profile.
- Item names and families fall back to identifier inference when game data has not been downloaded or an item is not in WFCD. Syndicate names come from a curated map plus, once game data is updated, the WFCD reference table.
- Mastery ranks above 30 and the Steel Path tier mapping are unverified (see Phase 4); per-node mastery values are not in the game data, so total mastery is only shown as a lower bound.
- WFCD relic reward rarity labels are shown as published; some refinements list rarities that do not match their chances.
- Crafting plans cannot show what Warframe and weapon parts cost to build (not in WFCD), and build basics are general rules, not item-specific builds. The inventory is manual only.
- Public hosting is not designed: it needs authentication, per-user isolation, HTTPS and the other items in [security-review.md](security-review.md). The local production build (`npm start`) handles client routes through `vite preview` and the service worker.
- `npm audit` reports advisories in the Prisma CLI and the PWA build tooling (build and migration time only). The suggested fixes downgrade major versions and were not applied; see the security review.
- Phones cannot install the app while the server listens on loopback only.
- TypeScript differs per workspace: client 6.0.3, server and shared 7.0.2. Align deliberately later.
