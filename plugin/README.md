# AI Label Tool — ChatGPT plugin

This package is the **ChatGPT desktop file editor** for AI Label Tool. It opens an `.mp4` or `.mov` from a chat, neutralizes its top-level `uuid` metadata boxes, and saves the edited file back through ChatGPT.

The existing browser app in `../public/` remains the web and mobile version.

**Claude:** the same server also serves a Claude connector at `/claude/mcp`. Claude has no file entrypoint, so the editor lets the user pick the video and returns the cleaned copy as a download. See [CLAUDE-DIRECTORY.md](CLAUDE-DIRECTORY.md) for deployment and directory submission.

## What is current as of October 2026

- File entrypoints and file resources are **desktop-only**. Sidebar apps and panels have broader support, but the file editor is the desktop path.
- File reads use MCP `resources/read` with `representation: "blob"`.
- File saves use the OpenAI MCP Extensions `openai/resources/write` method. The result is `saved`, `conflict`, or `too-large`.
- The widget is rendered from an MCP App resource and runs in ChatGPT's sandbox. The plugin server serves the HTML and tool metadata only; it never receives the video bytes.

## Build

```sh
cd plugin
npm install
npm run build
npm test
npm run typecheck
```

The build writes:

- `dist/editor.html` — self-contained editor widget
- `dist/http.js` — remote Streamable HTTP MCP server
- `dist/stdio.js` — local stdio MCP server for desktop/plugin testing

## Run locally

```sh
npm start
```

The MCP endpoint is `http://127.0.0.1:8788/mcp`. Health check: `http://127.0.0.1:8788/healthz`.

For the ChatGPT desktop app, a local server is not directly reachable. Use **Secure MCP Tunnel** for the local endpoint, or deploy `dist/http.js` behind a public HTTPS origin.

```sh
PORT=8788 HOST=127.0.0.1 PUBLIC_URL=https://your-domain.example npm start
```

`PUBLIC_URL` is optional; it fixes the origin used when the Node HTTP adapter builds a Web `Request`.

To deploy the bundled server with Docker:

```sh
docker build -t ai-label-tool-plugin .
docker run --rm -p 8788:8788 -e PUBLIC_URL=https://your-domain.example ai-label-tool-plugin
```

The image contains only `dist/`; the MCP server is bundled and does not need production dependencies at runtime.

## Connect as a custom MCP app

1. Start the server locally behind Secure MCP Tunnel, or deploy it publicly.
2. In ChatGPT, open **Plugins → + → Add custom MCP server**.
3. Enter the MCP URL, for example `https://your-domain.example/mcp`.
4. Review the warning and choose **Create as a plugin**.
5. In ChatGPT desktop, open an `.mp4` or `.mov` file. The AI Label Tool editor should appear as the file viewer.
6. Remove the label and save. Download the updated file from the chat.

There is no Developer Mode step in the current custom MCP flow. File editing is still rolling out and depends on the account, workspace policy, and host version; file entrypoints require ChatGPT desktop.

## Local plugin manifest

`plugin.json` is the portable Agent Plugins manifest. `mcp.json` points at the local stdio server for desktop testing. For a public submission, replace the stdio entry with the hosted Streamable HTTP endpoint:

```json
{
  "$schema": "https://agent-plugins.org/schemas/1.0.0/mcp.schema.json",
  "mcpServers": {
    "ai-label-tool": {
      "type": "streamable-http",
      "url": "https://your-domain.example/mcp"
    }
  }
}
```

For public submission, the MCP endpoint must be public HTTPS and pass domain verification. A dedicated UI origin and custom domain are required for a UI plugin; `github.io` is not suitable for that requirement. When you have that hostname, set `UI_DOMAIN` so the resource metadata includes `_meta.ui.domain`:

```sh
UI_DOMAIN=views.your-domain.example npm start
```

## How removal works

For each top-level `uuid` box:

1. Change the box type from `uuid` to `free`.
2. Zero the payload after the box header.
3. Leave the box size and every following byte in place.

This preserves the `moov` chunk offsets and keeps the file playable. The video and audio streams are copied byte-for-byte; nothing is re-encoded.

The editor does **not** remove visible watermarks, platform badges, burned-in labels, or camera metadata. It also does not make a video "undetectable." Say that the top-level container metadata was neutralized.

## Privacy wording

Use this wording:

> The AI Label Tool server never receives the video. ChatGPT reads and saves the file.

Do not use:

> Nothing is uploaded.

The video is already in ChatGPT because the user opened or attached it. The plugin server is never given the bytes.

## Public submission notes

- File entrypoints are desktop-only, so list the plugin as desktop-first and point web/mobile users at the browser app.
- C2PA removal is policy-sensitive. Describe the product as a metadata/privacy editor, not an evasion tool. A read-only inspector mode is a lower-risk first listing.
- Review requires 5 positive and 3 negative test cases, a demo video, privacy policy, terms, verified identity, and desktop + mobile coverage.
- The launch film is not part of this package and should not be rebuilt for submission.
