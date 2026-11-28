import { createMcpHandler } from "@modelcontextprotocol/server";
import { createAiLabelServer } from "./server.ts";

export const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, MCP-Protocol-Version, MCP-Session-Id, MCP-Method, MCP-Name, Last-Event-ID",
  "Access-Control-Expose-Headers": "MCP-Session-Id, MCP-Protocol-Version",
  "Cache-Control": "no-store"
};

/**
 * Builds the request router shared by the Node server and the Cloudflare
 * Worker. Pass the editor HTML where there is no filesystem to read it from.
 */
export function createRoute(
  editorHtml?: string
): (request: Request) => Promise<Response> {
  const mcp = createMcpHandler(
    async () => await createAiLabelServer("chatgpt", editorHtml),
    { legacy: "stateless" }
  );
  const claudeMcp = createMcpHandler(
    async () => await createAiLabelServer("claude", editorHtml),
    { legacy: "stateless" }
  );

  return async (request) => {
    const url = new URL(request.url);

    if (url.pathname === "/mcp") {
      return mcp.fetch(request);
    }

    if (url.pathname === "/claude/mcp") {
      return claudeMcp.fetch(request);
    }

    if (url.pathname === "/healthz") {
      return new Response("ok\n", {
        headers: { "Content-Type": "text/plain; charset=utf-8" }
      });
    }

    if (url.pathname === "/" && request.method === "GET") {
      return new Response(
        "AI Label Tool MCP server\nChatGPT: connect at /mcp. Claude: connect at /claude/mcp.\nThe server serves the editor UI and tool metadata only; it never receives video bytes.\n",
        { headers: { "Content-Type": "text/plain; charset=utf-8" } }
      );
    }

    return new Response("Not found\n", { status: 404 });
  };
}
