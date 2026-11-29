import { App } from "@modelcontextprotocol/ext-apps";
import {
  OpenAIExtensions,
  OpenAIFileEntrypointInputSchema
} from "@openai/mcp-extensions/app";
import {
  base64ToBytes,
  bytesToBase64,
  scanLabel,
  stripLabel,
  type ScanResult
} from "./mp4.ts";

/**
 * ChatGPT hands the editor a file resource it can read and write back.
 * Claude has no file entrypoint, so the user picks a local file and the
 * cleaned copy goes back to them as a host-mediated download.
 */
type FileInfo =
  | { name: string; resourceUri: string; local?: undefined }
  | { name: string; resourceUri?: undefined; local: File };

const host = document.body.dataset.host === "claude" ? "claude" : "chatgpt";
const hostName = host === "claude" ? "Claude" : "ChatGPT";

type LoadedFile = {
  file: FileInfo;
  bytes: Uint8Array;
  mime: string;
  writable: boolean;
  etag?: string;
  scan: ScanResult;
  dirty: boolean;
  saved: boolean;
  removed: number;
  removedBytes: number;
};

type StatusKind = "info" | "success" | "error";

const app = new App(
  { name: "ai-label-tool", version: "0.1.0" },
  // Claude starts the view inline and lets it expand to the side panel.
  host === "claude"
    ? { tools: {}, availableDisplayModes: ["inline", "fullscreen"] }
    : { tools: {} },
  // ChatGPT shows the editor fullscreen. Claude fits inline cards to their
  // content height, so the iframe has to report it.
  { autoResize: host === "claude" }
);
const openai = new OpenAIExtensions(app);

function element<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing element #${id}`);
  return node as T;
}

const empty = element<HTMLElement>("empty");
const editor = element<HTMLElement>("editor");
const fileChip = element<HTMLElement>("file-chip");
const fileChipName = element<HTMLElement>("file-chip-name");
const fileTitle = element<HTMLElement>("file-title");
const fileMeta = element<HTMLElement>("file-meta");
const statBoxes = element<HTMLElement>("stat-boxes");
const statLabels = element<HTMLElement>("stat-labels");
const statC2pa = element<HTMLElement>("stat-c2pa");
const finding = element<HTMLElement>("finding");
const preview = element<HTMLVideoElement>("preview");
const previewFallback = element<HTMLElement>("preview-fallback");
const removeButton = element<HTMLButtonElement>("remove");
const saveButton = element<HTMLButtonElement>("save");
const reloadButton = element<HTMLButtonElement>("reload");
const status = element<HTMLElement>("status");
const emptyCopy = element<HTMLElement>("empty-copy");
const pickArea = element<HTMLElement>("pick-area");
const pickButton = element<HTMLButtonElement>("pick");
const picker = element<HTMLInputElement>("picker");
const webHint = element<HTMLElement>("web-hint");
const privacyCopy = element<HTMLElement>("privacy-copy");
const webLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>(".web-link"));

let state: LoadedFile | null = null;
let pendingFile: FileInfo | null = null;
let queuedFile: FileInfo | null = null;
let connected = false;
let busy = false;
let loadSequence = 0;
let reloadArmed = false;
let previewUrl: string | null = null;
let statusTimer: number | undefined;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong.";
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit += 1;
  }
  return `${value >= 10 ? value.toFixed(0) : value.toFixed(1)} ${units[unit]}`;
}

function mimeFor(name: string): string {
  return name.toLowerCase().endsWith(".mov") ? "video/quicktime" : "video/mp4";
}

function setStatus(message: string, kind: StatusKind = "info"): void {
  if (statusTimer !== undefined) window.clearTimeout(statusTimer);
  status.textContent = message;
  status.dataset.kind = kind;
  statusTimer =
    kind === "error"
      ? undefined
      : window.setTimeout(() => {
          status.textContent = "";
          statusTimer = undefined;
        }, 7000);
}

function setBusy(next: boolean): void {
  busy = next;
  removeButton.setAttribute("aria-busy", next && !removeButton.hidden ? "true" : "false");
  saveButton.setAttribute("aria-busy", next && !saveButton.hidden ? "true" : "false");
  render();
}

