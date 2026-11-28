// Renders the Claude directory carousel screenshots (PNG, >= 1000px wide).
// Run `npm run build` first.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = fileURLToPath(new URL("..", import.meta.url));
const samples = path.join(root, "..", "public/samples");
const out = path.join(root, "assets/claude-screenshots");
await mkdir(out, { recursive: true });

const html = (await readFile(path.join(root, "dist/editor.html"), "utf8"))
  .replace("<body>", '<body data-host="claude">');
const page_ = path.join(out, ".editor-claude.html");
await writeFile(page_, html);

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({
  viewport: { width: 1200, height: 760 },
  deviceScaleFactor: 2
});

async function open(sample) {
  await page.goto(`file://${page_}`);
  if (sample) {
    await page.locator("#picker").setInputFiles(path.join(samples, sample));
    await page.locator("#editor").waitFor();
    await page.locator("#status").evaluate((node) => (node.textContent = ""));
  }
}

await open();
await page.screenshot({ path: path.join(out, "1-choose.png") });

await open("sample-multi-uuid.mp4");
await page.screenshot({ path: path.join(out, "2-found.png") });

await page.locator("#remove").click();
await page.locator("#status").evaluate((node) => (node.textContent = ""));
await page.screenshot({ path: path.join(out, "3-neutralized.png") });

await open("sample-no-uuid.mp4");
await page.screenshot({ path: path.join(out, "4-clean.png") });

await browser.close();
await (await import("node:fs/promises")).rm(page_);
console.log(`Wrote screenshots to ${out}`);
