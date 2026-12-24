// Responsive and accessibility smoke test for the running dev app.
//
//   npm run dev        (in another terminal)
//   npm run smoke
//
// Drives a headless Chrome/Edge over the DevTools Protocol at 320–1920px,
// checks navigation, keyboard access, routes, error states and console
// output, and saves screenshots to scripts/smoke/output (gitignored).
// SMOKE_BASE overrides the app URL (default http://localhost:5173).
//
// The account flow (section 10) imports a synthetic profile file and then
// disconnects it. It runs only when no account is connected in the dev
// database, and it never performs a live Warframe lookup. The Codex checks
// (section 11) never start a game data download; with no data stored they
// check the empty state only. Live account requests (connect and sync) are
// answered by the harness, so a smoke run never reaches Warframe's servers.
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { BASE, findBrowser, sleep, start } from "./harness.mjs";

const chromePath = findBrowser();
const outDir = fileURLToPath(new URL("./output", import.meta.url));

try {
  const response = await fetch(`${BASE}/api/health`);
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
} catch (error) {
  console.error(`The app is not reachable at ${BASE} (${error.message}). Start it with "npm run dev" first.`);
  process.exit(2);
}
const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok: !!ok, detail });

const b = await start(chromePath, outDir);
const { send, evaluate, waitFor, viewport, go, shot, clickSel, consoleIssues, TAB, ENTER, ESC } = b;

const BOTTOM = 'nav[aria-label="Main navigation"]:not(#app-sidebar nav)';
const MORE_BTN = `${BOTTOM} li:last-child button`;
const sidebarWidth = `Math.round(document.getElementById('app-sidebar').getBoundingClientRect().width)`;

const layoutProbe = `(() => {
  const vw = window.innerWidth, de = document.documentElement;
  const sidebar = document.getElementById('app-sidebar');
  const bottom = document.querySelector(${JSON.stringify(BOTTOM)});
  const tabs = [...bottom.querySelectorAll('li > a, li > button')];
  const logoText = [...sidebar.querySelectorAll('p')].find(p => p.textContent === 'ORIGIN COMPANION');
  const sb = sidebar.getBoundingClientRect();
  return {
    scrollW: de.scrollWidth, overflowX: de.scrollWidth > vw,
    sidebarDisplay: getComputedStyle(sidebar).display, sidebarW: Math.round(sb.width),
    bottomDisplay: getComputedStyle(bottom).display,
    tabLabelsFit: tabs.every(t => { const s = t.querySelector('span'); return !s || s.scrollWidth <= t.clientWidth; }),
    minTabHeight: Math.min(...tabs.map(t => t.getBoundingClientRect().height)),
    logoFits: getComputedStyle(sidebar).display !== 'none' ? logoText.getBoundingClientRect().right <= sb.right - 8 : null,
    headerTitle: document.querySelector('header p.font-display')?.textContent,
    api: document.querySelector('header [role=status]')?.textContent,
    fnClasses: [...document.querySelectorAll('[class]')].filter(el => String(el.getAttribute('class')).includes('=>')).length,
  };
})()`;