function setPreview(bytes: Uint8Array, mime: string): void {
  if (previewUrl) URL.revokeObjectURL(previewUrl);
  const buffer =
    bytes.byteOffset === 0 && bytes.byteLength === bytes.buffer.byteLength
      ? bytes.buffer
      : bytes.slice().buffer;
  previewUrl = URL.createObjectURL(new Blob([buffer as ArrayBuffer], { type: mime }));
  preview.src = previewUrl;
  preview.hidden = false;
  previewFallback.hidden = true;
}

function clearPreview(): void {
  if (previewUrl) {
    URL.revokeObjectURL(previewUrl);
    previewUrl = null;
  }
  preview.removeAttribute("src");
  preview.load();
}

function showEmpty(): void {
  state = null;
  empty.hidden = false;
  editor.hidden = true;
  fileChip.hidden = true;
  clearPreview();
}

function drainQueue(): void {
  if (busy) return;
  const next = queuedFile;
  queuedFile = null;
  if (next) void loadFile(next);
}

function render(): void {
  if (!state) {
    empty.hidden = false;
    editor.hidden = true;
    fileChip.hidden = true;
    return;
  }

  empty.hidden = true;
  editor.hidden = false;
  fileChip.hidden = false;
  fileChipName.textContent = state.file.name;
  fileChipName.title = state.file.name;

  fileTitle.textContent = state.file.name;
  fileMeta.textContent = `${formatBytes(state.bytes.byteLength)} · ${state.mime === "video/quicktime" ? "MOV" : "MP4"} · ${state.writable ? "Writable" : "Read-only"}`;
  statBoxes.textContent = String(state.scan.boxes);
  statLabels.textContent = String(state.scan.labels);
  statC2pa.textContent = String(state.scan.c2pa);

  const hasLabels = state.scan.labels > 0;
  if (!state.dirty) reloadArmed = false;
  removeButton.hidden = state.dirty;
  removeButton.disabled = busy || !state.writable || !hasLabels;
  saveButton.hidden = !state.dirty;
  saveButton.disabled = busy || !state.writable;
  reloadButton.disabled = busy;
  reloadButton.textContent = reloadArmed
    ? "Discard changes?"
    : host === "claude"
      ? "Choose another"
      : "Reload";

  if (!state.writable) {
    finding.dataset.kind = "error";
    finding.textContent = "ChatGPT opened this file read-only. Download it and use the browser version to save a cleaned copy.";
  } else if (state.dirty) {
    finding.dataset.kind = "found";
    finding.textContent = `${state.removed} top-level uuid box${state.removed === 1 ? "" : "es"} neutralized (${formatBytes(state.removedBytes)} of payload). ${host === "claude" ? "Download the cleaned copy to keep it." : "Save to write the change back to ChatGPT."}`;
  } else if (state.saved) {
    finding.dataset.kind = "success";
    finding.textContent =
      host === "claude"
        ? "Cleaned copy downloaded. Your original file is unchanged."
        : "Saved back to ChatGPT. Download the updated file from the chat.";
  } else if (hasLabels) {
    finding.dataset.kind = "found";
    finding.textContent = `${state.scan.labels} top-level uuid box${state.scan.labels === 1 ? "" : "es"} found${state.scan.c2pa ? ` (${state.scan.c2pa} C2PA)` : ""}. Remove them without re-encoding.`;
  } else {
    finding.dataset.kind = "info";
    finding.textContent = "No top-level uuid boxes found. This video is unchanged.";
  }
}

/**
 * Inline in Claude the view is a compact card; in the side panel or full
 * screen (both reported as "fullscreen") it is the full editor. Outside a
 * host it is the full editor too.
 */
function layOut(): void {
  if (host !== "claude" || window.parent === window) return;
  // Compact unless Claude has clearly given us room. Decide from the frame
  // as well as the reported mode, and before the host connects, so a slow
  // or unusual host never gets the tall layout clipped to its icon.
  const context = app.getHostContext();
  const roomy = context?.displayMode === "fullscreen" && window.innerHeight >= 480;
  document.body.classList.toggle("inline", !roomy);
}

