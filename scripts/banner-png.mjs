// Saves the link preview as a real PNG, at its real size, by opening
// /design-system/link-preview in a local Chrome or Edge with no window.
// Next.js picks the files up and adds the og:image and twitter:image tags to
// every page.
//
// Run it with the dev server up, again whenever the logo or the preview changes:
//   npm run og                         (uses http://localhost:3000)
//   npm run og -- http://localhost:3001

import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const base = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const [W, H] = [1200, 630];
const url = `${base}/design-system/link-preview`;
const app = resolve(import.meta.dirname, "../src/app");
const out = join(app, "opengraph-image.png");

const BROWSERS = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
];
const browser = BROWSERS.find((p) => existsSync(p));
if (!browser) throw new Error("No Chrome or Edge found. Add its path to BROWSERS in this script.");

// The first request makes the dev server compile the page; do that before the shot.
const warm = await fetch(url).catch(() => null);
if (!warm?.ok) throw new Error(`${url} did not load (${warm?.status ?? "no answer"}). Is the dev server running?`);

// A throwaway profile, so this never touches a browser that is already open.
const profile = mkdtempSync(join(tmpdir(), "dawnbid-og-"));
try {
  execFileSync(
    browser,
    [
      "--headless=new",
      `--user-data-dir=${profile}`,
      "--hide-scrollbars",
      "--force-device-scale-factor=1",
      `--window-size=${W},${H}`,
      // Wait for the render image and the fonts before the shot.
      "--virtual-time-budget=8000",
      `--screenshot=${out}`,
      url,
    ],
    { stdio: "ignore", timeout: 60_000 },
  );
} finally {
  rmSync(profile, { recursive: true, force: true });
}

// A PNG keeps its width and height at bytes 16 to 23.
const png = readFileSync(out);
const size = [png.readUInt32BE(16), png.readUInt32BE(20)];
if (size[0] !== W || size[1] !== H) throw new Error(`Got ${size.join(" × ")}, expected ${W} × ${H}.`);

copyFileSync(out, join(app, "twitter-image.png"));
console.log(`Saved ${W} × ${H}, ${Math.round(png.length / 1024)} KB: src/app/opengraph-image.png and twitter-image.png`);
