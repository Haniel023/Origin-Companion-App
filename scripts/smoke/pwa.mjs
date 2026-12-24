// Checks the installable app (PWA) in a production build.
//
//   npm run build
//   npm run dev:server                  (or the full "npm run dev")
//   npm run preview -w client           (serves the build on http://localhost:4173)
//   npm run smoke:pwa
//
// Verifies the manifest and icons, that the service worker takes control, that only the
// app itself is cached (no /api answers), and that the app still opens offline and says so.
// SMOKE_BASE overrides the preview URL. Live account requests are answered by the harness.
import { fileURLToPath } from "node:url";

import { findBrowser, sleep, start } from "./harness.mjs";

const BASE = process.env.SMOKE_BASE || "http://localhost:4173";

try {
  const response = await fetch(`${BASE}/manifest.webmanifest`);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
} catch (error) {
  console.error(`No production build is served at ${BASE} (${error.message}). Run "npm run build" and "npm run preview -w client" first.`);
  process.exit(2);
}

const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });
const b = await start(findBrowser(), fileURLToPath(new URL("./output", import.meta.url)), 9335);
const { send, evaluate, waitFor, viewport, consoleIssues } = b;

const open = async (path) => {
  await send("Page.navigate", { url: BASE + path });
  return waitFor("document.readyState === 'complete' && !!document.querySelector('main h1')", 15000);
};

try {
  await viewport(1280, 900);
  await send("Network.enable");

  // 1. Manifest and icons.
  await open("/");
  const manifestHref = await evaluate("document.querySelector('link[rel=manifest]')?.getAttribute('href')");
  const manifest = await (await fetch(new URL(manifestHref ?? "/manifest.webmanifest", BASE))).json();
  check(
    "Manifest: name, standalone display, dark theme colours and start URL",
    manifest.name === "ORIGIN COMPANION" && manifest.display === "standalone" && manifest.theme_color === "#0B0E14" && manifest.start_url === "/",
    JSON.stringify({ manifestHref, name: manifest.name, display: manifest.display })
  );
  const icons = await Promise.all(
    manifest.icons.map(async (icon) => {
      const response = await fetch(new URL(icon.src, BASE));
      return { ...icon, ok: response.ok && response.headers.get("content-type") === "image/png" };
    })
  );
  check(
    "Manifest icons: 192 and 512 px plus a maskable icon, all served as PNG",
    icons.every((icon) => icon.ok) && icons.some((icon) => icon.sizes === "192x192") && icons.some((icon) => icon.sizes === "512x512" && icon.purpose === "maskable"),
    JSON.stringify(icons.map(({ src, ok }) => ({ src, ok })))
  );
  const touchIcon = await evaluate("document.querySelector('link[rel=apple-touch-icon]')?.getAttribute('href')");
  check("Apple touch icon is linked and served", touchIcon && (await fetch(new URL(touchIcon, BASE))).ok, touchIcon);

  // 2. Service worker takes control (after one reload on first visit).
  const registered = await waitFor("navigator.serviceWorker.ready.then((r) => !!r.active)", 20000);
  await open("/");
  const controlled = await waitFor("!!navigator.serviceWorker.controller", 10000);
  check("Service worker installs and controls the page", registered && controlled, JSON.stringify({ registered, controlled }));

  // 3. Use the app online, then make sure no API answer was cached.
  await open("/settings");
  await waitFor("[...document.querySelectorAll('main h2')].some((h) => h.textContent === 'Backup')", 10000);
  const cached = await evaluate(`(async () => {
    const urls = [];
    for (const name of await caches.keys()) {
      for (const request of await (await caches.open(name)).keys()) urls.push(new URL(request.url).pathname);
    }
    return urls;
  })()`);
  check(
    "Caches hold the app only: the page, scripts, styles, fonts and icons, never /api answers",
    cached.length > 10 && cached.includes("/index.html") && !cached.some((path) => path.startsWith("/api/")),
    `${cached.length} entries; api: ${cached.filter((path) => path.startsWith("/api/")).join(", ") || "none"}`
  );

  // 4. Offline: the app still opens on any route and reports the server as unreachable.
  await send("Network.emulateNetworkConditions", { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  const offlineOpened = await open("/inventory");
  const offlineState = await waitFor("/offline|unreachable|can't reach|cannot reach|not reachable/i.test(document.querySelector('header')?.textContent || '')", 20000);
  const offline = await evaluate("({ h1: document.querySelector('main h1')?.textContent, header: document.querySelector('header [role=status]')?.textContent })");
  check("Offline: a deep link still opens from the cache and the header shows the API as offline", offlineOpened && offlineState && offline.h1 === "Inventory", JSON.stringify(offline));
  await b.shot("pwa-offline-inventory");
  await send("Network.emulateNetworkConditions", { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await sleep(300);

  // 5. Back online, live data returns without a reload of the service worker.
  await open("/");
  const online = await waitFor("/online/i.test(document.querySelector('header [role=status]')?.textContent || '')", 15000);
  check("Back online: the API status recovers", online);

  // 6. Phone width: the install surfaces do not cause overflow.
  await viewport(375, 800);
  await sleep(600);
  const overflow = await evaluate("document.documentElement.scrollWidth - innerWidth");
  check("Production build at 375px: no horizontal overflow", overflow <= 0, `overflow=${overflow}px`);
} catch (error) {
  check("PWA script ran to completion", false, String((error && error.stack) || error));
} finally {
  // Leave no service worker or cache behind in the throwaway browser profile.
  try {
    await evaluate("Promise.all([navigator.serviceWorker.getRegistrations().then((rs) => Promise.all(rs.map((r) => r.unregister()))), caches.keys().then((ks) => Promise.all(ks.map((k) => caches.delete(k))))])");
  } catch {}
  b.stop();
}

const failed = results.filter((result) => !result.ok);
for (const result of results) console.log(`${result.ok ? "PASS" : "FAIL"}  ${result.name}${result.ok ? "" : "  -> " + result.detail}`);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
const issues = consoleIssues.filter((issue) => !/ERR_INTERNET_DISCONNECTED|Failed to fetch|net::ERR/i.test(issue));
console.log(`Console errors/warnings (offline network errors excluded): ${issues.length}`);
for (const issue of [...new Set(issues)]) console.log("  " + issue);
console.log(`Live account requests answered by the harness (never sent upstream): ${b.blockedRequests.length}`);
process.exit(failed.length ? 1 : 0);
