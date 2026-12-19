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

## Known gaps (scheduled)

- No JSON error handler on the server: malformed JSON bodies return Express's HTML error page with a stack trace in development (Phase 1.6).
- No automated tests in the repository yet (Vitest/Supertest in Phase 1.6). The browser smoke scripts used so far are not committed.
- Production hosting must serve `index.html` for client routes (history fallback) when deployment is designed.
- TypeScript differs per workspace: client 6.0.3, server and shared 7.0.2. Align deliberately later.
