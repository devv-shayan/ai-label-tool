import { createServer } from "node:http";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as NodeReadableStream } from "node:stream/web";
import { cors, createRoute } from "./routes.ts";

const route = createRoute();

const publicOrigin = process.env.PUBLIC_URL
  ? new URL(process.env.PUBLIC_URL).origin
  : null;
const port = Number(process.env.PORT ?? 8788);
const host = process.env.HOST ?? "127.0.0.1";

const server = createServer(async (request, response) => {
  if (request.method === "OPTIONS") {
    response.writeHead(204, cors);
    response.end();
    return;
  }

  try {
    const headers = new Headers();
    for (const [name, value] of Object.entries(request.headers)) {
      if (value !== undefined) {
        headers.set(name, Array.isArray(value) ? value.join(", ") : value);
      }
    }

    const body =
      request.method && !["GET", "HEAD"].includes(request.method)
        ? Readable.toWeb(request)
        : undefined;

    const webRequest = new Request(
      new URL(
        request.url ?? "/",
        publicOrigin ?? `http://${request.headers.host ?? "localhost"}`
      ),
      {
        method: request.method ?? "GET",
        headers,
        ...(body
          ? {
              body: body as ReadableStream,
              duplex: "half"
            }
          : {})
      } as RequestInit
    );

    const webResponse = await route(webRequest);
    response.writeHead(webResponse.status, {
      ...cors,
      ...Object.fromEntries(webResponse.headers)
    });

    if (webResponse.body) {
      await pipeline(
        Readable.fromWeb(webResponse.body as NodeReadableStream<Uint8Array>),
        response
      );
    } else {
      response.end();
    }
  } catch (error) {
    console.error("MCP request failed", error);
    if (response.headersSent) response.destroy();
    else {
      response.writeHead(500, cors);
      response.end("The AI Label Tool MCP server could not complete the request.\n");
    }
  }
});

server.on("error", (error) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`AI Label Tool MCP server failed: ${message}`);
  process.exitCode = 1;
});

server.listen(port, host, () => {
  console.log(`AI Label Tool MCP server is ready at http://${host}:${port}/mcp (ChatGPT) and http://${host}:${port}/claude/mcp (Claude)`);
});
