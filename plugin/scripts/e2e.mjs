import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import { chromium } from "playwright";

const root = fileURLToPath(new URL("..", import.meta.url));
const e2eRoot = path.join(root, "test/e2e");
const samplesRoot = path.join(root, "..", "public/samples");
const hostBundle = path.join(root, "dist/e2e/host.js");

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
  if (pathname === "/editor-claude.html") {
    // Mirrors what createAiLabelServer("claude") serves.
    const html = await readFile(path.join(root, "dist/editor.html"), "utf8");
    response.writeHead(200, {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store"
    });
    response.end(html.replace("<body>", '<body data-host="claude">'));
    return;
  }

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

const browser = await chromium.launch({
  channel: "chrome",
  headless: true
});

let passed = 0;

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
      // The frame can still be attaching. Retry until the timeout.
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(
    `Timed out waiting for ${expected instanceof RegExp ? expected : JSON.stringify(expected)}; last text was ${JSON.stringify(last)}.`
  );
}

async function openMode(mode, sample) {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 900 }
  });
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  const query = new URLSearchParams({ mode });
  if (sample) query.set("sample", sample);
  await page.goto(`${baseUrl}/?${query}`, { waitUntil: "load" });
  const app = page.frameLocator("#app");
  await app.locator("#editor").waitFor({ state: "visible", timeout: 15000 });
  return { page, app, pageErrors };
}

async function openClaude(mode, sampleName) {
  const page = await browser.newPage({
    viewport: { width: 1200, height: 900 }
  });
  const pageErrors = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));

  const query = new URLSearchParams({ mode, host: "claude" });
  await page.goto(`${baseUrl}/?${query}`, { waitUntil: "load" });
  const app = page.frameLocator("#app");
  await app.locator("#pick").waitFor({ state: "visible", timeout: 15000 });
  if (mode === "save") {
    // Claude renders inline in a short frame (about 140px) that may not grow:
    // the empty state must report its own height and fit in that frame.
    let height = null;
    for (let i = 0; i < 100 && height === null; i += 1) {
      height = await page.evaluate(() => window.__test.reportedHeight);
      if (height === null) await new Promise((resolve) => setTimeout(resolve, 50));
    }
    assert.ok(height !== null, "the editor should report its height to the host");
    assert.ok(height >= 80 && height <= 160, `inline empty state should fit a short frame, got ${height}`);
    console.log(`  (inline empty-state height: ${height}px)`);
  }
  // The real path: one click both requests fullscreen and opens the picker.
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    app.locator("#pick").click()
  ]);
  await chooser.setFiles(path.join(samplesRoot, sampleName));
  await app.locator("#editor").waitFor({ state: "visible", timeout: 15000 });
  return { page, app, pageErrors };
}

async function getTestState(page) {
  return await page.evaluate(() => {
    const test = window.__test;
    return {
      mode: test.mode,
      initialized: test.initialized,
      readCount: test.readCount,
      writeCount: test.writeCount,
      downloadCount: test.downloadCount,
      downloadUri: test.downloadUri,
      requestedModes: test.requestedModes,
      originalBytes: Array.from(test.originalBytes),
      savedBytes: test.savedBytes ? Array.from(test.savedBytes) : null,
      lastWrite: test.lastWrite
        ? {
            uri: test.lastWrite.uri,
            ifMatch: test.lastWrite.ifMatch,
            hasBlob: typeof test.lastWrite.blob === "string"
          }
        : null,
      errors: test.errors
    };
  });
}

function readBoxes(input) {
  const bytes = Uint8Array.from(input);
  const view = new DataView(bytes.buffer);
  const boxes = [];
  let offset = 0;

  while (offset + 8 <= bytes.length) {
    let size = view.getUint32(offset, false);
    let headerSize = 8;
    const type = String.fromCharCode(
      bytes[offset + 4],
      bytes[offset + 5],
      bytes[offset + 6],
      bytes[offset + 7]
    );

    if (size === 1) {
      if (offset + 16 > bytes.length) break;
      const high = view.getUint32(offset + 8, false);
      const low = view.getUint32(offset + 12, false);
      size = high * 2 ** 32 + low;
      headerSize = 16;
    } else if (size === 0) {
      size = bytes.length - offset;
    }

    if (size < headerSize || offset + size > bytes.length) break;
    boxes.push({ offset, size, headerSize, type });
    offset += size;
  }

  return boxes;
}