try {
  await viewport(1280); await go("/");
  await evaluate("localStorage.clear()");

  // 1. Layout at each width (expanded sidebar).
  for (const w of [320, 375, 430, 768, 1024, 1280, 1920]) {
    await viewport(w, w < 768 ? 740 : 900);
    await go("/");
    const p = await evaluate(layoutProbe);
    const desktop = w >= 1024;
    check(`${w}px: no horizontal overflow`, !p.overflowX, `scrollWidth=${p.scrollW}`);
    check(`${w}px: ${desktop ? "sidebar shown, bottom nav hidden" : "bottom nav shown, sidebar hidden"}`,
      desktop ? p.sidebarDisplay === "flex" && p.bottomDisplay === "none" : p.sidebarDisplay === "none" && p.bottomDisplay !== "none",
      `sidebar=${p.sidebarDisplay} bottom=${p.bottomDisplay}`);
    if (!desktop) check(`${w}px: tab labels fit, tap targets >= 44px`, p.tabLabelsFit && p.minTabHeight >= 44, `minTabHeight=${p.minTabHeight}`);
    if (desktop) check(`${w}px: sidebar logo text fits`, p.logoFits, `sidebarW=${p.sidebarW}`);
    check(`${w}px: header shows Overview and live API status`, p.headerTitle === "Overview" && /API online/i.test(p.api), `${p.headerTitle} / ${p.api}`);
    check(`${w}px: no stringified function classes`, p.fnClasses === 0, `count=${p.fnClasses}`);
    await shot(`${w}-overview`);
  }

  // 2. Mobile More drawer.
  await viewport(375, 740); await go("/");
  await clickSel(MORE_BTN);
  let d = await evaluate(`({ dialog: !!document.querySelector('[role=dialog]'), title: document.querySelector('[role=dialog] h2')?.textContent, expanded: document.querySelector(${JSON.stringify(MORE_BTN)}).getAttribute('aria-expanded'), links: [...document.querySelectorAll('[role=dialog] a')].map(a => a.textContent) })`);
  check("More: drawer opens as a titled dialog, aria-expanded=true", d.dialog && d.title === "More modules" && d.expanded === "true", JSON.stringify(d));
  check("More: lists the 7 non-tab modules", d.links.length === 7, d.links.join(", "));
  await shot("375-more-open");
  await viewport(320, 640); await sleep(300);
  d = await evaluate(`(() => { const dlg = document.querySelector('[role=dialog]'); return { fits: dlg.scrollWidth <= dlg.clientWidth, h: Math.round(dlg.getBoundingClientRect().height), vh: innerHeight }; })()`);
  check("More: drawer fits at 320x640 without horizontal overflow", d.fits && d.h <= d.vh, JSON.stringify(d));
  await shot("320-more-open");
  await viewport(375, 740); await sleep(200);
  await clickSel('[role=dialog] a[href="/codex"]');
  await sleep(500);
  d = await evaluate(`({ path: location.pathname, dialog: !!document.querySelector('[role=dialog]'), focus: document.activeElement?.id, header: document.querySelector('header p.font-display')?.textContent, moreActive: document.querySelector(${JSON.stringify(MORE_BTN)}).className.includes('text-primary'), h1: document.querySelector('main h1')?.textContent, title: document.title })`);
  check("More: picking a module navigates and closes the drawer", d.path === "/codex" && !d.dialog, JSON.stringify(d));
  check("More: focus moves to main content after navigating", d.focus === "main-content", `activeElement=${d.focus}`);
  check("More: More tab shows active state on a More route", d.moreActive && d.header === "Codex" && d.h1 === "Codex", JSON.stringify(d));
  check("Document title follows route", d.title === "Codex · ORIGIN COMPANION", d.title);
  await shot("375-codex");

  await clickSel(MORE_BTN);
  await ESC(); await sleep(400);
  d = await evaluate(`({ dialog: !!document.querySelector('[role=dialog]'), focusText: document.activeElement?.textContent })`);
  check("More: Escape closes and returns focus to the More button", !d.dialog && d.focusText === "More", JSON.stringify(d));

  await clickSel(MORE_BTN);
  await evaluate("history.back()"); await sleep(600);
  d = await evaluate(`({ path: location.pathname, dialog: !!document.querySelector('[role=dialog]') })`);
  check("More: browser Back closes the drawer", !d.dialog, JSON.stringify(d));

  await clickSel(`${BOTTOM} a[href="/market"]`);
  d = await evaluate(`({ path: location.pathname, current: document.querySelector(${JSON.stringify(BOTTOM + " a[aria-current=page]")})?.textContent })`);
  check("Bottom tab: navigates and marks aria-current", d.path === "/market" && d.current === "Market", JSON.stringify(d));

  await clickSel(MORE_BTN);
  await viewport(1280, 900); await sleep(500);
  check("More: drawer closes when resized to desktop", !(await evaluate("!!document.querySelector('[role=dialog]')")));

  // 3. Desktop sidebar.
  await go("/");
  await clickSel('#app-sidebar button[aria-label="Collapse sidebar"]'); await sleep(300);
  d = await evaluate(`({ w: ${sidebarWidth}, stored: localStorage.getItem('origin-companion:ui'), expanded: document.querySelector('#app-sidebar button[aria-controls]')?.getAttribute('aria-expanded') })`);
  check("Sidebar: collapses to 72px with aria-expanded=false", d.w === 72 && d.expanded === "false", JSON.stringify(d));
  check("Sidebar: stores only the collapse flag", d.stored === '{"state":{"sidebarCollapsed":true},"version":1}', d.stored);
  await go("/roadmap");
  check("Sidebar: collapsed state survives a reload", (await evaluate(sidebarWidth)) === 72);
  d = await evaluate(`(() => { const a = document.querySelector('#app-sidebar a[aria-current=page]'); return { current: a?.textContent, bg: getComputedStyle(a).backgroundColor, justify: getComputedStyle(a).justifyContent, srOnly: a.querySelector('span').className.includes('sr-only'), fnClasses: [...document.querySelectorAll('[class]')].filter(el => String(el.getAttribute('class')).includes('=>')).length }; })()`);
  check("Sidebar (collapsed): active item highlighted and centred, label sr-only", d.current === "Roadmap" && d.bg !== "rgba(0, 0, 0, 0)" && d.justify === "center" && d.srOnly && d.fnClasses === 0, JSON.stringify(d));
  await evaluate(`document.querySelector('#app-sidebar a[href="/codex"]').focus()`); await sleep(500);
  d = await evaluate(`document.querySelector('[role=tooltip]')?.textContent`);
  check("Sidebar (collapsed): icon shows tooltip label on focus", d === "Codex", `tooltip=${d}`);
  await shot("1280-collapsed-tooltip");
  await clickSel('#app-sidebar button[aria-label="Expand sidebar"]');
  check("Sidebar: expands back to 256px", (await evaluate(sidebarWidth)) === 256);
  d = await evaluate(`(() => { const a = document.querySelector('#app-sidebar a[aria-current=page]'); return { current: a?.textContent, bg: getComputedStyle(a).backgroundColor }; })()`);
  check("Sidebar (expanded): active item highlighted", d.current === "Roadmap" && d.bg !== "rgba(0, 0, 0, 0)", JSON.stringify(d));
  await shot("1280-roadmap");

  // 4. Keyboard.
  await go("/");
  await TAB();
  d = await evaluate(`({ text: document.activeElement?.textContent, visible: document.activeElement?.getBoundingClientRect().width > 1 })`);
  check("Keyboard: first Tab reaches a visible skip link", d.text === "Skip to main content" && d.visible, JSON.stringify(d));
  await shot("1280-skip-link");
  await ENTER();
  d = await evaluate(`({ focus: document.activeElement?.id, hash: location.hash })`);
  check("Keyboard: skip link focuses main without changing the URL", d.focus === "main-content" && d.hash === "", JSON.stringify(d));
  await go("/");
  await TAB(); await TAB(); await TAB();
  d = await evaluate(`(() => { const el = document.activeElement; const cs = getComputedStyle(el); return { text: el.textContent, outline: cs.outlineStyle + ' ' + cs.outlineWidth }; })()`);
  check("Keyboard: sidebar links show a visible focus outline", d.outline === "solid 2px", JSON.stringify(d));
  await ENTER(); await sleep(300);
  check("Keyboard: Enter on a sidebar link navigates", (await evaluate("location.pathname")) !== "/", await evaluate("location.pathname"));

  // 5. Unknown route and deep link.
  await go("/does-not-exist");
  d = await evaluate(`({ header: document.querySelector('header p.font-display')?.textContent, h1: document.querySelector('main h1')?.textContent, path: document.querySelector('main .font-mono')?.textContent, title: document.title, current: document.querySelector('#app-sidebar a[aria-current=page]')?.textContent ?? null, home: !!document.querySelector('main a[href="/"]') })`);
  check("404: unknown route shows the not-found page in the shell", d.header === "Page not found" && d.h1 === "Page not found" && d.path === "/does-not-exist" && d.title === "Page not found · ORIGIN COMPANION" && d.current === null && d.home, JSON.stringify(d));
  await go("/star-chart");
  check("Deep link /star-chart highlights Star Chart", (await evaluate(`document.querySelector('#app-sidebar a[aria-current=page]')?.textContent`)) === "Star Chart");

  // 6. Malformed stored preferences.
  await evaluate(`localStorage.setItem('origin-companion:ui', '{"state":{"sidebarCollapsed":"yes"},"version":1}')`);
  await go("/");
  check("Malformed stored preference falls back to expanded", (await evaluate(sidebarWidth)) === 256);
  await evaluate(`localStorage.setItem('origin-companion:ui', 'not json')`);
  await go("/");
  check("Corrupt stored preference does not crash the app", await evaluate(`!!document.getElementById('app-sidebar')`));
  await evaluate("localStorage.clear()");


  // 9. Phase 1.4: every module route, Overview, Settings, dev route, focus, errors.
  await viewport(1280, 900);
  const modules = [["/", "Overview", "Command Center"], ["/assistant", "Assistant", "Command Center"], ["/roadmap", "Roadmap", "Command Center"], ["/profile", "Profile", "Progression"], ["/mastery", "Mastery", "Progression"], ["/star-chart", "Star Chart", "Progression"], ["/codex", "Codex", "Knowledge & Tools"], ["/market", "Market", "Knowledge & Tools"], ["/world-state", "World State", "Knowledge & Tools"], ["/inventory", "Inventory", "Knowledge & Tools"], ["/settings", "Settings", "System"]];
  for (const [path, label, group] of modules) {
    await go(path);
    await waitFor("!!document.querySelector('main h1')", 5000);
    d = await evaluate(`({ h1: document.querySelector('main h1')?.textContent, header: document.querySelector('header p.font-display')?.textContent, group: document.querySelector('header p.section-label')?.textContent, current: document.querySelector('#app-sidebar a[aria-current=page]')?.textContent, title: document.title, mainLabel: document.getElementById('main-content').getAttribute('aria-label') })`);
    check(`Route ${path}: page, header, active nav and title agree`, d.h1 === label && d.header === label && d.group === group && d.current === label && d.title === `${label} · ORIGIN COMPANION` && d.mainLabel === label, JSON.stringify(d));
  }

  const connectedAtStart = (await (await fetch(`${BASE}/api/account`)).json())?.data?.connected === true;
  await go("/");
  if (!connectedAtStart) {
    d = await evaluate(`({ heading: document.getElementById('connect-account-heading')?.textContent, badge: [...document.querySelectorAll('main [data-slot=badge]')].map(b => b.textContent), panels: [...document.querySelectorAll('main h3')].map(h => h.textContent) })`);
    check("Overview: connect-account state, no player data", d.heading === "Connect your Warframe account" && d.badge.includes("No account connected") && d.panels.join(",") === "Next objective,Session plan,Live activities,Sync status", JSON.stringify(d));
    await shot("1280-overview-connect");
    await clickSel('main a[href="/settings"]');
  } else {
    // An account is already connected in this database: check the connected Overview instead (no data is changed).
    const panel = await waitFor("[...document.querySelectorAll('main a')].some((a) => a.getAttribute('href')?.startsWith('/roadmap'))", 8000);
    d = await evaluate(`({ connectForm: !!document.getElementById('connect-account-heading'), headings: [...document.querySelectorAll('main h2, main h3')].map((h) => h.textContent) })`);
    check("Overview (connected): next objective and sync status, no connect form", panel && !d.connectForm && ["Next objective", "Session plan", "Sync status"].every((h) => d.headings.includes(h)), JSON.stringify(d));
    await shot("1280-overview-connected");
    await clickSel('#app-sidebar a[href="/settings"]');
  }
  await waitFor("location.pathname === '/settings' && !!document.getElementById('account')", 5000);
  d = await evaluate(`({ path: location.pathname, account: !!document.getElementById('account'), focus: document.activeElement?.id, devLink: !!document.querySelector('main a[href="/dev/design-system"]') })`);
  check("Overview: Account settings link opens Settings; focus moves to main", d.path === "/settings" && d.account && d.focus === "main-content", JSON.stringify(d));
  check("Settings: developer link shown in dev build", d.devLink);
  await clickSel('main a[href="/dev/design-system"]');
  await waitFor("location.pathname === '/dev/design-system' && !!document.querySelector('main h1')", 5000);
  d = await evaluate(`({ h1: document.querySelector('main h1')?.textContent, header: document.querySelector('header p.font-display')?.textContent, group: document.querySelector('header p.section-label')?.textContent, current: document.querySelector('#app-sidebar a[aria-current=page]')?.textContent ?? null })`);
  check("Dev route /dev/design-system renders the preview in the shell", d.h1 === "Design System" && d.header === "Design System" && d.group === "Development" && d.current === null, JSON.stringify(d));

  await go("/");
  await clickSel('#app-sidebar a[href="/market"]');
  await waitFor("location.pathname === '/market'", 5000);
  d = await evaluate("document.activeElement?.id");
  check("Sidebar navigation moves focus to the new page", d === "main-content", `activeElement=${d}`);

  await viewport(320, 640);
  for (const path of ["/", "/settings", "/codex", "/does-not-exist-with-a-very-long-address-segment-to-test-wrapping"]) {
    await go(path);
    d = await evaluate("({ w: document.documentElement.scrollWidth, vw: innerWidth })");
    check(`320px ${path.slice(0, 24)}: no horizontal overflow`, d.w <= d.vw, JSON.stringify(d));
  }
  await go("/"); await shot("320-overview-connect");
  await go("/settings"); await shot("320-settings");
  await viewport(1280, 900);

  // Route error boundary: fail the Assistant page chunk.
  await go("/");
  const errBefore = consoleIssues.length;
  const restoreChunk = await b.failRequests("*AssistantPage*");
  await clickSel('#app-sidebar a[href="/assistant"]');
  const shown = await waitFor("/failed to load/i.test(document.querySelector('main [role=alert]')?.textContent || '')", 8000);
  d = await evaluate(`({ alert: document.querySelector('main [role=alert] h3')?.textContent, sidebar: getComputedStyle(document.getElementById('app-sidebar')).display, header: document.querySelector('header p.font-display')?.textContent, retry: !!document.querySelector('main [role=alert] button') })`);
  check("Route error: failed page shows an error with retry inside the shell", shown && d.sidebar === "flex" && d.header === "Assistant" && d.retry, JSON.stringify(d));
  await shot("1280-route-error");
  await restoreChunk();
  consoleIssues.splice(errBefore); // React logs the caught error; expected here

  // 7. Reduced motion.
  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  await go("/");
  d = await evaluate(`getComputedStyle(document.querySelector('.animate-status-pulse')).animationIterationCount`);
  check("Reduced motion: pulse animation runs once", d === "1", `iteration-count=${d}`);
  await send("Emulation.setEmulatedMedia", { features: [] });

  // 8. API offline (health requests failed in the browser).
  const before = consoleIssues.length;
  const restoreHealth = await b.failRequests("*/api/health*");
  await send("Page.navigate", { url: BASE + "/dev/design-system" });
  const offline = await waitFor("/API offline/.test(document.querySelector('header [role=status]')?.textContent||'')", 10000);
  await waitFor("!!document.querySelector('main [role=alert] p')", 5000);
  d = await evaluate(`document.querySelector('main [role=alert] p')?.textContent`);
  check("API offline: header badge and real error message shown", offline && /Unable to reach the Origin Companion server/.test(d || ""), d);
  await shot("1280-api-offline");
  await restoreHealth();
  consoleIssues.splice(before); // expected network errors from the simulated outage

  // 10. Phase 2: account flow with a synthetic profile file (no live lookups).
  await viewport(1280, 900);
  const accountBefore = await (await fetch(`${BASE}/api/account`)).json();
  if (accountBefore?.data?.connected) {
    check("Account flow skipped: an account is already connected in this database", true);
  } else {
    const markButton = (text, scope = "main") => evaluate(`(() => {
      const button = [...document.querySelectorAll(${JSON.stringify(scope + " button")})].find((b) => b.textContent.trim() === ${JSON.stringify(text)});
      if (button) button.setAttribute("data-smoke", "target");
      return !!button;
    })()`);
    const clickButton = async (text, scope) => {
      await evaluate("document.querySelectorAll('[data-smoke]').forEach((e) => e.removeAttribute('data-smoke'))");
      if (!(await markButton(text, scope))) throw new Error("button not found: " + text);
      await clickSel("[data-smoke=target]");
    };

    await go("/");
    await waitFor("!!document.querySelector('main input[autocomplete=off]')", 5000);
    await clickSel("main input[autocomplete=off]");
    await send("Input.insertText", { text: "12345" });
    await clickButton("Connect account");
    d = await evaluate(`document.querySelector('main input[autocomplete=off]').getAttribute('aria-invalid') + '|' + (document.querySelector('main form p.text-destructive')?.textContent || '')`);
    check("Connect: malformed account ID rejected locally", d.startsWith("true|Account IDs have 24 characters"), d);

    const profileFile = join(outDir, "smoke-profile.json");
    writeFileSync(profileFile, JSON.stringify({
      Results: [{
        DisplayName: "SmokeTenno",
        PlayerLevel: 14,
        LoadOutInventory: { XPInfo: [{ ItemType: "/Lotus/Powersuits/Excalibur/Excalibur", XP: 900000 }] },
        Missions: [{ Tag: "SolNode27", Completes: 2 }],
        Affiliations: [{ Tag: "CetusSyndicate", Standing: 1000, Title: 1 }],
        PlayerSkills: { LPS_PILOTING: 3 },
      }],
      Stats: { MissionsCompleted: 42 },
    }));

    await clickSel('main [role=tab][id$="trigger-import"]');
    await waitFor("!!document.querySelector('main input[type=file]')", 3000);
    await send("DOM.enable");
    const fileInput = await send("Runtime.evaluate", { expression: "document.querySelector('main input[type=file]')" });
    await send("DOM.setFileInputFiles", { files: [profileFile], objectId: fileInput.result.objectId });
    await clickButton("Import profile");
    const connected = await waitFor("/Welcome back, SmokeTenno/.test(document.querySelector('main')?.textContent || '')", 8000);
    check("Import: synthetic profile file connects the account", connected);
    d = await evaluate("[...document.querySelectorAll('main .stat-value')].map((e) => e.textContent)");
    check("Overview: stats show known values, unknown values as —", d.includes("14") && d.includes("42") && d.includes("—"), JSON.stringify(d));
    const nextObjective = await waitFor("[...document.querySelectorAll('main a')].some((a) => a.getAttribute('href')?.startsWith('/roadmap?objective='))", 5000);
    check("Overview: next objective links to its roadmap details", nextObjective);
    await shot("1280-overview-connected");
    const roadmapData = (await (await fetch(`${BASE}/api/planner/roadmap`)).json())?.data;
    d = roadmapData?.objectives?.find((o) => o.id === "mastery-rank-trading")?.status;
    check("Roadmap: imported Mastery Rank completes the trading objective", d === "completed", String(d));

    await go("/profile");
    await waitFor("[...document.querySelectorAll('main h2')].some((h) => h.textContent === 'Snapshot history')", 5000);
    d = await evaluate("[...document.querySelectorAll('main h2')].map((h) => h.textContent)");
    const expected = ["Mastery evidence", "Mission records", "Intrinsics", "Syndicates", "Snapshot history", "Not in public profile data"];
    check("Profile: dashboard sections render", expected.every((h) => d.includes(h)), JSON.stringify(d));
    await shot("1280-profile");

    const gameData = (await (await fetch(`${BASE}/api/codex/status`)).json())?.data;
    if (gameData?.available) {
      await go("/mastery");
      await waitFor("!!document.querySelector('main ul[aria-label=\"Masterable items\"]')", 8000);
      await clickSel("main input[type=search]");
      await send("Input.insertText", { text: "Excalibur" });
      await sleep(300);
      d = await evaluate("[...document.querySelectorAll('main ul[aria-label=\"Masterable items\"] li')].map((li) => li.querySelector('a')?.textContent + '|' + li.querySelector('[data-slot=badge]')?.textContent).find((t) => t.startsWith('Excalibur|'))");
      check("Mastery: imported XP marks Excalibur mastered", d === "Excalibur|Mastered", String(d));
      await go("/star-chart");
      await waitFor("!!document.querySelector('main ul[aria-label^=Regions] details')", 8000);
      d = await evaluate("[...document.querySelectorAll('main ul[aria-label^=Regions] li details summary')].map((s) => s.textContent).find((t) => t.startsWith('Earth'))");
      check("Star Chart: imported mission record counts toward Earth", /^Earth\s*1 \/ \d+/.test(d ?? ""), String(d));
    }

    for (const path of ["/", "/profile", "/settings"]) {
      await viewport(320, 640);
      await go(path);
      d = await evaluate("document.documentElement.scrollWidth - window.innerWidth");
      check(`320px ${path} (connected): no horizontal overflow`, d <= 0, `overflow=${d}px`);
    }
    await shot("320-settings-connected");
    await viewport(1280, 900);

    await go("/settings");
    d = await evaluate("document.getElementById('account')?.textContent || ''");
    check("Settings: imported account has no ID and explains file updates", /Not in the imported file/.test(d) && /import a newer file/i.test(d), d.slice(0, 160));
    await clickButton("Disconnect account…");
    await waitFor("!!document.querySelector('[role=dialog]')", 3000);
    await clickButton("Delete local data", "[role=dialog]");
    const back = await waitFor("!!document.querySelector('#account input[autocomplete=off]')", 5000);
    const accountAfter = await (await fetch(`${BASE}/api/account`)).json();
    check("Disconnect: local data deleted and the connect form returns", back && accountAfter?.data?.connected === false, JSON.stringify(accountAfter?.data?.connected));
  }

  // 11. Phase 3: Codex search and item detail (read-only).
  await viewport(1280, 900);
  const codexStatus = (await (await fetch(`${BASE}/api/codex/status`)).json())?.data;
  await go("/codex");
  if (!codexStatus?.available) {
    await waitFor("!!document.querySelector('main h3')", 5000);
    d = await evaluate("({ title: [...document.querySelectorAll('main h3')].map((h) => h.textContent), download: [...document.querySelectorAll('main button')].some((b) => /Download game data|Downloading/.test(b.textContent)) })");
    check("Codex: empty state offers the game data download", d.download, JSON.stringify(d));
  } else {
    await waitFor("!!document.querySelector('main input[type=search]')", 5000);
    await clickSel("main input[type=search]");
    await send("Input.insertText", { text: "excalibur" });
    const listed = await waitFor("/excalibur/i.test(document.querySelector('main ul[aria-label=Results][aria-busy=false] a span span')?.textContent || '')", 8000);
    d = await evaluate("({ first: document.querySelector('main ul[aria-label=Results] a span span')?.textContent, url: location.search })");
    check("Codex: search lists matches and keeps the term in the URL", listed && /excalibur/i.test(d.first ?? "") && /q=excalibur/.test(d.url), JSON.stringify(d));
    await clickSel("main ul[aria-label=Results][aria-busy=false] a");
    const opened = await waitFor("!!document.getElementById('codex-item-title')", 8000);
    d = await evaluate("({ title: document.getElementById('codex-item-title')?.textContent, blocks: [...document.querySelectorAll('main article h3')].map((h) => h.textContent), source: /Source: WFCD/.test(document.querySelector('main article footer')?.textContent || '') })");
    check("Codex: item detail shows sections and its source", opened && /excalibur/i.test(d.title ?? "") && d.blocks.length >= 1 && d.source, JSON.stringify(d));
    await shot("1280-codex-item");

    await viewport(375, 800);
    await sleep(600); // let the sidebar width transition finish
    d = await evaluate("({ overflow: document.documentElement.scrollWidth - innerWidth, back: [...document.querySelectorAll('main button')].some((b) => b.textContent.includes('Back to results')), listHidden: getComputedStyle(document.querySelector('main section[aria-label=\"Search the Codex\"]')).display === 'none' })");
    check("Codex 375px: detail replaces the list, back button shown, no overflow", d.overflow <= 0 && d.back && d.listHidden, JSON.stringify(d));
    await shot("375-codex-item");
    await viewport(320, 640);
    d = await evaluate("document.documentElement.scrollWidth - innerWidth");
    check("Codex 320px: no horizontal overflow", d <= 0, `overflow=${d}px`);
    await viewport(1280, 900);
  }

  // 12. Phase 4: Mastery and Star Chart (read-only; no manual entries are written).
  await viewport(1280, 900);
  const progressionData = (await (await fetch(`${BASE}/api/codex/status`)).json())?.data;
  await go("/mastery");
  if (!progressionData?.available) {
    await waitFor("!!document.querySelector('main h3')", 5000);
    d = await evaluate("[...document.querySelectorAll('main h3')].map((h) => h.textContent)");
    check("Mastery: asks for game data first", d.includes("Game data needed"), JSON.stringify(d));
  } else {
    const listed = await waitFor("document.querySelectorAll('main ul[aria-label=\"Masterable items\"] li').length > 10", 8000);
    d = await evaluate("({ headings: [...document.querySelectorAll('main h2')].map((h) => h.textContent), count: document.querySelector('main p[aria-live]')?.textContent })");
    check("Mastery: checklist, categories and notes render", listed && ["Checklist", "By category", "How this is worked out"].every((h) => d.headings.includes(h)), JSON.stringify(d));
    await shot("1280-mastery");
    await viewport(320, 640);
    d = await evaluate("document.documentElement.scrollWidth - innerWidth");
    check("Mastery 320px: no horizontal overflow", d <= 0, `overflow=${d}px`);
    await viewport(1280, 900);

    await go("/star-chart");
    const regions = await waitFor("document.querySelectorAll('main ul[aria-label^=Regions] details').length > 5", 8000);
    await clickSel("main ul[aria-label^=Regions] details summary");
    await sleep(200);
    d = await evaluate("({ open: !!document.querySelector('main ul[aria-label^=Regions] details[open]'), nodes: document.querySelectorAll('main ul[aria-label^=Regions] details[open] ul li').length })");
    check("Star Chart: regions render and expand to their nodes", regions && d.open && d.nodes > 0, JSON.stringify(d));
    await evaluate("[...document.querySelectorAll('main [role=group] button')].find((b) => b.textContent === 'Steel Path')?.setAttribute('data-smoke', 'sp')");
    await clickSel("[data-smoke=sp]");
    d = await evaluate("({ pressed: document.querySelector('[data-smoke=sp]')?.getAttribute('aria-pressed'), notice: /Steel Path mapping is unverified/.test(document.querySelector('main').textContent) })");
    check("Star Chart: Steel Path mode is separate and flagged as unverified", d.pressed === "true" && d.notice, JSON.stringify(d));
    await shot("1280-star-chart");
    await viewport(320, 640);
    d = await evaluate("document.documentElement.scrollWidth - innerWidth");
    check("Star Chart 320px: no horizontal overflow (region open)", d <= 0, `overflow=${d}px`);
    await viewport(1280, 900);

    await clickSel("main [role=tab][id$=trigger-quests]");
    const quests = await waitFor("document.querySelectorAll('main ul[aria-label=Quests] li').length > 10", 8000);
    d = await evaluate("({ expanded: [...document.querySelectorAll('main ul[aria-label=Quests] button[aria-expanded]')].every((b) => b.getAttribute('aria-expanded') === 'false') })");
    check("Quests: list renders with descriptions hidden by default", quests && d.expanded, JSON.stringify(d));
    await shot("1280-quests");
  }

  // 13. Phase 5: Roadmap (read-only; no preferences or manual entries are written).
  await viewport(1280, 900);
  await go("/roadmap");
  const roadmapReady = await waitFor("!!document.querySelector('main ol[aria-label=\"Recommended objectives\"]')", 8000);
  d = await evaluate("({ headings: [...document.querySelectorAll('main h2')].map((h) => h.textContent), recommended: document.querySelectorAll('main ol[aria-label=\"Recommended objectives\"] > li').length, tracks: document.querySelectorAll('main ul[aria-label=Tracks] details').length, goals: document.querySelectorAll('main fieldset button[aria-pressed]').length })");
  check("Roadmap: recommendations, focus, verification, tracks and method render", roadmapReady && ["Recommended next", "Focus", "To verify", "Tracks", "How ranking works"].every((h) => d.headings.includes(h)) && d.recommended >= 1 && d.recommended <= 5 && d.tracks >= 5 && d.goals === 9, JSON.stringify(d));
  await clickSel("main ol[aria-label=\"Recommended objectives\"] > li button[aria-label^=Details]");
  const dialogOpen = await waitFor("!!document.querySelector('[role=dialog] h2')", 3000);
  d = await evaluate("({ title: document.querySelector('[role=dialog] h2')?.textContent, sections: [...document.querySelectorAll('[role=dialog] h3')].map((h) => h.textContent), url: location.search })");
  check("Roadmap: details dialog explains requirements and score", dialogOpen && ["Requirements", "Done when", "Score breakdown"].every((h) => d.sections.includes(h)) && d.url.startsWith("?objective="), JSON.stringify(d));
  await shot("1280-roadmap-dialog");
  await viewport(320, 640);
  await sleep(300);
  d = await evaluate("(() => { const r = document.querySelector('[role=dialog]').getBoundingClientRect(); return { left: r.left, right: r.right, vw: innerWidth }; })()");
  check("Roadmap 320px: dialog fits the viewport", d.left >= 0 && d.right <= d.vw, JSON.stringify(d));
  await ESC();
  const closed = await waitFor("!document.querySelector('[role=dialog]')", 3000);
  check("Roadmap: Escape closes the dialog and clears the URL", closed && !(await evaluate("location.search")).includes("objective"));
  await clickSel("main ul[aria-label=Tracks] details summary");
  await sleep(200);
  d = await evaluate("document.documentElement.scrollWidth - innerWidth");
  check("Roadmap 320px: no horizontal overflow (track open)", d <= 0, `overflow=${d}px`);
  await shot("320-roadmap");
  await viewport(1280, 900);

  // 14. Phase 6: Assistant and session planner (writes only the smoke browser's own local preference).
  await viewport(1280, 900);
  await go("/assistant");
  const assistantReady = await waitFor("!!document.querySelector('main ol[aria-label=\"Session steps\"]') || /Nothing to plan/.test(document.querySelector('main')?.textContent || '')", 8000);
  d = await evaluate("({ headings: [...document.querySelectorAll('main h2')].map((h) => h.textContent), groups: [...document.querySelectorAll('main [role=group]')].map((g) => g.querySelectorAll('button[aria-pressed]').length) })");
  check("Assistant: next step and session planner render with length and focus choices", assistantReady && ["Next step", "Session planner"].every((h) => d.headings.includes(h)) && d.groups.join(",") === "4,6", JSON.stringify(d));
  const pressOption = async (label) => {
    await evaluate(`[...document.querySelectorAll('main [role=group] button')].find((b) => b.textContent === ${JSON.stringify(label)})?.setAttribute('data-smoke', 'option')`);
    await clickSel("[data-smoke=option]");
    await evaluate("document.querySelectorAll('[data-smoke]').forEach((e) => e.removeAttribute('data-smoke'))");
  };
  await pressOption("30 min");
  await pressOption("Relaxed");
  await waitFor("document.querySelector('main [aria-busy]')?.getAttribute('aria-busy') === 'false'", 8000);
  d = await evaluate(`(() => {
    const minutes = (text) => { const h = /(\d+) h/.exec(text); const m = /(\d+) min/.exec(text); return (h ? +h[1] * 60 : 0) + (m ? +m[1] : 0); };
    const steps = [...document.querySelectorAll('main ol[aria-label="Session steps"] > li')].map((li) => minutes(li.querySelector('.stat-value')?.textContent || ''));
    return { steps, total: steps.reduce((a, b) => a + b, 0), pressed: [...document.querySelectorAll('main [role=group] button[aria-pressed=true]')].map((b) => b.textContent), stored: localStorage.getItem('origin-companion:session') };
  })()`);
  check("Assistant: a relaxed 30-minute plan stays within budget and is remembered", d.total <= 30 && d.steps.length <= 1 && d.pressed.join(",") === "30 min,Relaxed" && /"minutes":30/.test(d.stored ?? ""), JSON.stringify(d));
  await shot("1280-assistant");
  await viewport(320, 640);
  d = await evaluate("document.documentElement.scrollWidth - innerWidth");
  check("Assistant 320px: no horizontal overflow", d <= 0, `overflow=${d}px`);
  await shot("320-assistant");
  await viewport(1280, 900);

  // 15. Phase 7: Market. Search reads the local item list. Opening one item may send up to two
  // read-only requests to warframe.market (listings and closed-order statistics), which the server
  // caches for minutes. Nothing is added to the watchlist and the item list is never downloaded here.
  await viewport(1280, 900);
  const marketStatus = (await (await fetch(`${BASE}/api/market/status`)).json())?.data;
  await go("/market");
  if (!marketStatus?.itemsAvailable) {
    await waitFor("!!document.querySelector('main h3')", 5000);
    d = await evaluate("({ download: [...document.querySelectorAll('main button')].some((b) => b.textContent === 'Download item list'), platform: !!document.querySelector('main select') })");
    check("Market: empty state offers the item list download and platform choice", d.download && d.platform, JSON.stringify(d));
  } else {
    await waitFor("!!document.querySelector('main input[type=search]')", 5000);
    d = await evaluate("({ headings: [...document.querySelectorAll('main [data-slot=card-title]')].map((h) => h.textContent), alerts: /no background alerts/.test(document.querySelector('main')?.textContent || '') })");
    check("Market: watchlist and data panel render without background alert promises", d.headings.includes("Watchlist") && d.alerts, JSON.stringify(d));
    await clickSel("main input[type=search]");
    await send("Input.insertText", { text: "serration" });
    const marketListed = await waitFor("document.querySelector('main ul[aria-label=\"Market results\"][aria-busy=false] a span span')?.textContent === 'Serration'", 8000);
    check("Market: local search lists matches and keeps the term in the URL", marketListed && /q=serration/.test(await evaluate("location.search")));
    await clickSel("main ul[aria-label=\"Market results\"][aria-busy=false] a");
    const priced = await waitFor("!!document.querySelector('main section[aria-label=\"Sellers (asks)\"]') || !!document.querySelector('main [role=alert]')", 20000);
    d = await evaluate(`({
      title: document.querySelector('main h2')?.textContent,
      sections: [...document.querySelectorAll('main h3')].map((h) => h.textContent),
      history: [...document.querySelectorAll('main h4')].map((h) => h.textContent),
      variants: document.querySelectorAll('main select option').length,
      disclaimer: /not completed trades/.test(document.querySelector('main')?.textContent || ''),
      error: document.querySelector('main [role=alert]')?.textContent ?? null,
    })`);
    check(
      "Market: item view shows listings, watch, farm-or-buy and separated history",
      priced && d.title === "Serration" && ["Current listings", "Watch", "Farm or buy", "Price history"].every((h) => d.sections.includes(h)) && ["Reported closed orders", "Your listing snapshots"].every((h) => d.history.includes(h)) && d.disclaimer,
      JSON.stringify(d)
    );
    await shot("1280-market-item");
    await viewport(375, 800);
    await sleep(600);
    d = await evaluate("({ overflow: document.documentElement.scrollWidth - innerWidth, back: [...document.querySelectorAll('main button')].some((b) => b.textContent.includes('Back to search')) })");
    check("Market 375px: detail replaces the list with a back button, no overflow", d.overflow <= 0 && d.back, JSON.stringify(d));
    await shot("375-market-item");
    await viewport(320, 640);
    d = await evaluate("document.documentElement.scrollWidth - innerWidth");
    check("Market 320px: no horizontal overflow", d <= 0, `overflow=${d}px`);
    await viewport(1280, 900);
  }

  // 16. Phase 8: World State. One read-only request to WarframeStat.us at most every two minutes
  // (server cache); "Check now" is not pressed.
  await viewport(1280, 900);
  await go("/world-state");
  const worldReady = await waitFor("!!document.querySelector('main #fissures') || /World state unavailable/.test(document.querySelector('main')?.textContent || '')", 20000);
  d = await evaluate(`({
    available: !!document.querySelector('main #fissures'),
    headings: [...document.querySelectorAll('main h2')].map((h) => h.textContent),
    highlights: document.querySelectorAll('main ul[aria-label="Relevant now"] > li').length,
    freshness: [...document.querySelectorAll('main [data-slot=badge]')].map((b) => b.textContent).some((t) => t === 'Current' || t === 'Behind'),
    tabs: document.querySelectorAll('main #fissures [role=tab]').length,
  })`);
  check(
    "World State: highlights, freshness and every section render",
    worldReady && d.available && ["Relevant now", "Data", "Void Fissures", "Open-world cycles", "Steel Path Honors", "The Circuit"].every((h) => d.headings.includes(h)) && d.headings.some((h) => h.startsWith("Nightwave")) && d.headings.some((h) => h.startsWith("Sortie")) && d.highlights >= 1 && d.freshness && d.tabs === 3,
    JSON.stringify(d)
  );
  await shot("1280-world-state");
  await viewport(375, 800);
  await sleep(600);
  d = await evaluate("document.documentElement.scrollWidth - innerWidth");
  check("World State 375px: no horizontal overflow", d <= 0, `overflow=${d}px`);
  await shot("375-world-state");
  await viewport(320, 640);
  d = await evaluate("document.documentElement.scrollWidth - innerWidth");
  check("World State 320px: no horizontal overflow", d <= 0, `overflow=${d}px`);
  await viewport(1280, 900);
  await go("/");
  const livePanel = await waitFor("[...document.querySelectorAll('main h3')].some((h) => h.textContent === 'Live activities') && !document.querySelector('main [aria-label=\"Loading live activities\"]')", 15000);
  d = await evaluate("({ items: document.querySelectorAll('main ul[aria-label=\"Relevant now\"] > li').length, link: !!document.querySelector('main a[href=\"/world-state\"]') })");
  check("Overview: live activities panel shows at most four highlights", livePanel && d.items >= 1 && d.items <= 4 && d.link, JSON.stringify(d));

  // 17. Phase 9: Inventory, crafting plan and build basics (read-only: nothing is added or changed).
  await viewport(1280, 900);
  const gameDataReady = (await (await fetch(`${BASE}/api/codex/status`)).json())?.data?.available === true;
  await go("/inventory");
  const inventoryReady = await waitFor("[...document.querySelectorAll('main h2')].some((h) => h.textContent === 'What you have') || /Game data needed/.test(document.querySelector('main')?.textContent || '')", 10000);
  d = await evaluate(`({
    headings: [...document.querySelectorAll('main h2')].map((h) => h.textContent),
    tabs: [...document.querySelectorAll('main [role=tab]')].map((t) => t.textContent),
    note: [...document.querySelectorAll('main [role=status]')].some((el) => /Recorded by you/.test(el.textContent)),
    picker: !!document.querySelector('main input[type=search]'),
  })`);
  check(
    "Inventory: items tab explains manual tracking and offers a search",
    inventoryReady && d.tabs.join(",") === "Items,Crafting plan" && (gameDataReady ? d.headings.includes("What you have") && d.note && d.picker : true),
    JSON.stringify(d)
  );
  await shot("1280-inventory");
  await clickSel("main [role=tab]:nth-child(2)");
  const craftingReady = await waitFor("location.search.includes('tab=crafting') && ([...document.querySelectorAll('main h2')].some((h) => h.textContent === 'Crafting plan') || /Game data needed/.test(document.querySelector('main')?.textContent || ''))", 10000);
  d = await evaluate(`({ search: location.search, notes: document.querySelectorAll('main ul.list-disc li').length, totals: !!document.querySelector('main dl') || /No crafting targets yet/.test(document.querySelector('main')?.textContent || '') })`);
  check("Inventory: crafting tab shows the plan or its empty state, with the data caveats", craftingReady && (gameDataReady ? d.notes >= 2 && d.totals : true), JSON.stringify(d));
  await shot("1280-inventory-crafting");
  for (const [w, h] of [[375, 800], [320, 640]]) {
    await viewport(w, h);
    await sleep(600);
    for (const path of ["/inventory", "/inventory?tab=crafting"]) {
      await go(path);
      await waitFor("!!document.querySelector('main h1')", 5000);
      d = await evaluate("document.documentElement.scrollWidth - innerWidth");
      check(`Inventory ${w}px ${path}: no horizontal overflow`, d <= 0, `overflow=${d}px`);
    }
  }
  await viewport(1280, 900);
  if (gameDataReady) {
    await go(`/codex?${new URLSearchParams({ item: "/Lotus/Powersuits/Excalibur/Excalibur" })}`);
    const guideShown = await waitFor("[...document.querySelectorAll('main article h3')].some((h) => h.textContent.startsWith('Build basics'))", 10000);
    d = await evaluate(`({
      heading: [...document.querySelectorAll('main article h3')].map((h) => h.textContent).find((t) => t.startsWith('Build basics')),
      mods: document.querySelectorAll('main ul[aria-label="Core mods"] > li').length,
      track: [...document.querySelectorAll('main article button, main article a')].some((el) => /Track in inventory|In your inventory/.test(el.textContent)),
      craft: [...document.querySelectorAll('main article button, main article a')].some((el) => /Add to crafting plan|In crafting plan/.test(el.textContent)),
    })`);
    check("Codex: Excalibur shows build basics and inventory/crafting actions", guideShown && d.heading === "Build basics · Warframe" && d.mods >= 4 && d.track && d.craft, JSON.stringify(d));
    await shot("1280-codex-build-basics");
  }

  // 18. Phase 10: backup card (read-only: nothing is downloaded or restored) and local-only protection.
  await viewport(1280, 900);
  await go("/settings");
  await waitFor("[...document.querySelectorAll('main h2')].some((h) => h.textContent === 'Backup')", 8000);
  d = await evaluate(`({
    buttons: [...document.querySelectorAll('#backup button')].map((b) => b.textContent.trim()),
    input: document.querySelector('#backup input[type=file]')?.getAttribute('accept'),
    stale: /planned alongside/.test(document.querySelector('main')?.textContent || ''),
  })`);
  check("Settings: backup card offers download and restore", d.buttons.includes("Download backup") && d.buttons.includes("Restore from file…") && d.input === ".json,application/json" && !d.stale, JSON.stringify(d));
  const backupHeaders = await fetch(`${BASE}/api/backup`).then((r) => ({ status: r.status, cache: r.headers.get("cache-control") }));
  check("Backup export is never cached", backupHeaders.status === 200 && backupHeaders.cache === "no-store", JSON.stringify(backupHeaders));
  const crossSite = await fetch(`${BASE}/api/backup/restore`, { method: "POST", headers: { "Content-Type": "text/plain", Origin: "https://evil.example" }, body: "{}" }).then((r) => r.status);
  check("A restore sent by another site is refused before it is read", crossSite === 403, `status=${crossSite}`);
} catch (err) {
  check("smoke script ran to completion", false, String((err && err.stack) || err));
} finally {
  b.stop();
}

const failed = results.filter((r) => !r.ok);
for (const r of results) console.log(`${r.ok ? "PASS" : "FAIL"}  ${r.name}${r.ok ? "" : "  -> " + r.detail}`);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
console.log(`Console errors/warnings: ${consoleIssues.length}`);
console.log(`Live account requests answered by the harness (never sent upstream): ${b.blockedRequests.length}`);
for (const r of [...new Set(b.blockedRequests)]) console.log("  " + r);
for (const c of [...new Set(consoleIssues)]) console.log("  " + c);
process.exit(failed.length ? 1 : 0);
