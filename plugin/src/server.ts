import { McpServer, ResourceTemplate } from "@modelcontextprotocol/server";
import {
  OpenAIFileEntrypointInputSchema,
  type OpenAIUiResourceMetadata,
  type OpenAIUiToolMetadata
} from "@openai/mcp-extensions/server";

export const EDITOR_URI = "ui://ai-label-tool/editor.html";
export const TOOL_NAME = "ai_label.open";
export const CLAUDE_TOOL_NAME = "open_video_metadata_editor";
const APP_MIME_TYPE = "text/html;profile=mcp-app";
const WEB_APP_URL = "https://devv-shayan.github.io/ai-label-tool/";

/**
 * Which chat host the server is built for. ChatGPT hands the editor a file
 * through its file entrypoint; Claude has no file entrypoint, so the editor
 * lets the user pick the video itself and returns the result as a download.
 */
export type HostVariant = "chatgpt" | "claude";

function normalizeDomain(value: string | undefined): string | undefined {
  const domain = value?.trim();
  if (!domain) return undefined;
  try {
    return new URL(domain).hostname;
  } catch {
    return domain;
  }
}

// `process` is absent on Cloudflare Workers unless nodejs_compat is on.
const uiDomain = normalizeDomain(
  typeof process === "undefined" ? undefined : process.env.UI_DOMAIN
);

let editorHtml: Promise<string> | undefined;

function readEditorHtml(): Promise<string> {
  editorHtml ??= import("node:fs/promises").then(({ readFile }) =>
    readFile(new URL("./editor.html", import.meta.url), "utf8")
  );
  return editorHtml;
}

/**
 * Claude may cache an MCP App's HTML by its ui:// URI, so the Claude tool
 * points at a URI that changes whenever the editor does (FNV-1a of the HTML).
 */
const editorUris = new Map<string, string>();

function versionedEditorUri(html: string): string {
  const known = editorUris.get(html);
  if (known) return known;
  let hash = 0x811c9dc5;
  for (let index = 0; index < html.length; index += 1) {
    hash ^= html.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  const uri = `ui://ai-label-tool/editor-${(hash >>> 0).toString(16).padStart(8, "0")}.html`;
  editorUris.set(html, uri);
  return uri;
}

function registerChatGptTool(server: McpServer): void {
  server.registerTool(
    TOOL_NAME,
    {
      title: "AI Label Tool",
      description:
        "Open an MP4 or MOV in the AI Label Tool editor to inspect and neutralize top-level uuid metadata boxes without re-encoding the media.",
      inputSchema: OpenAIFileEntrypointInputSchema,
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        openWorldHint: false
      },
      _meta: {
        ui: { resourceUri: EDITOR_URI },
        "openai/ui": {
          entrypoints: [{ type: "file", extensions: [".mp4", ".mov"] }]
        } satisfies OpenAIUiToolMetadata
      }
    },
    async ({ file }) => ({
      content: [
        {
          type: "text" as const,
          text: `Opened ${file.name} in the AI Label Tool editor.`
        }
      ]
    })
  );
}

function registerClaudeTool(server: McpServer, editorUri: string): void {
  server.registerTool(
    CLAUDE_TOOL_NAME,
    {
      title: "Open video metadata editor",
      description:
        "Open the AI Label Tool editor for an MP4 or MOV video. Use it when the user asks why a video is labeled or flagged as AI-generated, wants to check a video for C2PA / Content Credentials metadata, or wants to remove that container metadata. The user picks the video inside the editor; it is read in their browser and never sent to this server. The editor reports the top-level uuid and C2PA boxes it finds and can save a copy with them neutralized, without re-encoding. It does not touch visible watermarks, burned-in labels, or invisible pixel watermarks, and cannot guarantee how any platform classifies a video.",
      inputSchema: {},
      annotations: {
        title: "Open video metadata editor",
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false
      },
      _meta: {
        ui: { resourceUri: editorUri }
      }
    },
    async () => ({
      content: [
        {
          type: "text" as const,
          text: `Opened the AI Label Tool editor. Ask the user to choose an MP4 or MOV in the editor; the video is processed in their browser and is not sent to you or to the AI Label Tool server, so you will not see its contents. If the editor does not appear in this client, point them to the browser version at ${WEB_APP_URL}.`
        }
      ]
    })
  );
}

export async function createAiLabelServer(
  variant: HostVariant = "chatgpt",
  editorTemplate?: string
): Promise<McpServer> {
  const template = editorTemplate ?? (await readEditorHtml());
  const html = template.replace("<body>", `<body data-host="${variant}">`);
  const server = new McpServer({
    name: "ai-label-tool",
    title: "AI Label Tool",
    version: "0.2.0"
  });

  const claudeUri = variant === "claude" ? versionedEditorUri(html) : undefined;
  if (claudeUri) registerClaudeTool(server, claudeUri);
  else registerChatGptTool(server);

  const readEditor = async (uri: URL) => ({
    contents: [
      {
        uri: uri.href,
        mimeType: APP_MIME_TYPE,
        text: html,
        _meta: {
          ...(variant === "chatgpt"
            ? {
                "openai/ui": {
                  preferredDisplayMode: "fullscreen",
                  availableDisplayModes: ["fullscreen"]
                } satisfies OpenAIUiResourceMetadata,
                "openai/widgetDescription":
                  "Inspect and neutralize top-level AI metadata in an MP4 or MOV. The video and audio streams are not re-encoded."
              }
            : {}),
          ui: {
            prefersBorder: variant === "claude",
            ...(uiDomain ? { domain: uiDomain } : {})
          }
        }
      }
    ]
  });
  const metadata = { title: "AI Label Tool editor", mimeType: APP_MIME_TYPE };

  // The stable URI stays readable for clients holding an older tool list.
  server.registerResource("ai-label-tool-editor", EDITOR_URI, metadata, readEditor);
  if (claudeUri) {
    // Any versioned URI serves the current editor, so a client still holding
    // a URI from an earlier deploy keeps working instead of failing to load.
    server.registerResource(
      "ai-label-tool-editor-versioned",
      new ResourceTemplate("ui://ai-label-tool/editor-{version}.html", { list: undefined }),
      metadata,
      readEditor
    );
  }

  return server;
}
