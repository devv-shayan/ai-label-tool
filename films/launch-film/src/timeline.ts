// The single source of truth for time. Picture (src/acts), sound (src/sync.ts -> out/cues.json)
// and QA (scripts/grid-check.ts) all import this file, so a change here moves everything together.
// Think in bars and beats, never in seconds. Keep this file free of React and CSS imports:
// Node scripts load it directly.
import { holdFor, PACE, readingWindows, revealFor, wordCount, type PaceName } from './lib/pace';

export { PACE } from './lib/pace'; // grid-check checks COPY against the film's own pace numbers

export const FPS = 60;
export const BPM = 120;
export const W = 1920;
export const H = 1080;
/**
 * The film's pace (src/lib/pace.ts). crisp: the denser launch-film tempo, for a brief that asks
 * for energy (at 120 BPM). A 21 s film with 20 film words, five fragments, and a proof sequence.
 */
export const PACE_NAME: PaceName = 'crisp';

/** Frames per beat: 60 fps at 120 BPM -> 30 f. */
export const BEAT = (60 / BPM) * FPS;
export const BAR = BEAT * 4;
/**
 * Absolute frame of a grid position: bar is 1-based, beat 0-3, sub = 16ths within the beat.
 * b(3) is the downbeat of bar 3; b(2, 1, 2) is the "and" of beat 2 in bar 2.
 */
export const b = (bar: number, beat = 0, sub = 0) => Math.round(((bar - 1) * 4 + beat) * BEAT + sub * (BEAT / 4));

/** A choreography length written in 60 fps frames, converted to this film's fps. */
export const f60 = (frames: number) => Math.round((frames * FPS) / 60);

/** After the last bar the picture holds while the audio decays to digital silence. */
export const TAIL = FPS;

// Acts: contiguous, bar-aligned, [from, from + dur). Each act is its own composition in Root.tsx.
export const ACT = {
  attach: { from: b(1), dur: b(4) - b(1) }, // 0..360: the label arrives and attaches to the file
  remove: { from: b(4), dur: b(7) - b(4) }, // 360..720: the tool cuts it off, locally
  keep: { from: b(7), dur: b(11) + TAIL - b(7) }, // 720..1260: proof, mark flight, end card
};

export const TOTAL = b(11) + TAIL; // 10 bars (1200 f) + a 1 s tail

// Named sync points (absolute frames), all on the 16th grid. A cue that must sit off the grid
// carries a trailing `// offgrid: <reason>` comment, which grid-check accepts.
// Picture code reads these; src/sync.ts turns them into sound events.
export const CUE = {
  enter: b(1), // the label enters from the right; the first fragment rises
  land: b(1, 3), // the eyelet lands on the file card's top edge
  push: b(3), // the line has been read; the camera begins its push to the label
  pushPeak: b(3, 1), // the push's velocity peak (whoosh apex)
  meta1: b(3, 2), // "Adobe Firefly" resolves on the tag
  meta2: b(3, 3), // "trainedAlgorithmicMedia" resolves on the tag
  tool: b(4), // hard cut: the product window is already composed and found the label
  cursor: b(4, 1), // the cursor starts its human arc to the action
  click: b(4, 3), // the press: the cut begins
  cut: b(5), // the label is off; the tool confirms the file is clean
  upload: b(5, 1), // "No upload." — the file never left the machine
  drawer: b(6, 3), // the proof drawer starts rising over the preview
  proof: b(7), // the drawer has its first 190 px; the proof beat begins
  seat: b(7, 1, 2), // the drawer settles; cells begin arriving
  spread: b(7, 2), // the drawer opens to its full 300 px
  cell1: b(8), // frame 108 / hash unchanged
  cell2: b(8, 0, 2), // 288 / 288 timestamps match
  cell3: b(8, 3), // 0 B uploaded; the proof seal appears
  flight: b(9), // the seal leaves the drawer for the lockup; the window exits
  flightPeak: b(9, 1), // the seal's flight apex; the window's exit ends and the whoosh peaks
  lockup: b(9, 2), // the mark lands and the wordmark starts to resolve
  descriptor: b(10, 1), // "C2PA metadata, removed in-browser." (after the wordmark has been read)
  url: b(10, 3), // the URL
  end: b(11), // last bar line; TAIL follows
};

export type Copy = {
  id: string;
  text: string; // exactly what is on screen (\n separates lines)
  in: number; // first frame any of it is visible
  resolved: number; // first frame it is fully readable
  out: number; // first frame it starts to leave (TOTAL if it stays)
  kind?: 'copy' | 'ui'; // 'ui': a string the product shows (a typed command, code, a URL, an app label); not budgeted
  chain?: string; // the thought this fragment belongs to (fx/Chain renders a chain; grid-check checks its gaps)
  mode?: 'build' | 'replace'; // build: fragments append to one held line; replace: each takes the last one's place
};

