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

## Known gaps (scheduled)

- Production hosting must serve `index.html` for client routes (history fallback) when deployment is designed.
- TypeScript differs per workspace: client 6.0.3, server and shared 7.0.2. Align deliberately later.
