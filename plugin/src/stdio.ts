import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { createAiLabelServer } from "./server.ts";

const variant = process.env.AI_LABEL_HOST === "claude" ? "claude" : "chatgpt";

serveStdio(async () => await createAiLabelServer(variant));