const pace = PACE[PACE_NAME];

/**
 * One line of copy revealed word by word with this film's pace (the numbers <Words> uses), so
 * `resolved` is the frame its last word is fully in. `out` defaults to the pace's hold.
 */
export const line = (id: string, text: string, inF: number, out?: number): Copy => {
  const n = wordCount(text);
  const resolved = inF + f60(revealFor(n, pace));
  return { id, text, in: inF, resolved, out: out ?? resolved + f60(holdFor(n, pace)) };
};

/**
 * One thought as a chain of fragments, one COPY entry each (`<id>.1`, `<id>.2`, ...), rendered by
 * fx/Chain. A thought longer than 4 words arrives this way: 1-4 words per fragment, never a whole
 * sentence at once, with a picture beat between fragments (the product does what the fragment set
 * up). Give each fragment its first frame; `resolved` follows from the pace.
 *   build    fragments append to one held line, which re-centres; the line clears as a whole, at
 *            `out` (default: the last fragment's resolve plus the hold of the full line)
 *   replace  each fragment leaves (as a whole, over pace.exitDur) and has gone 6 f before the next
 *            one rises in its place.
 */
export const chain = (id: string, mode: 'build' | 'replace', fragments: [text: string, inF: number][], o: { out?: number } = {}): Copy[] => {
  const base = fragments.map(([text, inF], i) => ({ id: `${id}.${i + 1}`, text, in: inF, resolved: inF + f60(revealFor(wordCount(text), pace)), chain: id, mode }));
  const last = base[base.length - 1];
  if (!last) throw new Error(`timeline: chain "${id}" has no fragments`);
  const words = (list: { text: string }[]) => list.reduce((n, c) => n + wordCount(c.text), 0);
  if (mode === 'build') {
    const out = o.out ?? last.resolved + f60(holdFor(words(base), pace));
    return base.map((c) => ({ ...c, out }));
  }
  const leave = f60(pace.exitDur) + f60(6);
  return base.map((c, i) => ({ ...c, out: base[i + 1] ? base[i + 1].in - leave : (o.out ?? c.resolved + f60(holdFor(wordCount(c.text), pace))) }));
};

// Every on-screen word: the word budget (kind: 'ui' entries are counted apart), the hold check,
// and the text-flow checks (fragments, words on screen at once, copy rate, text share) read this.
export const COPY: Copy[] = [
  ...chain('attach', 'build', [['The label', CUE.enter], ['stays attached.', b(2)]], { out: CUE.push }),
  line('cut', 'Cut it off.', CUE.tool, CUE.cut + 10),
  line('upload', 'No upload.', CUE.upload, 660),
  line('frames', 'Same frames.', CUE.proof, 800),
  line('encode', 'No re-encode.', CUE.cell2, 940),
  // The wordmark's three words start on 6 f starts over 24 f, so the last word resolves on 1056:
  // a 24 f breath before the descriptor, with no drift from the default crisp stagger.
  { id: 'wordmark', text: 'AI Label Tool', in: CUE.lockup, resolved: 1056, out: TOTAL },
  line('descriptor', 'C2PA metadata, removed in-browser.', CUE.descriptor, TOTAL),
  // The URL is the product's own string, not budgeted; it reveals over 15 f and holds to the tail.
  { id: 'url', text: 'devv-shayan.github.io/ai-label-tool', in: CUE.url, resolved: 1185, out: TOTAL, kind: 'ui' },
];

/**
 * When each COPY entry is being read: [from, to) frame ranges by id (src/lib/pace.ts
 * readingWindows()). The one rule every check uses: export-cues.ts writes it into out/cues.json,
 * and grid-check, layout-audit, measure-speed and forensics read it.
 */
export const READ = readingWindows(COPY, pace, FPS, TOTAL);

/** One COPY entry by id; acts read their text and timing from here so the budget stays true. */
export const copy = (id: string): Copy => {
  const c = COPY.find((x) => x.id === id);
  if (!c) throw new Error(`timeline: no COPY entry "${id}"`);
  return c;
};

/** The fragments of one chain, in order of arrival. */
export const chainOf = (id: string): Copy[] => {
  const list = COPY.filter((x) => x.chain === id).sort((p, q) => p.in - q.in);
  if (!list.length) throw new Error(`timeline: no COPY chain "${id}"`);
  return list;
};
