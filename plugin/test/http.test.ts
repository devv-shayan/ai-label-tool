import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { after, before, test } from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";

// Exercises the built server (npm run build first) over real Streamable HTTP.
// Set MCP_BASE_URL to test a running deployment (e.g. the Worker) instead.
const port = 8790 + Math.floor(Math.random() * 100);
const base = process.env.MCP_BASE_URL ?? `http://127.0.0.1:${port}`;
let child: ReturnType<typeof spawn> | undefined;

before(async () => {
  if (process.env.MCP_BASE_URL) return;
  child = spawn(process.execPath, [new URL("../dist/http.js", import.meta.url).pathname], {
    env: { ...process.env, PORT: String(port), HOST: "127.0.0.1" },
    stdio: ["ignore", "pipe", "inherit"]
  });
  const server = child;
  await new Promise<void>((resolve, reject) => {
    server.stdout?.on("data", (chunk) => {
      if (String(chunk).includes("ready")) resolve();
    });
    server.once("exit", (code) => reject(new Error(`server exited with ${code}`)));
  });
});

after(() => {
  child?.kill();
});

async function connect(path: string): Promise<Client> {
  const client = new Client({ name: "test", version: "1.0.0" });
  await client.connect(new StreamableHTTPClientTransport(new URL(path, base)));
  return client;
}

test("/claude/mcp exposes one annotated tool and the Claude editor", async () => {
  const client = await connect("/claude/mcp");
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((tool) => tool.name), ["open_video_metadata_editor"]);
  const [tool] = tools;
  assert.equal(tool.annotations?.readOnlyHint, true);
  assert.equal(tool.annotations?.destructiveHint, false);
  assert.ok(tool.title);
  assert.deepEqual(Object.keys(tool.inputSchema.properties ?? {}), []);
  const resourceUri = (tool._meta?.ui as { resourceUri: string }).resourceUri;
  assert.match(resourceUri, /^ui:\/\/ai-label-tool\/editor-[0-9a-f]{8}\.html$/, "Claude's editor URI is content-versioned");
  const legacy = await client.readResource({ uri: "ui://ai-label-tool/editor.html" });
  assert.match((legacy.contents[0] as { text: string }).text, /<body data-host="claude">/, "the old URI still resolves");
  const stale = await client.readResource({ uri: "ui://ai-label-tool/editor-deadbeef.html" });
  assert.match((stale.contents[0] as { text: string }).text, /<body data-host="claude">/, "a URI from an earlier deploy still resolves");

  const result = await client.callTool({ name: tool.name, arguments: {} });
  assert.match(JSON.stringify(result.content), /not sent to you or to the AI Label Tool server/);

  const { contents } = await client.readResource({ uri: resourceUri });
  const html = (contents[0] as { text: string }).text;
  assert.match(html, /<body data-host="claude">/);
  assert.equal(contents[0].mimeType, "text/html;profile=mcp-app");
  assert.equal(contents[0]._meta?.["openai/ui"], undefined);
  await client.close();
});

test("/mcp keeps the ChatGPT file entrypoint tool", async () => {
  const client = await connect("/mcp");
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map((tool) => tool.name), ["ai_label.open"]);
  const { contents } = await client.readResource({ uri: "ui://ai-label-tool/editor.html" });
  assert.match((contents[0] as { text: string }).text, /<body data-host="chatgpt">/);
  await client.close();
});
