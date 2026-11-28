import { createServer } from "node:http";
import { mkdir, readFile } from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium } from "playwright";

const run = promisify(execFile);
const root = fileURLToPath(new URL("..", import.meta.url));
const e2eRoot = path.join(root, "test/e2e");
const samplesRoot = path.join(root, "..", "public/samples");
const hostBundle = path.join(root, "dist/e2e/host.js");
const output = path.join(root, "..", "public/demo/ai-label-tool-demo.mp4");
const videoDir = path.join(root, "dist/demo-video");

await build({
  entryPoints: [path.join(e2eRoot, "host.ts")],
  bundle: true,
  format: "iife",
  platform: "browser",
  target: "es2022",
  minify: false,
  legalComments: "none",
  outfile: hostBundle
});

const files = new Map([
  ["/", { file: path.join(e2eRoot, "host.html"), type: "text/html; charset=utf-8" }],
  ["/host.js", { file: hostBundle, type: "text/javascript; charset=utf-8" }],
  ["/editor.html", { file: path.join(root, "dist/editor.html"), type: "text/html; charset=utf-8" }]
]);

const server = createServer(async (request, response) => {
  const pathname = new URL(request.url ?? "/", "http://localhost").pathname;
  const sampleName = pathname.startsWith("/samples/")
    ? path.basename(pathname)
    : "";
  const sample =
    /^sample-[a-z0-9-]+\.(mp4|mov)$/.test(sampleName)
      ? {
          file: path.join(samplesRoot, sampleName),
          type: sampleName.endsWith(".mov")
            ? "video/quicktime"
            : "video/mp4"
        }
      : undefined;
  const entry = files.get(pathname) ?? sample;
  if (!entry) {
    response.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    response.end("Not found");
    return;
  }

  try {
    const body = await readFile(entry.file);
    response.writeHead(200, {
      "content-type": entry.type,
      "cache-control": "no-store"
    });
    response.end(body);
  } catch (error) {
    response.writeHead(500, { "content-type": "text/plain; charset=utf-8" });
    response.end(error instanceof Error ? error.message : String(error));
  }
});

await new Promise((resolve, reject) => {
  server.once("error", reject);
  server.listen(0, "127.0.0.1", resolve);
});

const address = server.address();
if (!address || typeof address === "string") {
  throw new Error("The mock host server did not start.");
}
const baseUrl = `http://127.0.0.1:${address.port}`;

await mkdir(videoDir, { recursive: true });
await mkdir(path.dirname(output), { recursive: true });

const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({
  viewport: { width: 1280, height: 800 },
  recordVideo: { dir: videoDir, size: { width: 1280, height: 800 } }
});
const page = await context.newPage();

async function waitForText(locator, expected, timeout = 8000) {
  const start = Date.now();
  let last = "";
  while (Date.now() - start < timeout) {
    try {
      last = (await locator.textContent())?.trim() ?? "";
      if (expected instanceof RegExp ? expected.test(last) : last === expected) {
        return last;
      }
    } catch {
      // Retry while the frame attaches.
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`Timed out waiting for ${expected}; last text was ${JSON.stringify(last)}.`);
}

try {
  await page.setContent(`<!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <style>
          html, body { margin: 0; height: 100%; }
          body {
            display: grid;
            place-items: center;
            background: #0b0b0b;
            color: #f5f5f5;
            font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif;
          }
          .card { width: min(820px, calc(100vw - 96px)); }
          .mark {
            display: inline-grid;
            place-items: center;
            width: 54px;
            height: 54px;
            margin-bottom: 22px;
            border: 1px solid #2b2b2b;
            border-radius: 16px;
            color: #c6f24e;
            font-size: 24px;
          }
          h1 { margin: 0; font-size: 52px; letter-spacing: -0.04em; line-height: 1.02; }
          p { margin: 16px 0 0; color: #a3a3a3; font-size: 18px; line-height: 1.55; }
          .fine { margin-top: 34px; color: #737373; font-size: 13px; }
        </style>
      </head>
      <body>
        <div class="card">
          <div class="mark">✳</div>
          <h1>AI Label Tool</h1>
          <p>Desktop file editor for MP4 and MOV videos. Inspect top-level C2PA-style metadata and neutralize uuid boxes without re-encoding.</p>
          <p class="fine">Local verification harness — simulates ChatGPT's file read/write API. Not a screen recording of the ChatGPT desktop app.</p>
        </div>
      </body>
    </html>`);
  await page.waitForTimeout(2600);

  await page.goto(`${baseUrl}/?mode=save&sample=multi&demo=1`, {
    waitUntil: "load"
  });
  let app = page.frameLocator("#app");
  await app.locator("#editor").waitFor({ state: "visible", timeout: 15000 });
  await page.waitForTimeout(1400);
  await app.locator("#remove").click();
  await page.waitForTimeout(1400);
  await app.locator("#save").click();
  await waitForText(app.locator("#finding"), /Saved back to ChatGPT/);
  await page.waitForTimeout(1800);

  await page.goto(`${baseUrl}/?mode=readonly&demo=1`, { waitUntil: "load" });
  app = page.frameLocator("#app");
  await app.locator("#editor").waitFor({ state: "visible", timeout: 15000 });
  await waitForText(app.locator("#finding"), /read-only/);
  await page.waitForTimeout(2200);

  await page.goto(`${baseUrl}/?mode=nolabel&demo=1`, { waitUntil: "load" });
  app = page.frameLocator("#app");
  await app.locator("#editor").waitFor({ state: "visible", timeout: 15000 });
  await waitForText(app.locator("#finding"), /No top-level uuid boxes found/);
  await page.waitForTimeout(2200);

  const video = page.video();
  await page.close();
  await context.close();
  if (!video) throw new Error("Playwright did not record a video.");
  const rawVideo = await video.path();

  await run("ffmpeg", [
    "-hide_banner",
    "-loglevel",
    "error",
    "-y",
    "-i",
    rawVideo,
    "-c:v",
    "libx264",
    "-preset",
    "medium",
    "-crf",
    "23",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    output
  ]);

  const probe = await run("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "format=duration,size",
    "-of",
    "default=nw=1",
    output
  ]);
  console.log(`Wrote ${output}`);
  console.log(probe.stdout.trim());
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
