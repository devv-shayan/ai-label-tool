---
name: remove-ai-label
description: Inspect or remove top-level C2PA-style AI metadata from an MP4 or MOV opened in the AI Label Tool file editor.
---

# Remove an AI label from a video

Use this skill when the user wants to inspect or remove embedded AI provenance metadata from an MP4 or MOV.

## What the editor does

- Reads the opened video through ChatGPT's file resource API.
- Finds top-level `uuid` boxes, including C2PA boxes.
- Relabels each top-level `uuid` box as a skippable `free` box and zeroes its payload.
- Saves the edited file back through ChatGPT with `openai/resources/write`.

The video and audio streams are not re-encoded. Every following byte keeps its original offset.

## How to use it

1. In ChatGPT desktop, open or attach an `.mp4` or `.mov` file.
2. Open the file with AI Label Tool. The matching file entrypoint opens the editor.
3. Review the box counts and preview.
4. Select **Remove AI label**, then **Save changes**.
5. Download the updated file from the chat.

## Limits and wording

- Do not claim that visible watermarks, burned-in labels, platform badges, or camera metadata were removed.
- Do not claim the result is "undetectable." Say that the top-level container metadata was neutralized.
- If ChatGPT reports a `too-large` save limit, use the browser version at https://devv-shayan.github.io/ai-label-tool/.
- File entrypoints are desktop-only. On web or mobile, use the browser version.
- The AI Label Tool server never receives the video. ChatGPT reads and writes the file. Do not say the video is never uploaded to ChatGPT.
