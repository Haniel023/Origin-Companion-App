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

- **Minimal routing ahead of Phase 1.4.** Active navigation needs the URL, so React Router (already installed) is used with a single layout route: `/` renders the design preview and every other path renders `ModulePlaceholderPage`. That page shows the module's name and purpose, or "Page not found". Phase 1.4 replaces this with real module routes, a 404 page and a dev-only design preview route.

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

## Known gaps (scheduled)

- No JSON error handler on the server: malformed JSON bodies return Express's HTML error page with a stack trace in development (Phase 1.6).
- No automated tests yet (Vitest/Supertest in Phase 1.6).
- The client bundle is about 522 kB (over Vite's 500 kB warning) after adding React Router. Route-level code splitting arrives with real pages in Phase 1.4.
- TypeScript differs per workspace: client 6.0.3, server and shared 7.0.2. Align deliberately later.
- Consider importing from `react-router` instead of `react-router-dom` (v7 recommendation) when routing is expanded in Phase 1.4.