/**
 * Asks Claude to move the view to the side panel. Claude only honours this
 * directly inside a click or key handler, so call it from one. A refusal
 * leaves the compact inline card in place.
 */
function expandToPanel(): void {
  if (!connected) return;
  const context = app.getHostContext();
  if (context?.displayMode === "fullscreen") return;
  if (!context?.availableDisplayModes?.includes("fullscreen")) return;
  app.requestDisplayMode({ mode: "fullscreen" }).catch(() => {
    // Staying inline is fine; the host's own expand control still works.
  });
}

async function loadFile(file: FileInfo): Promise<void> {
  if (busy) {
    queuedFile = file;
    return;
  }

  const sequence = ++loadSequence;
  reloadArmed = false;
  setBusy(true);
  setStatus(file.local ? "Reading the video…" : "Reading the video through ChatGPT…");

  try {
    if (file.local) {
      if (!/\.(mp4|mov)$/i.test(file.name)) {
        throw new Error("Choose an .mp4 or .mov file. Other file types are not supported.");
      }
      const bytes = new Uint8Array(await file.local.arrayBuffer());
      const scan = scanLabel(bytes);
      if (scan.boxes === 0) {
        throw new Error("This does not look like an MP4 or MOV file. No top-level boxes were found.");
      }
      if (sequence !== loadSequence) return;

      state = {
        file,
        bytes,
        mime: mimeFor(file.name),
        writable: true,
        scan,
        dirty: false,
        saved: false,
        removed: 0,
        removedBytes: 0
      };
      setPreview(bytes, state.mime);
      setStatus(
        scan.labels > 0
          ? `${scan.labels} top-level uuid box${scan.labels === 1 ? "" : "es"} ready to remove.`
          : "No top-level uuid boxes found. Nothing to remove.",
        scan.labels > 0 ? "info" : "success"
      );
      return;
    }

    const resources = openai.resources;
    if (!resources) {
      throw new Error("This host does not support file editing. Open the video in the ChatGPT desktop app.");
    }

    const response = await resources.read({
      uri: file.resourceUri,
      representation: "blob"
    });
    const content =
      response.contents.find((item) => item.uri === file.resourceUri) ??
      response.contents[0];
    const blob = content && "blob" in content ? content.blob : undefined;

    if (typeof blob !== "string" || blob.length === 0) {
      throw new Error("ChatGPT did not return a video blob for this file.");
    }

    const bytes = base64ToBytes(blob);
    const scan = scanLabel(bytes);
    if (scan.boxes === 0) {
      throw new Error("This does not look like an MP4 or MOV file. No top-level boxes were found.");
    }
    if (sequence !== loadSequence) return;

    state = {
      file,
      bytes,
      mime: mimeFor(file.name),
      writable: content.openaiMetadata?.writable === true,
      ...(content.openaiMetadata?.etag ? { etag: content.openaiMetadata.etag } : {}),
      scan,
      dirty: false,
      saved: false,
      removed: 0,
      removedBytes: 0
    };
    setPreview(bytes, state.mime);
    const found = scan.labels > 0;
    setStatus(
      found
        ? state.writable
          ? `${scan.labels} top-level uuid box${scan.labels === 1 ? "" : "es"} ready to remove.`
          : `${scan.labels} top-level uuid box${scan.labels === 1 ? "" : "es"} found, but this file is read-only in ChatGPT.`
        : "No top-level uuid boxes found. Nothing to remove.",
      found && !state.writable ? "error" : found ? "info" : "success"
    );
  } catch (error) {
    if (sequence === loadSequence) {
      showEmpty();
      setStatus(errorMessage(error), "error");
    }
  } finally {
    setBusy(false);
    drainQueue();
  }
}

