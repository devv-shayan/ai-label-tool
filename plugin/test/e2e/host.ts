import {
  AppBridge,
  PostMessageTransport,
  type McpUiHostContext
} from "@modelcontextprotocol/ext-apps/app-bridge";
import { z } from "zod";

const FILE_URI = "file:///mock/sample.mp4";

type Mode = "save" | "readonly" | "nolabel" | "conflict" | "toolarge" | "cancel" | "nodownload";

type TestState = {
  mode: Mode;
  initialized: boolean;
  readCount: number;
  writeCount: number;
  originalBytes: Uint8Array;
  savedBytes: Uint8Array | null;
  downloadCount: number;
  downloadUri: string | null;
  reportedHeight: number | null;
  requestedModes: string[];
  lastWrite: {
    uri: string;
    ifMatch?: string;
    blob?: string;
    text?: string;
  } | null;
  errors: string[];
};

declare global {
  interface Window {
    __test: TestState;
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunk) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}

async function loadSample(name: string): Promise<Uint8Array> {
  const response = await fetch(`/samples/${name}`, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Could not load ${name}: HTTP ${response.status}`);
  }
  return new Uint8Array(await response.arrayBuffer());
}

async function main(): Promise<void> {
  const query = new URLSearchParams(location.search);
  const mode = (query.get("mode") ?? "save") as Mode;
  // Claude mode: no file entrypoint; the user picks the file and saves via ui/download-file.
  const claude = query.get("host") === "claude";
  const sampleName =
    mode === "nolabel"
      ? "sample-no-uuid.mp4"
      : query.get("sample") === "multi"
        ? "sample-multi-uuid.mp4"
        : "sample-c2pa.mp4";

  if (query.has("demo")) {
    const banner = document.getElementById("demo-banner");
    if (banner) {
      const labels: Record<Mode, string> = {
        save: "remove two top-level uuid boxes and save",
        readonly: "read-only file: editing is blocked",
        nolabel: "no top-level uuid boxes: nothing to change",
        conflict: "stale file conflict",
        toolarge: "host save limit",
        cancel: "download cancelled by the user",
        nodownload: "host without ui/download-file"
      };
      banner.innerHTML = `<strong>Local verification harness</strong> — ${labels[mode]} (simulates ChatGPT's file read/write API).`;
      banner.hidden = false;
    }
  }

  const initialBytes = await loadSample(sampleName);
  const state: TestState = {
    mode,
    initialized: false,
    readCount: 0,
    writeCount: 0,
    originalBytes: initialBytes,
    savedBytes: null,
    downloadCount: 0,
    downloadUri: null,
    reportedHeight: null,
    requestedModes: [],
    lastWrite: null,
    errors: []
  };
  window.__test = state;

  window.addEventListener("error", (event) => {
    state.errors.push(
      event.error instanceof Error ? event.error.message : event.message
    );
  });
  window.addEventListener("unhandledrejection", (event) => {
    state.errors.push(
      event.reason instanceof Error ? event.reason.message : String(event.reason)
    );
  });

  let hostContext: McpUiHostContext = {
    platform: "desktop",
    // Claude shows MCP Apps inline first and offers fullscreen.
    displayMode: claude ? "inline" : "fullscreen",
    ...(claude ? { availableDisplayModes: ["inline", "fullscreen"] } : {}),
    theme: "dark",
    locale: "en-US",
    containerDimensions: claude
      ? { width: 1100, maxHeight: 600 }
      : { width: 1100, height: 800 }
  };

  const bridge = new AppBridge(
    null,
    claude
      ? { name: "mock-claude", version: "2026.11" }
      : { name: "mock-chatgpt", version: "2026.10" },
    claude
      ? {
          serverResources: {},
          openLinks: {},
          // nodownload: a Claude client without ui/download-file.
          ...(mode === "nodownload" ? {} : { downloadFile: {} }),
          message: { text: {} }
        }
      : {
          experimental: { "openai/resource": {} },
          serverResources: {},
          openLinks: {},
          message: { text: {} },
          updateModelContext: { structuredContent: {} }
        },
    { hostContext }
  );

  let currentBytes = initialBytes;
  let currentEtag = "v1";

  bridge.onreadresource = async (params) => {
    state.readCount += 1;
    if (params.uri !== FILE_URI) {
      throw new Error(`Unknown resource: ${params.uri}`);
    }
    return {
      contents: [
        {
          uri: FILE_URI,
          mimeType: sampleName.endsWith(".mov") ? "video/quicktime" : "video/mp4",
          blob: bytesToBase64(currentBytes),
          _meta: {
            "openai/resource": {
              etag: currentEtag,
              writable: mode !== "readonly"
            }
          }
        }
      ]
    };
  };

  const writeSchema = z.object({
    method: z.literal("openai/resources/write"),
    params: z.object({
      uri: z.string(),
      blob: z.string().optional(),
      text: z.string().optional(),
      ifMatch: z.string().optional()
    })
  });

  bridge.setRequestHandler(
    writeSchema,
    async (request): Promise<never> => {
      state.writeCount += 1;
      state.lastWrite = request.params;

      if (mode === "toolarge") {
        return { outcome: "too-large", maxBytes: 1024 } as never;
      }

      if (mode === "conflict" || request.params.ifMatch !== currentEtag) {
        return { outcome: "conflict", etag: currentEtag } as never;
      }

      if (typeof request.params.blob !== "string") {
        throw new Error("The editor did not send a blob.");
      }

      currentBytes = base64ToBytes(request.params.blob);
      currentEtag = "v2";
      state.savedBytes = currentBytes;
      return { outcome: "saved", etag: currentEtag } as never;
    }
  );

  // Like Claude after a click: grant fullscreen (the side panel). The
  // nolabel run refuses, to exercise the compact inline card.
  bridge.onrequestdisplaymode = async ({ mode: requested }) => {
    state.requestedModes.push(requested);
    if (mode === "nolabel") return { mode: "inline" };
    hostContext = { ...hostContext, displayMode: requested };
    bridge.setHostContext(hostContext);
    return { mode: requested };
  };

  bridge.onsizechange = ({ height }) => {
    if (typeof height === "number") state.reportedHeight = height;
  };

  // nodownload: like a Claude client that does not implement ui/download-file.
  if (mode !== "nodownload") {
    bridge.ondownloadfile = async ({ contents }) => {
      state.downloadCount += 1;
      const item = contents[0];
      if (!item || item.type !== "resource" || !("blob" in item.resource)) {
        throw new Error("The editor did not send an embedded blob.");
      }
      state.downloadUri = item.resource.uri;
      state.savedBytes = base64ToBytes(item.resource.blob);
      return mode === "cancel" ? { isError: true } : {};
    };
  }

  bridge.oninitialized = () => {
    state.initialized = true;
    if (claude) {
      void (async () => {
        await bridge.sendToolInput({ arguments: {} });
        await bridge.sendToolResult({
          content: [{ type: "text", text: "Opened the AI Label Tool editor." }]
        });
      })().catch((error) => {
        state.errors.push(error instanceof Error ? error.message : String(error));
      });
      return;
    }
    void (async () => {
      await bridge.sendToolInput({
        arguments: {
          file: { name: sampleName, resourceUri: FILE_URI }
        }
      });
      await bridge.sendToolResult({
        content: [{ type: "text", text: `Opened ${sampleName}` }]
      });
    })().catch((error) => {
      state.errors.push(error instanceof Error ? error.message : String(error));
    });
  };

  const iframe = document.querySelector<HTMLIFrameElement>("#app");
  if (!iframe || !iframe.contentWindow) {
    throw new Error("The mock host iframe is missing.");
  }
  const appWindow = iframe.contentWindow;

  await bridge.connect(new PostMessageTransport(appWindow, appWindow));
  iframe.src = claude ? "/editor-claude.html" : "/editor.html";
}

void main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  const state = window.__test;
  if (state) {
    state.errors.push(message);
  } else {
    document.body.textContent = `Mock host failed: ${message}`;
  }
});
