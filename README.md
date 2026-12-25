<div align="center">

<img src="docs/images/banner.webp" alt="Origin Companion — Tenno Navigation System" width="100%" />

<br />

**What to do next in Warframe, why it matters, and how to get there.**<br />
A local-first progression companion built on fixed, testable rules. No AI, no automation, no passwords.

<br />

![React](https://img.shields.io/badge/React_19-0B0E14?style=flat-square&logo=react&logoColor=55D6E8)
![TypeScript](https://img.shields.io/badge/TypeScript-0B0E14?style=flat-square&logo=typescript&logoColor=55D6E8)
![Vite](https://img.shields.io/badge/Vite_8-0B0E14?style=flat-square&logo=vite&logoColor=C9A86A)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_v4-0B0E14?style=flat-square&logo=tailwindcss&logoColor=55D6E8)
![Express](https://img.shields.io/badge/Express_5-0B0E14?style=flat-square&logo=express&logoColor=E8E5DE)
![Prisma](https://img.shields.io/badge/Prisma_7-0B0E14?style=flat-square&logo=prisma&logoColor=E8E5DE)
![SQLite](https://img.shields.io/badge/SQLite-0B0E14?style=flat-square&logo=sqlite&logoColor=55D6E8)
![PWA](https://img.shields.io/badge/Installable_PWA-0B0E14?style=flat-square&logo=pwa&logoColor=C9A86A)
![Vitest](https://img.shields.io/badge/Vitest-0B0E14?style=flat-square&logo=vitest&logoColor=65D6A6)

[Features](#features) · [Screenshots](#screenshots) · [Quick start](#quick-start) · [How it works](#how-it-works) · [Privacy](#privacy-by-design) · [Docs](#documentation)

</div>

<br />

## Features

<table>
<tr>
<td width="50%" valign="top">

### Command Center
- **Overview**: your account at a glance, the next objective and live activities
- **Assistant**: a guided next step with *why*, *how* and *what it needs*
- **Session planner**: fits objectives into 30 min to 3 h, by focus (balanced, Platinum, mastery, power, story, relaxed)
- **Roadmap**: parallel tracks with prerequisites, goals and spoiler protection

</td>
<td width="50%" valign="top">

### Progression
- **Profile**: built from your public profile or an imported profile file
- **Mastery**: item mastery evidence, kept separate from current ownership
- **Star Chart**: normal and Steel Path nodes, junctions and quests
- Unknown is never shown as incomplete, and your manual corrections survive every sync

</td>
</tr>
<tr>
<td width="50%" valign="top">

### Knowledge & Tools
- **Codex**: 10,000+ searchable entries from community game data, with drops, recipes and sources
- **Market**: warframe.market orders, price history, watchlist and farm-or-buy estimates
- **World State**: fissures, sorties, Archon Hunt, Nightwave, Baro, Circuit and open-world cycles
- **Inventory**: items you track, a crafting planner and general build basics

</td>
<td width="50%" valign="top">

### Built to be trusted
- Every recommendation shows its score drivers and sources
- Estimates are ranges, never promises of Platinum per hour
- Stale data is labelled, and the last good copy is kept when a source fails
- An installable app that opens offline, plus backup and restore of everything you entered

</td>
</tr>
</table>

## Screenshots

<sub>All screenshots use a synthetic sample profile ("SampleTenno"), not a real account.</sub>

<table>
<tr>
<td width="50%"><img src="docs/images/overview.webp" alt="Overview with account summary, next objective and session plan" /><br /><sub><b>Overview</b>: account summary, next objective and session plan</sub></td>
<td width="50%"><img src="docs/images/assistant.webp" alt="Assistant explaining the next step and planning a one-hour session" /><br /><sub><b>Assistant</b>: why and how, plus a time-boxed session plan</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/images/roadmap.webp" alt="Roadmap with ranked objectives, goals and spoiler protection" /><br /><sub><b>Roadmap</b>: ranked objectives with transparent scores</sub></td>
<td width="50%"><img src="docs/images/world-state.webp" alt="World State listing relevant live activities with time left" /><br /><sub><b>World State</b>: what is relevant right now, with freshness</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/images/star-chart.webp" alt="Star Chart progress per planet, normal and Steel Path" /><br /><sub><b>Star Chart</b>: node and junction progress per region</sub></td>
<td width="50%"><img src="docs/images/codex-build.webp" alt="Codex entry with build basics and core mods" /><br /><sub><b>Codex</b>: build basics drawn from the game data</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/images/crafting.webp" alt="Crafting plan with credits, foundry time and ingredients" /><br /><sub><b>Crafting plan</b>: credits, foundry time and what is still missing</sub></td>
<td width="50%" align="center">
<img src="docs/images/mobile-overview.webp" alt="Overview on a phone" width="45%" />
&nbsp;
<img src="docs/images/mobile-assistant.webp" alt="Assistant on a phone" width="45%" />
<br /><sub><b>Mobile</b>: bottom navigation, responsive down to 320 px</sub>
</td>
</tr>
</table>

## Quick start

> Requires **Node.js 22.12+** (or 24 LTS) and npm. Commands are shown for PowerShell; they work the same in other shells.

```powershell
git clone https://github.com/Haniel023/Origin-Companion-App.git
cd Origin-Companion-App
npm install
npm run dev
```

Open **http://localhost:5173**, then:

1. **Connect your account** with your account ID, or **import a profile file**. You never enter a password.
2. Open the **Codex** once to download the game data (about 23 MB, stored locally).
3. Pick your goals on the **Roadmap** and let the **Assistant** plan your next session.

For a production build you can install as an app, run `npm run build` and then `npm start` (served on http://localhost:4173). See [docs/deployment.md](docs/deployment.md).

<details>
<summary><b>All commands</b></summary>

<br />

| Command | What it does |
| --- | --- |
| `npm run dev` | Client (5173) and API (127.0.0.1:3001) in development mode |
| `npm run build` | Production build of client and server |
| `npm start` | Serve the production build locally (applies migrations first) |
| `npm run typecheck` | TypeScript across all workspaces |
| `npm run lint -w client` | ESLint for the client |
| `npm test` | Server and client unit and API tests (Vitest, Supertest, Testing Library) |
| `npm run smoke` | Responsive and accessibility checks in a headless browser at 320–1920 px |
| `npm run smoke:pwa` | Installable-app checks: manifest, service worker, offline start |
| `npm run db:backup -w server` | Copy the local database |
| `npm run icons` | Regenerate the app icons from their SVG sources |

</details>

## How it works

```mermaid
flowchart LR
    subgraph browser["Browser · installable PWA"]
        UI["React 19 + TanStack Query<br/>Zustand for UI preferences"]
    end
    subgraph api["Express API · 127.0.0.1 only"]
        R["Routes<br/>Zod validation"] --> S["Services"]
        S --> E["Deterministic engines<br/>roadmap · planner · market · crafting"]
        S --> DB[("SQLite<br/>Prisma 7")]
        S --> A["Replaceable adapters<br/>timeouts · caching · backoff"]
    end
    UI -- "/api" --> R
    A --> P["Warframe public profile"]
    A --> G["WFCD game data"]
    A --> M["warframe.market"]
    A --> W["WarframeStat.us"]
```

- **A modular monolith in npm workspaces:** `client` (React, Vite, Tailwind v4, shadcn/ui), `server` (Express 5, Prisma, SQLite) and `shared` (types).
- **Recommendations are pure functions.** Each objective's prerequisites are evaluated as *met*, *unmet* or *unknown*. Blocked objectives suggest what to verify. Actionable ones are ranked by impact, readiness, goal relevance, urgency and ease, with stable tie-breaking and visible score drivers.
- **Evidence is labelled:** *confirmed* (from your profile), *inferred*, *manual* or *unknown*, always with its source and timestamp.
- **Every external input is validated at the boundary** with Zod. Each data source sits behind an adapter that can be swapped out.

## Privacy by design

|  |  |
| --- | --- |
| 🔒 **No credentials** | Never asks for passwords, session cookies or tokens |
| 💻 **Local-first** | Your data lives in a SQLite file on your computer |
| 📡 **Minimal sharing** | Only your account ID is sent to Warframe, and only when a live lookup runs |
| 🛡️ **Local-only API** | Bound to loopback; refuses changes sent by other websites and blocks DNS rebinding |
| 📦 **Portable backups** | Backup files contain what you entered, never your account ID |
| 🚫 **No automation** | Never plays the game, places orders or trades for you |

The app is built for personal use and is **not ready to be hosted publicly**. [docs/security-review.md](docs/security-review.md) lists what that would take.

## Documentation

| Document | Contents |
| --- | --- |
| [docs/progress.md](docs/progress.md) | Milestones, decisions, verification results and known gaps |
| [docs/deployment.md](docs/deployment.md) | Running, installing the PWA and backups |
| [docs/security-review.md](docs/security-review.md) | Security and privacy review, and the checklist for public hosting |

## Data sources and credits

- Game data: [WFCD warframe-items](https://github.com/WFCD/warframe-items) and [warframe-worldstate-data](https://github.com/WFCD/warframe-worldstate-data) (MIT)
- Market prices: [warframe.market](https://warframe.market) API, subject to [its rules](https://docs.warframe.market/docs/rules/overview/)
- World state: [WarframeStat.us](https://docs.warframestat.us) by the Warframe Community Developers
- Fonts: [Inter](https://rsms.me/inter/) and [Rajdhani](https://fonts.google.com/specimen/Rajdhani) via Fontsource; icons by [Lucide](https://lucide.dev)

<br />

<div align="center">
<sub>
Origin Companion is an unofficial fan project and is not affiliated with or endorsed by Digital Extremes.<br />
Warframe and all related names and content are trademarks of Digital Extremes Ltd.
</sub>
</div>
