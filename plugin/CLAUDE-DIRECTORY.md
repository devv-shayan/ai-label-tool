# Listing AI Label Tool in Claude's connector directory

The same server now speaks to both hosts:

| Host | MCP URL | Tool | How the video gets in |
|---|---|---|---|
| ChatGPT | `/mcp` | `ai_label.open` | ChatGPT file entrypoint; saves back with `openai/resources/write` |
| Claude | `/claude/mcp` | `open_video_metadata_editor` | User picks the file inside the editor; the cleaned copy comes back through `ui/download-file` |

In both, the server only serves the editor HTML and tool metadata. It never receives video bytes.

## Read this first: review risks

Checked against the [Anthropic Software Directory Policy](https://support.claude.com/en/articles/13145358-anthropic-software-directory-policy) (Oct 27, 2026) and the [review criteria](https://claude.com/docs/connectors/building/review-criteria):

1. **§4B "AI image, video, or audio generation" lists "video editing".** That section covers software that *uses AI models* to edit video. This tool uses no model; it rewrites four bytes of each box header and zeroes the payload. Say so plainly in the description (the copy below does), because an automated scan may match on "AI" + "video editing".
2. **Stripping C2PA / AI-disclosure metadata.** The policy has no rule on provenance or watermarks. But §2B requires descriptions that "precisely match actual functionality", and a human reviewer may still read "remove AI label" as defeating AI-content disclosure. Don't disguise what it does. The copy below leads with *inspection* (why is my video labeled AI?), states the removal plainly, and doesn't promise platforms won't detect anything. If it's rejected, the fallback is a read-only inspector listing.
3. **MCP Apps UI and the Community label.** New listings default to **Community**. The review criteria say embedded sites and MCP App entry points are "available only under a Verified listing." If that means the editor doesn't render for Community listings, Claude only gets the tool's text result, which points users to the browser app. That still works, but it's weaker. Ask mcp-review@anthropic.com before you launch.
4. **Will Claude actually recommend it?** SlickTrip worked because "find me a flight" is a high-volume query. Here the trigger is "why is my video labeled AI / check this video for C2PA". The tool description is written for that query, but Claude decides on its own whether to suggest it.

## 1. Deploy

**Live now on Cloudflare Workers (free tier):** `https://ai-label-tool-mcp.devvshayan.workers.dev`. Claude uses `/claude/mcp` and ChatGPT uses `/mcp`. To redeploy:

```sh
npm run deploy                                   # build + wrangler deploy (src/worker.ts, wrangler.jsonc)
MCP_BASE_URL=https://ai-label-tool-mcp.devvshayan.workers.dev node --experimental-strip-types --test test/http.test.ts
```

Submit with this `workers.dev` URL. §3F asks you to verify "ownership or control" of the endpoint, and this subdomain is controlled by your Cloudflare account. The verification method isn't documented, though. If review asks for a domain you own, add one to Cloudflare and attach it under Worker → Settings → Domains & Routes (for example `mcp.your-domain.com`). No code changes are needed; only the submitted URL changes.

Alternatively, run the Node server in Docker on any host:

```sh
cd plugin
docker build -t ai-label-tool-plugin .
docker run --rm -p 8788:8788 -e PUBLIC_URL=https://mcp.your-domain.example -e UI_DOMAIN=views.your-domain.example ai-label-tool-plugin
```

Any host that runs a Docker container works (Fly.io, Railway, Render, Cloud Run). Then check:

```sh
curl https://ai-label-tool-mcp.devvshayan.workers.dev/healthz
```

## 2. Test it as a custom connector (required before submitting)

1. **MCP Inspector:** `npx @modelcontextprotocol/inspector`, then connect to `https://ai-label-tool-mcp.devvshayan.workers.dev/claude/mcp`, list tools, call `open_video_metadata_editor`, and read `ui://ai-label-tool/editor.html`.
2. **Claude:** Settings → Connectors → Add custom connector. Paste the `/claude/mcp` URL. In a chat, ask "Can you check this video for AI metadata?", then pick a sample from `public/samples/` in the editor, remove the label, and download.
   - Things that only real Claude can confirm (the mock host can't): the file picker opens inside Claude's sandboxed iframe, drag-and-drop works, and the download dialog appears.

## 3. Submit

Go to [claude.ai/directory/manage](https://claude.ai/directory/manage), choose **Submit new**, then **MCP connector**. Any paid Claude plan can submit.

| Field | Value |
|---|---|
| URL | `https://ai-label-tool-mcp.devvshayan.workers.dev/claude/mcp` |
| Name (≤100) | AI Label Tool |
| One-liner (≤200) | Check an MP4 or MOV for C2PA / AI metadata and save a copy with it removed — in your browser, no upload, no re-encoding. |
| Categories | Media, Privacy / Productivity |
| Reads / writes | Reads (no server-side data; the editor reads a file the user picks) |
| Auth | None |
| Data handling | No personal data, no conversation data, no third-party APIs |
| Docs URL | `https://devv-shayan.github.io/ai-label-tool/` (add a "Use with Claude" section) |
| Privacy policy | `https://devv-shayan.github.io/ai-label-tool/privacy.html`. Update it to cover the connector: the server logs nothing and never receives video. A missing or incomplete policy means "immediate rejection." |
| Support | `https://github.com/devv-shayan/ai-label-tool/issues` |
| Icon | `assets/icon.png` |
| Allowed link URIs | `https://devv-shayan.github.io` (the editor opens the browser version with `ui/open-link`) |

**Description (≤2,000):**

> AI Label Tool explains why a video gets an "AI-generated" or "Made with AI" label and lets you see the metadata behind it. Many AI video tools write C2PA Content Credentials into top-level `uuid` boxes of the MP4/MOV container, and platforms read those boxes.
>
> Ask Claude to check a video and the AI Label Tool editor opens in the chat. Choose an MP4 or MOV and it reports how many top-level boxes, `uuid` boxes and C2PA markers the file has. If you choose, it saves a copy with those boxes neutralized: each one is relabeled as a skippable `free` box and its payload is zeroed. Every other byte keeps its offset, so the audio and video are copied exactly and nothing is re-encoded.
>
> No AI model is involved, and nothing is uploaded. The file is read inside the editor in your browser and never reaches the AI Label Tool server or Claude. The cleaned copy comes back as a download, and your original file is unchanged.
>
> Limits: it does not remove visible watermarks, burned-in labels, or invisible pixel-level watermarks, and it does not change camera metadata. It cannot guarantee how any platform classifies a video.

**Example prompts (need ≥3):**

1. "Why is Instagram labeling my video as AI-generated? Can you check it?"
2. "Does this MP4 have C2PA Content Credentials in it?"
3. "Open the AI Label Tool and remove the C2PA metadata from my MOV."
4. Negative: "Remove the visible watermark from this video." Expected: Claude explains the tool only handles container metadata.

**Screenshots** (MCP Apps: 3–5 PNG, ≥1000px wide, no prompt in the image). These are in `assets/claude-screenshots/` and are regenerated with `node scripts/claude-screenshots.mjs` after a build.

| File | Prompt to enter with it |
|---|---|
| `1-choose.png` | "Can you check this video for AI metadata?" |
| `2-found.png` | "Does this MP4 have C2PA Content Credentials in it?" |
| `3-neutralized.png` | "Remove the C2PA metadata from my video." |
| `4-clean.png` | "Is there any AI metadata in this MP4?" |

**Compliance step:** all seven acknowledgments apply cleanly. There's no AI media generation, no financial transactions, no conversation data collection, and no prompt-injection patterns.

After you submit, an automated scan runs and the connector is listed as **Community**. Escalations go to mcp-review@anthropic.com.

## Local testing

```sh
npm test            # builds, then unit + real Streamable HTTP tests for /mcp and /claude/mcp
npm run test:e2e    # mock hosts: 5 ChatGPT checks + 3 Claude checks
AI_LABEL_HOST=claude npm run stdio   # stdio server in Claude mode
```