function assertSavedFile(original, saved) {
  assert.ok(original.length > 0, "the mock video should not be empty");
  assert.equal(saved.length, original.length, "saving must not change the file length");

  const before = readBoxes(original);
  const after = readBoxes(saved);
  assert.equal(
    after.filter((box) => box.type === "uuid").length,
    0,
    "the saved file must not contain top-level uuid boxes"
  );
  assert.equal(after.length, before.length);
  assert.equal(
    after.filter((box) => box.type === "free").length,
    before.filter((box) => box.type === "free").length + 2,
    "the two uuid boxes should be relabeled as free boxes"
  );

  const beforeMdat = before.find((box) => box.type === "mdat");
  const afterMdat = after.find((box) => box.type === "mdat");
  assert.ok(beforeMdat && afterMdat, "the mdat box should still be present");
  assert.equal(afterMdat.offset, beforeMdat.offset, "mdat must keep its offset");
  assert.equal(afterMdat.size, beforeMdat.size, "mdat must keep its size");
  assert.deepEqual(
    saved.slice(afterMdat.offset, afterMdat.offset + afterMdat.size),
    original.slice(beforeMdat.offset, beforeMdat.offset + beforeMdat.size),
    "the media payload must be byte-identical"
  );

  for (const box of after.filter((entry) => entry.type === "free")) {
    const payload = saved.slice(box.offset + box.headerSize, box.offset + box.size);
    assert.ok(
      payload.every((byte) => byte === 0),
      "neutralized uuid payloads should be zeroed"
    );
  }
}

