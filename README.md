# Origin Companion

A personal Warframe companion that answers what to do next, why, how, what it needs, and whether to farm or buy. It uses fixed, testable rules (no AI), runs on your own computer, and never automates gameplay or trading.

## Modules

- **Overview** and **Assistant**: the next objective, a session plan that fits your time, and live activities.
- **Roadmap**: parallel progression tracks with prerequisites, goals and spoiler protection.
- **Profile**, **Mastery** and **Star Chart**: built from your public profile, a profile file you import, or what you mark by hand. Unknown is never shown as incomplete.
- **Codex**: searchable game data from WFCD, with drops, recipes, sources and build basics.
- **Market**: warframe.market orders, price history, watchlist and farm-or-buy estimates with their uncertainty.
- **World State**: fissures, sorties, Archon Hunt, Nightwave, Baro, Steel Path, cycles and the Circuit, with stale-data warnings.
- **Inventory**: what you record yourself, plus a crafting planner.
- **Settings**: account connection, sync cooldown, backups and what is stored where.

## Quick start

```powershell
npm install
npm run dev
```

Open http://localhost:5173. See [docs/deployment.md](docs/deployment.md) for production builds, installing the app and backups.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Client and API in development mode |
| `npm run build` / `npm start` | Production build, then serve it locally |
| `npm run typecheck` | TypeScript across all workspaces |
| `npm run lint -w client` | ESLint for the client |
| `npm test` | Server and client unit and API tests |
| `npm run smoke` | Browser checks against `npm run dev` (needs Chrome or Edge) |
| `npm run smoke:pwa` | Installable-app checks against a production build |
| `npm run db:backup -w server` | Copy the local database |

## Privacy

- Your data stays on your computer, in a local SQLite database.
- The app never asks for your password or session cookies.
- Only your account ID is sent to Warframe, and only when a live lookup runs.
- See [docs/security-review.md](docs/security-review.md). The app is not ready to be hosted publicly.

## Data sources

- Game data: [WFCD warframe-items](https://github.com/WFCD/warframe-items) (MIT).
- Prices: [warframe.market](https://warframe.market) API, subject to its rules.
- World state: [WarframeStat.us](https://docs.warframestat.us).
- Warframe and its content belong to Digital Extremes. This is an unofficial fan project.

Status, decisions and known gaps: [docs/progress.md](docs/progress.md).