async function removeLabel(): Promise<void> {
  if (!state || busy || !state.writable || state.scan.labels === 0) return;
  reloadArmed = false;
  setBusy(true);
  setStatus("Neutralizing top-level uuid boxes…");

  try {
    const result = stripLabel(state.bytes, { mutate: true });
    if (!result.changed) {
      setStatus("No top-level uuid boxes were found. Nothing changed.");
      return;
    }

    state.bytes = result.bytes;
    state.scan = {
      boxes: result.boxes,
      labels: 0,
      c2pa: 0,
      payloadBytes: 0
    };
    state.removed = result.removed;
    state.removedBytes = result.removedBytes;
    state.dirty = true;
    state.saved = false;
    setPreview(state.bytes, state.mime);
    setStatus(
      `${result.removed} box${result.removed === 1 ? "" : "es"} neutralized. ${host === "claude" ? "Download the cleaned copy to keep it." : "Save to write back to ChatGPT."}`,
      "success"
    );
  } catch (error) {
    setStatus(errorMessage(error), "error");
  } finally {
    setBusy(false);
    drainQueue();
    if (!saveButton.hidden) saveButton.focus();
  }
}

function cleanedName(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? `${name.slice(0, dot)}-clean${name.slice(dot)}` : `${name}-clean`;
}

/** Hands the cleaned bytes back to the user. Sandboxed iframes cannot download directly. */
async function downloadCopy(): Promise<void> {
  if (!state || busy || !state.dirty) return;
  reloadArmed = false;
  setBusy(true);
  setStatus("Preparing the download…");
  const name = cleanedName(state.file.name);
  const embedded = window.parent !== window;
  const advertised = Boolean(app.getHostCapabilities()?.downloadFile);
  console.info("[ai-label-tool] download", { name, bytes: state.bytes.byteLength, advertised });
  const cannotSave = `This ${hostName} client does not let apps save files, so the cleaned copy cannot be downloaded here. Open the browser version below to clean and download the video.`;

  try {
    if (connected) {
      // Try ui/download-file even when the host does not list it: some hosts
      // implement it without advertising it, and the others reject it quickly.
      let result: { isError?: boolean };
      try {
        result = await app.downloadFile({
          contents: [
            {
              type: "resource",
              resource: {
                uri: `file:///${encodeURIComponent(name)}`,
                mimeType: state.mime,
                blob: bytesToBase64(state.bytes)
              }
            }
          ]
        });
      } catch (error) {
        if (advertised) throw error;
        console.info("[ai-label-tool] host rejected ui/download-file", error);
        setStatus(cannotSave, "error");
        return;
      }
      if (result.isError) {
        setStatus(
          `${hostName} did not save the file: the download was cancelled or blocked. Your cleaned copy is still here; try again, or use the browser version.`,
          "error"
        );
        return;
      }
    } else if (embedded) {
      // A sandboxed iframe cannot download on its own.
      setStatus(cannotSave, "error");
      return;
    } else {
      // Opened directly in a browser tab: a plain link download works.
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([state.bytes.slice().buffer], { type: state.mime }));
      link.download = name;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    }

    state.dirty = false;
    state.saved = true;
    setStatus(`Downloaded ${name}.`, "success");
  } catch (error) {
    console.error("[ai-label-tool] download failed", error);
    setStatus(
      `The download failed: ${errorMessage(error)} Your cleaned copy is still here; try again, or use the browser version.`,
      "error"
    );
  } finally {
    setBusy(false);
  }
}

async function saveFile(): Promise<void> {
  if (state?.file.local) return downloadCopy();
  if (!state || busy || !state.writable || !state.dirty) return;
  reloadArmed = false;
  setBusy(true);
  setStatus("Saving through ChatGPT…");

  try {
    const resources = openai.resources;
    const uri = state.file.resourceUri;
    if (!resources || !uri) {
      throw new Error("This host does not support file writes.");
    }

    const result = await resources.write(uri, {
      blob: bytesToBase64(state.bytes),
      ...(state.etag ? { ifMatch: state.etag } : {})
    });

    if (result.outcome === "saved") {
      state.etag = result.etag;
      state.dirty = false;
      state.saved = true;
      setStatus("Saved to ChatGPT. Download the updated file from the chat.", "success");
    } else if (result.outcome === "conflict") {
      setStatus("The file changed in ChatGPT. Reload before saving. Your changes were not saved.", "error");
    } else if (result.outcome === "too-large") {
      setStatus(
        `ChatGPT's save limit is ${formatBytes(result.maxBytes)}. This edited copy is ${formatBytes(state.bytes.byteLength)}. Use the browser version for larger files.`,
        "error"
      );
    } else {
      throw new Error("ChatGPT returned an unrecognized save result.");
    }
  } catch (error) {
    setStatus(errorMessage(error), "error");
  } finally {
    setBusy(false);
    drainQueue();
  }
}

