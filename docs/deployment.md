# Running, installing and backing up

Commands run from the repository root in PowerShell. Node 22.12+ or 24 LTS.

## First setup

```powershell
npm install
Copy-Item server\.env.example server\.env   # optional: every value has a safe default
```

`npm install` generates the Prisma client. The database file is created and migrated on the first `npm run dev` or `npm start`.

## Development

```powershell
npm run dev          # client on http://localhost:5173, API on http://127.0.0.1:3001
```

The service worker is off in development.

## Production build on this computer

```powershell
npm run build
npm start            # applies migrations, then serves the build on http://localhost:4173 and the API on 127.0.0.1:3001
```

- `npm start` runs `vite preview` for the client (it proxies `/api` to the server) and `node server/dist/index.js` for the API.
- Set `NODE_ENV=production` in `server\.env` for production behaviour.
- Ports are strict: stop `npm run dev` first if it uses 3001.
- `PREVIEW_URL` in `server\.env` must match the address you open, so the server accepts changes from it.

## Installing the app

In a production build the app is a PWA:

- Chrome or Edge on this computer: open http://localhost:4173 and choose **Install** in the address bar.
- Installed, it opens in its own window and starts without a connection. Live data still needs the server running.
- When a new build is served, a "new version is ready" notice offers **Reload**. The app never reloads on its own.

Phones cannot install it yet. The server only listens on this computer, and installing from another device needs HTTPS. Exposing the server on your network or the internet needs the work listed in [security-review.md](security-review.md).

Check the PWA behaviour (manifest, icons, service worker, offline start, no cached API answers):

```powershell
npm run build
npm run dev:server                 # or npm start
npm run preview -w client          # if not using npm start
npm run smoke:pwa
```

Regenerate the icons after editing `client/pwa-assets/*.svg` with `npm run icons`; it needs a local Chrome or Edge.

## Backups

**What you entered** (manual progress, goals, preferences, watchlist, inventory, crafting plan):

- Settings → Backup → **Download backup** saves a JSON file.
- **Restore from file…** replaces those same kinds of data after you confirm. An invalid file changes nothing.
- The file contains no account ID or profile data, so you can keep it anywhere.

**Everything, including the connected account and snapshots:**

```powershell
npm run db:backup -w server     # copies the database to server\prisma\backups\ (keeps the newest 10)
```

- The copy is safe to take while the app runs.
- To restore, stop the app and copy a backup over `server\prisma\origin-companion.db`.
- These files contain your account ID: keep them private. Git ignores them.