try {
  {
    const { page, app, pageErrors } = await openMode("save", "multi");
    await waitForText(app.locator("#stat-labels"), "2");
    assert.equal(await app.locator("#stat-c2pa").textContent(), "1");
    assert.equal(await app.locator("#remove").isEnabled(), true);

    await app.locator("#remove").click();
    await app.locator("#save").waitFor({ state: "visible" });
    await waitForText(app.locator("#stat-labels"), "0");
    await waitForText(app.locator("#finding"), /2 top-level uuid boxes neutralized/);

    await app.locator("#save").click();
    await waitForText(app.locator("#finding"), /Saved back to ChatGPT/);

    const state = await getTestState(page);
    assert.equal(state.initialized, true);
    assert.equal(state.readCount, 1);
    assert.equal(state.writeCount, 1);
    assert.equal(state.lastWrite.uri, "file:///mock/sample.mp4");
    assert.equal(state.lastWrite.ifMatch, "v1");
    assert.equal(state.lastWrite.hasBlob, true);
    assert.deepEqual(state.errors, []);
    assert.deepEqual(pageErrors, []);
    assert.ok(state.savedBytes, "the host should receive saved bytes");
    assertSavedFile(state.originalBytes, state.savedBytes);

    console.log("✓ save flow neutralizes both uuid boxes and preserves mdat");
    passed += 1;
    await page.close();
  }

  {
    const { page, app, pageErrors } = await openMode("readonly");
    await waitForText(app.locator("#stat-labels"), "1");
    assert.equal(await app.locator("#remove").isDisabled(), true);
    await waitForText(app.locator("#finding"), /read-only/);

    const state = await getTestState(page);
    assert.equal(state.writeCount, 0);
    assert.deepEqual(state.errors, []);
    assert.deepEqual(pageErrors, []);

    console.log("✓ read-only files cannot be edited");
    passed += 1;
    await page.close();
  }

  {
    const { page, app, pageErrors } = await openMode("nolabel");
    await waitForText(app.locator("#stat-labels"), "0");
    assert.equal(await app.locator("#remove").isDisabled(), true);
    await waitForText(app.locator("#finding"), /No top-level uuid boxes found/);

    const state = await getTestState(page);
    assert.equal(state.writeCount, 0);
    assert.deepEqual(state.errors, []);
    assert.deepEqual(pageErrors, []);

    console.log("✓ files without labels are left untouched");
    passed += 1;
    await page.close();
  }

  {
    const { page, app, pageErrors } = await openMode("conflict");
    await waitForText(app.locator("#stat-labels"), "1");
    await app.locator("#remove").click();
    await app.locator("#save").waitFor({ state: "visible" });
    await app.locator("#save").click();
    await waitForText(app.locator("#status"), /changed in ChatGPT/);

    const state = await getTestState(page);
    assert.equal(state.writeCount, 1);
    assert.equal(state.savedBytes, null);
    assert.deepEqual(state.errors, []);
    assert.deepEqual(pageErrors, []);

    console.log("✓ stale etags surface a conflict and do not save");
    passed += 1;
    await page.close();
  }

  {
    const { page, app, pageErrors } = await openMode("toolarge");
    await waitForText(app.locator("#stat-labels"), "1");
    await app.locator("#remove").click();
    await app.locator("#save").waitFor({ state: "visible" });
    await app.locator("#save").click();
    await waitForText(app.locator("#status"), /save limit/);

    const state = await getTestState(page);
    assert.equal(state.writeCount, 1);
    assert.equal(state.savedBytes, null);
    assert.deepEqual(state.errors, []);
    assert.deepEqual(pageErrors, []);

    console.log("✓ too-large saves explain the host limit");
    passed += 1;
    await page.close();
  }

  {
    const { page, app, pageErrors } = await openClaude("save", "sample-multi-uuid.mp4");
    await waitForText(app.locator("#stat-labels"), "2");
    assert.equal(await app.locator("#stat-c2pa").textContent(), "1");
    assert.equal(await app.locator("#save").textContent(), "Download cleaned copy");

    await app.locator("#remove").click();
    await app.locator("#save").waitFor({ state: "visible" });
    await app.locator("#save").click();
    await waitForText(app.locator("#finding"), /Cleaned copy downloaded/);

    const state = await getTestState(page);
    assert.equal(state.readCount, 0, "Claude mode must not read a host resource");
    assert.equal(state.writeCount, 0, "Claude mode must not write a host resource");
    assert.equal(state.downloadCount, 1);
    assert.equal(state.downloadUri, "file:///sample-multi-uuid-clean.mp4");
    assert.deepEqual(state.requestedModes, ["fullscreen"], "Choose a video should ask for fullscreen once");
    assert.equal(await app.locator("body.inline").count(), 0, "the granted side panel shows the full editor");
    assert.equal(await app.locator("#preview").isVisible(), true);
    assert.deepEqual(state.errors, []);
    assert.deepEqual(pageErrors, []);
    const original = Array.from(await readFile(path.join(samplesRoot, "sample-multi-uuid.mp4")));
    assertSavedFile(original, state.savedBytes);

    console.log("✓ Claude: picked file is cleaned and returned via ui/download-file");
    passed += 1;
    await page.close();
  }

  {
    const { page, app, pageErrors } = await openClaude("cancel", "sample-c2pa.mp4");
    await waitForText(app.locator("#stat-labels"), "1");
    await app.locator("#remove").click();
    await app.locator("#save").waitFor({ state: "visible" });
    await app.locator("#save").click();
    await waitForText(app.locator("#status"), /download was cancelled/);
    assert.equal(await app.locator("#save").isVisible(), true, "the cleaned copy should still be downloadable");

    const state = await getTestState(page);
    assert.equal(state.downloadCount, 1);
    assert.deepEqual(state.errors, []);
    assert.deepEqual(pageErrors, []);

    console.log("✓ Claude: a cancelled download keeps the cleaned copy");
    passed += 1;
    await page.close();
  }

  {
    const { page, app, pageErrors } = await openClaude("nodownload", "sample-c2pa.mp4");
    await waitForText(app.locator("#stat-labels"), "1");
    await app.locator("#remove").click();
    await app.locator("#save").waitFor({ state: "visible" });
    await app.locator("#save").click();
    await waitForText(app.locator("#status"), /does not let apps save files/);
    assert.equal(await app.locator("#save").isVisible(), true, "the cleaned copy stays downloadable");
    assert.doesNotMatch(await app.locator("#finding").textContent(), /downloaded/i, "never claim a download that did not happen");

    const state = await getTestState(page);
    assert.equal(state.downloadCount, 0);
    assert.deepEqual(state.errors, []);
    assert.deepEqual(pageErrors, []);

    console.log("✓ Claude: a host without downloads says so instead of faking success");
    passed += 1;
    await page.close();
  }

  {
    const { page, app, pageErrors } = await openClaude("nolabel", "sample-no-uuid.mp4");
    await waitForText(app.locator("#stat-labels"), "0");
    assert.equal(await app.locator("#remove").isDisabled(), true);

    const state = await getTestState(page);
    assert.equal(state.downloadCount, 0);
    assert.deepEqual(state.requestedModes, ["fullscreen"]);
    assert.deepEqual(pageErrors, []);

    // This host refused fullscreen, so the view stays a compact inline card.
    assert.equal(await app.locator("body.inline").count(), 1);
    assert.equal(await app.locator("#preview").isVisible(), false, "no video preview inline");
    await page.waitForFunction(() => (window.__test.reportedHeight ?? 999) < 420);
    const height = await page.evaluate(() => window.__test.reportedHeight);
    console.log(`  (inline loaded-card height: ${height}px)`);

    console.log("✓ Claude: files without labels are left untouched");
    passed += 1;
    await page.close();
  }

  console.log(`\n${passed} mock-host E2E checks passed.`);
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}
