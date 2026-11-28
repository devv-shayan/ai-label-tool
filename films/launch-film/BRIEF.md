# Brief: AI Label Tool Launch Film

## Spec
`1920x1080@60, 21s, 120BPM, 10 bars + 60f tail, pace: crisp, audio: earshot kit (crisp), no music`

- **Film:** `Film` in `src/index.ts`; 1260 frames at 60 fps.
- **Acts:** attach `0-359`, remove `360-719`, keep `720-1259`.
- **Sound:** effects only, 24 cues / 22 sound events cut to the picture. Master `-16 LUFS`, `-2.27 dBTP`, LRA 9.6 LU. No music bed.

## Product
- **Name:** AI Label Tool
- **URL:** https://devv-shayan.github.io/ai-label-tool/
- **What it does:** Removes synthetic-media provenance metadata (C2PA / Adobe Content Credentials, including `trainedAlgorithmicMedia` assertions) from MP4 and MOV files in the browser. The media payload is zeroed and the C2PA boxes are freed. No upload, no telemetry, instant download.
- **What it does not do:** It does not paint out a burned-in, visible badge in the pixels. The white hang tag in the film is the physical metaphor for the metadata box; the cut removes the provenance, not a rendered watermark.
- **Audience:** Video creators, editors, and short-form publishers who use AI enhancement or b-roll and need to clear provenance metadata before delivery.

## Brand-Supplied Choices (Official Brand Exceptions)
- **Accent:** `#C6F24E` (lime strike vector), taken from the site's `favicon.svg` and CSS variables. Used for the slash in the mark, the cut line, the CLEAN chip, the proof values, and the `AI label removed` heading.
- **Stage:** dark theme (`#0A0A0A` ground, `#161616` surfaces, `#FFFFFF` ink), matching the site's dark UI.
- **Typeface:** Inter Variable (`@fontsource-variable/inter`), the site's official sans.
- **Mark:** the official favicon hang tag: tag body, eyelet, and lime diagonal slash. The film's brand mark is the outline variant; the Act 1 label is the white filled variant with the `AI` stamp, `C2PA`, generator, and assertion text.
- **Recorded markers:** `src/brand/tokens.ts` carries `cinetic:brand-supplied dark stage #0A0A0A with lime strike accent #C6F24E` and `cinetic:brand-supplied accent: the diagonal strike vector cutting AI labels`.

## Story and Copy
The label attaches to `take_042.mp4`; the tool cuts it off locally; the frames and streams are untouched; the proof seal becomes the brand mark.

| Frame | Copy | Job |
| --- | --- | --- |
| 0 / 120 | The label + stays attached. | name the situation; the tag lands at 90 |
| 360 | Cut it off. | hard cut into the tool; resolved 398 |
| 510 | No upload. | the clean state; resolved 542 |
| 720 | Same frames. | the proof sheet peeks; resolved 752 |
| 855 | No re-encode. | the three proof cells; resolved 887 |
| 1020 | AI Label Tool | the seal becomes the mark; resolved 1056 |
| 1110 | C2PA metadata, removed in-browser. | descriptor; resolved 1154 |
| 1170 | devv-shayan.github.io/ai-label-tool | URL, white, resolved 1185 |

- **Film words:** 20. **UI words:** 1 (the URL). Within the 35-word launch cap.
- **On screen at once:** at most 7 words. One word per second at crisp pace. No stacked taglines, no eyebrow, no `Introducing`.

## Real Product Numbers
`take_042.mp4` · MP4 · 84.2 MB · 3840 × 2160 · 24 fps · 00:12.000 · 288 frames. Manifest: `AI generated`, `Adobe Firefly`, `trainedAlgorithmicMedia`, `0 B` payload, `0` boxes, `Payload zeroed · box free`. Proof cells: frame `108` / `9F3A7C21` / `hash unchanged`; `288 / 288` / `frame timestamps match`; `0 B` / uploaded. The tool is `Local only`; status is `CLEAN`; result is `AI label removed` / `Frames untouched.` with `Download video`.

## Hard Bans (cinetic contract)
- No stacked taglines, no "Introducing…", no eyebrow kickers.
- No serif or italic type.
- No warm paper (beige/cream/tan/orange/amber) or purple/indigo gradients.
- No emoji, stock icons, sparkles, glitter, particles, or fake AI glows.
- No bouncy overshoot on text.
- No visible-label erasure claim; no invented product capability.

## Deliverables
- `out/film.mp4` - blurred master, 1920×1080@60, BT.709, AAC 320k.
- `out/preview.mp4` - fast preview with the same picture and audio timing.
- `out/cues.json` - 24 cues, 22 sound events, 9 copy entries.
- `out/qa/` - probe, sync, forensics, AV audit, contact sheet, and listen reports.