function reloadFile(): void {
  if (!state || busy) return;
  if (state.dirty && !reloadArmed) {
    reloadArmed = true;
    setStatus("Select Discard changes? again to reload. Unsaved changes will be lost.", "error");
    render();
    return;
  }
  reloadArmed = false;
  if (host === "claude") {
    expandToPanel();
    picker.click();
    return;
  }
  void loadFile(state.file);
}

function openLocal(file: File | undefined): void {
  if (!file) return;
  void loadFile({ name: file.name, local: file });
}

if (host === "claude") {
  emptyCopy.textContent =
    "Choose or drop a video to check it for top-level AI metadata such as C2PA Content Credentials. It is read here in your browser.";
  pickArea.hidden = false;
  webHint.hidden = true;
  privacyCopy.textContent =
    "The video is read in your browser. It is not sent to Claude or to the AI Label Tool server.";
  saveButton.textContent = "Download cleaned copy";

  pickButton.addEventListener("click", () => {
    expandToPanel();
    picker.click();
  });
  app.addEventListener("hostcontextchanged", layOut);
  window.addEventListener("resize", layOut);
  layOut();
  picker.addEventListener("change", () => {
    openLocal(picker.files?.[0]);
    picker.value = "";
  });
  document.addEventListener("dragover", (event) => {
    event.preventDefault();
    empty.dataset.dragging = "true";
  });
  document.addEventListener("dragleave", (event) => {
    if (event.relatedTarget === null) delete empty.dataset.dragging;
  });
  document.addEventListener("drop", (event) => {
    event.preventDefault();
    delete empty.dataset.dragging;
    openLocal(event.dataTransfer?.files[0]);
  });
}

removeButton.addEventListener("click", () => void removeLabel());
saveButton.addEventListener("click", () => void saveFile());
reloadButton.addEventListener("click", reloadFile);
preview.addEventListener("error", () => {
  preview.hidden = true;
  previewFallback.hidden = false;
});
for (const link of webLinks) {
  link.addEventListener("click", (event) => {
    if (!connected) return;
    event.preventDefault();
    void app
      .openLink({ url: link.href })
      .then((result) => {
        if (result.isError) {
          setStatus(`${hostName} could not open the browser version.`, "error");
        }
      })
      .catch((error) => {
        setStatus(errorMessage(error), "error");
      });
  });
}

app.ontoolinput = (payload) => {
  if (host === "claude") return;
  const parsed = OpenAIFileEntrypointInputSchema.safeParse(payload?.arguments);
  if (!parsed.success) {
    setStatus("Open an MP4 or MOV file to begin.", "error");
    return;
  }

  pendingFile = parsed.data.file;
  if (connected) {
    const next = pendingFile;
    pendingFile = null;
    void loadFile(next);
  }
};

app.onteardown = async () => {
  loadSequence += 1;
  if (statusTimer !== undefined) window.clearTimeout(statusTimer);
  clearPreview();
  state = null;
  pendingFile = null;
  queuedFile = null;
  return {};
};

if (window.parent === window) {
  showEmpty();
  if (host === "chatgpt") setStatus("Open this editor from ChatGPT to load a video.", "info");
} else {
  void app
    .connect()
    .then(() => {
      connected = true;
      layOut();
      const next = pendingFile;
      pendingFile = null;
      if (next) void loadFile(next);
    })
    .catch((error) => {
      showEmpty();
      setStatus(errorMessage(error), "error");
    });
}
