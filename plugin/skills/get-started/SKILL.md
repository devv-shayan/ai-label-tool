---
name: get-started
description: Set up AI Label Tool in ChatGPT desktop and open the first MP4 or MOV video in the file editor.
---

# Get started with AI Label Tool

AI Label Tool is a **ChatGPT desktop file editor** for `.mp4` and `.mov` videos. It inspects top-level container metadata and neutralizes C2PA-style `uuid` boxes without re-encoding the video or audio.

The browser app at <https://devv-shayan.github.io/ai-label-tool/> remains available for web and mobile use.

## First run

1. Install AI Label Tool from the ChatGPT desktop plugin directory.
2. Start a new chat in a thread that runs locally.
3. Attach an `.mp4` or `.mov` file, or open one from the chat.
4. Choose **AI Label Tool** when the file entrypoint appears.
5. Review the top-level box counts and the video preview.
6. If the file is writable and has top-level `uuid` boxes, select **Remove AI label**, then **Save changes**.
7. Download the updated file from the chat.

## What the editor changes

- It finds top-level `uuid` boxes, including C2PA boxes.
- It relabels each one as a skippable `free` box and zeroes its payload.
- It saves the edited container back through ChatGPT.
- Every following byte keeps its original offset, so the video and audio streams are not re-encoded.

## What it does not change

- Visible watermarks, burned-in labels, or platform badges.
- Camera metadata or metadata inside the encoded media stream.
- Files that ChatGPT opens read-only. Download those and use the browser version, or open a writable copy.

Do not describe the result as "undetectable." Say that the top-level container metadata was neutralized and the media streams were not re-encoded.
