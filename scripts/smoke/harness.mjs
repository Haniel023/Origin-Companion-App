// Minimal Chrome DevTools Protocol harness used by the smoke test.
// No dependencies: needs Node 22+ (global fetch and WebSocket) and a local
// Chrome or Edge. Set SMOKE_BROWSER to the browser executable to override.
import { spawn, execSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const BASE = process.env.SMOKE_BASE || "http://localhost:5173";
const BROWSER_CANDIDATES = [
  process.env.SMOKE_BROWSER,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/usr/bin/microsoft-edge",
];

export function findBrowser() {
  const found = BROWSER_CANDIDATES.find((candidate) => candidate && existsSync(candidate));
  if (!found) {
    throw new Error("No Chrome or Edge found. Set SMOKE_BROWSER to the browser executable.");
  }
  return found;
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function start(chromePath, outDir, port = 9333) {
  mkdirSync(join(outDir, "shots"), { recursive: true });
  const chrome = spawn(chromePath, [
    "--headless=new", `--remote-debugging-port=${port}`,
    `--user-data-dir=${join(tmpdir(), `origin-companion-smoke-${process.pid}`)}`,
    "--no-first-run", "--no-default-browser-check", "--disable-gpu", "about:blank",
  ], { stdio: "ignore" });

  let target;
  for (let i = 0; i < 50 && !target; i++) {
    try {
      const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      target = list.find((t) => t.type === "page");
    } catch {}
    if (!target) await sleep(200);
  }
  if (!target) throw new Error("Chrome did not start");

  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let msgId = 0;
  const pending = new Map();
  const consoleIssues = [];
  ws.addEventListener("message", (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id); pending.delete(msg.id);
      msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
    } else if (msg.method === "Fetch.requestPaused") {
      void onPaused(msg.params);
    } else if (msg.method === "Runtime.consoleAPICalled" && ["error", "warning", "assert"].includes(msg.params.type)) {
      consoleIssues.push(`${msg.params.type}: ${msg.params.args.map((a) => a.value ?? a.description).join(" ")}`);
    } else if (msg.method === "Runtime.exceptionThrown") {
      consoleIssues.push(`exception: ${msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text}`);
    } else if (msg.method === "Log.entryAdded" && ["error", "warning"].includes(msg.params.entry.level)) {
      consoleIssues.push(`log ${msg.params.entry.level}: ${msg.params.entry.text} ${msg.params.entry.url || ""}`);
    }
  });

  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++msgId; pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression) => {
    const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  const waitFor = async (expr, timeout = 8000) => {
    const t = Date.now();
    while (Date.now() - t < timeout) { try { if (await evaluate(expr)) return true; } catch {} await sleep(100); }
    return false;
  };
  const viewport = (width, height = 800) =>
    send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 768 });
  const go = async (path) => {
    await send("Page.navigate", { url: BASE + path });
    await waitFor("document.readyState==='complete' && !!document.getElementById('main-content')");
    await waitFor("!/Connecting/.test(document.querySelector('header [role=status]')?.textContent||'Connecting')", 5000);
    await sleep(400);
  };
  const shot = async (name) => {
    const { data } = await send("Page.captureScreenshot", { format: "png" });
    writeFileSync(join(outDir, "shots", `${name}.png`), Buffer.from(data, "base64"));
  };
  const centerOf = (selector) => evaluate(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return null; el.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = el.getBoundingClientRect(); return { x: r.left + r.width/2, y: r.top + r.height/2 }; })()`);
  const hover = async (selector) => {
    const box = await centerOf(selector);
    if (!box) throw new Error("not found: " + selector);
    await send("Input.dispatchMouseEvent", { type: "mouseMoved", x: box.x, y: box.y });
  };
  const clickSel = async (selector) => {
    const box = await centerOf(selector);
    if (!box) throw new Error("not found: " + selector);
    for (const type of ["mouseMoved", "mousePressed", "mouseReleased"]) {
      await send("Input.dispatchMouseEvent", { type, x: box.x, y: box.y, button: "left", clickCount: 1 });
    }
    await sleep(450);
  };
  const key = async (k, code, keyCode, text, modifiers = 0) => {
    await send("Input.dispatchKeyEvent", { type: "keyDown", key: k, code, windowsVirtualKeyCode: keyCode, modifiers, ...(text ? { text } : {}) });
    await send("Input.dispatchKeyEvent", { type: "keyUp", key: k, code, windowsVirtualKeyCode: keyCode, modifiers });
    await sleep(150);
  };

  // A smoke run must never reach Warframe's servers: live account lookups and syncs are answered
  // here instead of by the app server. Syncs get the same "cooldown" answer the server gives.
  async function answerBlocked({ requestId, request }) {
    let status = 503;
    let body = { success: false, message: "Live account requests are disabled during smoke tests." };
    if (/\/api\/account\/sync/.test(request.url)) {
      const state = await (await fetch(`${BASE}/api/account`)).json();
      status = 200;
      body = { success: true, data: { outcome: "cooldown", message: "Live sync is disabled during smoke tests.", state: state.data } };
    }
    blockedRequests.push(`${request.method} ${new URL(request.url).pathname}`);
    try {
      await send("Fetch.fulfillRequest", {
        requestId,
        responseCode: status,
        responseHeaders: [{ name: "Content-Type", value: "application/json" }],
        body: Buffer.from(JSON.stringify(body)).toString("base64"),
      });
    } catch {
      // The page navigated away and the request is gone; nothing was sent upstream either way.
    }
  }
  const blockedRequests = [];
  const LIVE_ACCOUNT = ["*/api/account/sync*", "*/api/account/connect*"];
  const failing = new Set();
  const globToRegExp = (glob) => new RegExp(`^${glob.split("*").map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*")}$`);
  const applyPatterns = () =>
    send("Fetch.enable", { patterns: [...LIVE_ACCOUNT, ...failing].map((urlPattern) => ({ urlPattern, requestStage: "Request" })) });

  async function onPaused(params) {
    const { requestId, request } = params;
    try {
      if (LIVE_ACCOUNT.some((glob) => globToRegExp(glob).test(request.url))) return await answerBlocked(params);
      if ([...failing].some((glob) => globToRegExp(glob).test(request.url))) {
        return await send("Fetch.failRequest", { requestId, errorReason: "ConnectionRefused" });
      }
      await send("Fetch.continueRequest", { requestId });
    } catch {
      // The request was cancelled (for example by a navigation).
    }
  }

  /** Fails matching requests in the browser until the returned function is called. */
  const failRequests = async (glob) => {
    failing.add(glob);
    await applyPatterns();
    return async () => {
      failing.delete(glob);
      await applyPatterns();
    };
  };
  await applyPatterns();

  await send("Runtime.enable"); await send("Log.enable"); await send("Page.enable");
  await send("Emulation.setFocusEmulationEnabled", { enabled: true });

  const stop = () => {
    try { ws.close(); } catch {}
    try {
      if (process.platform === "win32") execSync(`taskkill /PID ${chrome.pid} /T /F`, { stdio: "ignore" });
      else chrome.kill("SIGKILL");
    } catch {}
  };

  return {
    ws, send, evaluate, waitFor, viewport, go, shot, hover, clickSel, consoleIssues, blockedRequests, failRequests, stop,
    TAB: () => key("Tab", "Tab", 9),
    SHIFT_TAB: () => key("Tab", "Tab", 9, undefined, 8),
    ENTER: () => key("Enter", "Enter", 13, "\r"),
    ESC: () => key("Escape", "Escape", 27),
  };
}
