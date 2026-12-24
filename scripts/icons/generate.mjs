// Renders the PWA icons in client/public/icons from the SVG sources in client/pwa-assets,
// using a local headless Chrome or Edge (the same one the smoke test uses).
//
//   npm run icons
//
// The PNG files are committed; run this again only after changing an SVG source.
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { findBrowser, start } from "../smoke/harness.mjs";

const root = fileURLToPath(new URL("../../client/", import.meta.url));
const sources = join(root, "pwa-assets");
const output = join(root, "public", "icons");

const ICONS = [
  { source: "icon.svg", file: "pwa-192x192.png", size: 192, transparent: true },
  { source: "icon.svg", file: "pwa-512x512.png", size: 512, transparent: true },
  { source: "maskable.svg", file: "maskable-512x512.png", size: 512, transparent: false },
  // iOS draws its own rounded corners and expects an opaque square.
  { source: "maskable.svg", file: "apple-touch-icon-180x180.png", size: 180, transparent: false },
];

mkdirSync(output, { recursive: true });
const scratch = join(tmpdir(), `origin-companion-icons-${process.pid}`);
const browser = await start(findBrowser(), scratch, 9334);
try {
  for (const icon of ICONS) {
    const svg = readFileSync(join(sources, icon.source)).toString("base64");
    const html = `<!doctype html><html><body style="margin:0;background:transparent"><img id="i" width="${icon.size}" height="${icon.size}" style="display:block" src="data:image/svg+xml;base64,${svg}"></body></html>`;
    await browser.send("Emulation.setDeviceMetricsOverride", { width: icon.size, height: icon.size, deviceScaleFactor: 1, mobile: false });
    await browser.send("Emulation.setDefaultBackgroundColorOverride", icon.transparent ? { color: { r: 0, g: 0, b: 0, a: 0 } } : { color: { r: 11, g: 14, b: 20, a: 1 } });
    await browser.send("Page.navigate", { url: `data:text/html;base64,${Buffer.from(html).toString("base64")}` });
    if (!(await browser.waitFor("document.getElementById('i')?.complete === true", 5000))) throw new Error(`${icon.source} did not load`);
    const { data } = await browser.send("Page.captureScreenshot", {
      format: "png",
      clip: { x: 0, y: 0, width: icon.size, height: icon.size, scale: 1 },
    });
    writeFileSync(join(output, icon.file), Buffer.from(data, "base64"));
    console.log(`wrote client/public/icons/${icon.file}`);
  }
} finally {
  browser.stop();
  rmSync(scratch, { recursive: true, force: true });
}
