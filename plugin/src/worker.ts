// Cloudflare Workers entry. Workers have no filesystem, so the built editor
// HTML is bundled in as text (see wrangler.jsonc). Run `npm run build` first.
import editorHtml from "../dist/editor.html";
import { cors, createRoute } from "./routes.ts";

const route = createRoute(editorHtml);

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }

    try {
      const response = await route(request);
      const headers = new Headers(response.headers);
      for (const [name, value] of Object.entries(cors)) headers.set(name, value);
      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers
      });
    } catch (error) {
      console.error("MCP request failed", error);
      return new Response(
        "The AI Label Tool MCP server could not complete the request.\n",
        { status: 500, headers: cors }
      );
    }
  }
};
