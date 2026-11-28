import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { build } from "esbuild";

const root = fileURLToPath(new URL("..", import.meta.url));
const dist = path.join(root, "dist");

await rm(dist, { recursive: true, force: true });
await mkdir(dist, { recursive: true });

const widget = await build({
  entryPoints: [path.join(root, "src/widget.ts")],
  bundle: true,
  format: "iife",
  platform: "browser",
  target: "es2022",
  minify: true,
  legalComments: "none",
  write: false
});

const widgetCode = widget.outputFiles?.[0]?.text;
if (!widgetCode) throw new Error("The editor widget did not produce a script.");

const template = await readFile(path.join(root, "src/editor.html"), "utf8");
if (!template.includes("<!-- WIDGET_SCRIPT -->")) {
  throw new Error("src/editor.html is missing the WIDGET_SCRIPT placeholder.");
}

const scriptTag = `<script>${widgetCode.replace(/<\/script/gi, "<\\/script")}</script>`;
const html = template.replace("<!-- WIDGET_SCRIPT -->", () => scriptTag);
await writeFile(path.join(dist, "editor.html"), html);

await build({
  entryPoints: [path.join(root, "src/http.ts"), path.join(root, "src/stdio.ts")],
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  outdir: dist,
  legalComments: "none",
  banner: {
    js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);'
  }
});

console.log("Built plugin/dist/editor.html, plugin/dist/http.js, and plugin/dist/stdio.js");
