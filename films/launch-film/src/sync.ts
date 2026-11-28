// The sound events of the film, computed from the picture code. scripts/export-cues.ts calls the
// default export and writes out/cues.json; scripts/audio/score.py voices each event with the
// film's sound kit (audio/kit.json: the earshot take for its kind) on its exact frame (schema,
// roles and recipes: references/sound.md).
//
// Effects only, no music. The film has four classes of sound: type (one soft text per fragment,
// on the frame its last word comes to rest), the physical label (its landing, the cut, the seal),
// the tool's discrete state (click, confirmation, proof cells), and the drawer's two moves. The
// camera and the cursor's travel are silent; the end card reads in near-silence after the lockup.
import { ATTACH_SIZE, PUSH_MOVE } from './acts/Act1';
import { DRAWER_OPEN, DRAWER_RISE } from './acts/Act2';
import { chainResolves } from './fx/Chain';
import { arrive, arriveK, E } from './lib/anim';
import { peak, settleOf } from './lib/sync';
import { ACT, CUE, FPS, PACE, PACE_NAME, TOTAL, copy, f60 } from './timeline';

export type Kind =
  | 'tick' | 'tock' | 'hit' | 'land' | 'pop' | 'whoosh' | 'riser'
  | 'drop' | 'key' | 'click' | 'snap' | 'swell' | 'bell' | 'suck' | 'text';

export type SoundEvent = {
  f: number; // absolute frame the sound belongs on (fractional is fine)
  kind: Kind;
  weight?: number; // 0..2, 1 = normal; scales level (and size for whoosh and land)
  pan?: number; // -1 left .. +1 right from screen x; score.py keeps effects within +-0.15, a whoosh travels the full amount
  pitch?: number | string; // MIDI number or "Eb6"; omit and score.py picks a tone in key
  apexFrac?: number; // whoosh / suck: where in its length the loudest point sits (lands on f)
  dur?: number; // frames: whoosh, riser, swell and suck length
  variant?: string; // key: 'word' | 'space' | 'return' | 'back'; tick: 'crisp'; click: 'confirm'; land: 'light'; bell: 'motif'; pop: 'down'
  id?: string; // a name for QA reports
};

/** Seconds to frames, for sound lengths. */
const sec = (s: number) => Math.round(s * FPS);
/** A move from frame a to b on `ease`: whoosh as long as the move with its apex on the velocity peak. */
const move = (m: { from: number; to: number; ease: (t: number) => number }, weight: number, pan: number, id: string): SoundEvent => {
  const apex = peak(m.from, m.to, m.ease);
  // An ease-out's fastest frame is its first: keep the whoosh's peak just inside the move so the
  // sound starts with the motion instead of before it (score.py requires 0 < apexFrac < 1).
  const raw = (apex - m.from) / (m.to - m.from);
  const frac = Math.min(0.85, Math.max(0.15, raw));
  return {
    f: m.from + frac * (m.to - m.from),
    kind: 'whoosh',
    weight,
    pan,
    dur: Math.max(sec(0.3), m.to - m.from),
    apexFrac: frac,
    id,
  };
};

const pace = PACE[PACE_NAME];

/** Where a <Words> fragment's last word comes to rest at `size`: the text sound's frame. */
const textAt = (c: { in: number; text: string }, size: number) => {
  const n = c.text.split(/\s+/).filter(Boolean).length;
  const last = c.in + f60((n - 1) * pace.stagger);
  const dur = f60(pace.wordDur);
  const k = arriveK(pace.rise * size, dur, E.out);
  return settleOf(last, last + dur, (t) => arrive(E.out(t), k));
};

/** The act a frame belongs to, so QA reports read "remove:click" rather than a bare frame. */
const actOf = (f: number) => Object.entries(ACT).find(([, a]) => f >= a.from && f < a.from + a.dur)?.[0] ?? 'tail';

export default function cues(): SoundEvent[] {
  const ev: SoundEvent[] = [];

  // ACT 1 - the label. One soft text sound per fragment of the attach line; the tag's own landing
  // on the file edge; two tiny ticks as its provenance prints on the tag.
  chainResolves('attach', { size: ATTACH_SIZE }).forEach((f, i) =>
    ev.push({ f, kind: 'text', weight: 0.8, pan: -0.15 + 0.15 * i, id: `attach-text${i + 1}` }),
  );
  ev.push({ f: CUE.land, kind: 'land', variant: 'light', weight: 0.95, pan: 0.12, id: 'label-land' });
  // The push into the printed provenance is the act's one camera move; a low, long air under it
  // fills the hold without becoming a bed. Its apex sits on the move's velocity peak.
  ev.push(move(PUSH_MOVE, 0.32, 0, 'label-push'));
  ev.push({ f: CUE.meta1, kind: 'tick', weight: 0.42, pan: 0.12, id: 'meta-generator' });
  ev.push({ f: CUE.meta2, kind: 'tick', weight: 0.46, pan: 0.12, id: 'meta-assertion' });

  // ACT 2 - the cut. The hard cut into the tool is one dry hit; the click is the user's; the label's
  // severance is one whoosh whose apex lands as the lime line finishes and the halves start to fall;
  // the tool's confirmation is a clean tock. "No upload." gets its single text sound.
  ev.push({ f: CUE.tool, kind: 'hit', weight: 0.75, pan: 0, id: 'cut-to-tool' });
  ev.push({ f: CUE.click, kind: 'click', variant: 'confirm', weight: 0.95, pan: 0.15, id: 'remove-click' });
  // The severance is one short snap as the lime line finishes (462); the clean state confirms on
  // CUE.cut with the only heavy element, so the reveal resolves on one sound, not a stack.
  ev.push({ f: 462, kind: 'snap', weight: 0.6, pan: 0.25, id: 'label-cut' });
  ev.push({ f: CUE.cut, kind: 'hit', weight: 0.8, pan: 0.12, id: 'clean-confirm' });
  ev.push({ f: textAt(copy('upload'), 96), kind: 'text', weight: 0.8, pan: -0.05, id: 'no-upload' });

  // The proof sheet: it rises on CUE.drawer, catches at its 190 px peek, then opens to full height.
  // A soft whoosh each way; the catch is the only tick. Nothing else lands under the rise.
  ev.push(move(DRAWER_RISE, 0.55, 0, 'proof-rise'));
  ev.push({ f: CUE.proof, kind: 'tock', weight: 0.38, pan: 0, id: 'proof-catch' });
  ev.push(move(DRAWER_OPEN, 0.4, 0, 'proof-open'));

  // ACT 3 - proof. The three cells are values, not illustrations: a tick as each resolves, softened
  // under the copy, with the third (0 B uploaded) carrying the seal.
  ev.push({ f: CUE.cell1, kind: 'tick', weight: 0.4, pan: -0.1, id: 'proof-frame' });
  ev.push({ f: CUE.cell2, kind: 'tick', weight: 0.4, pan: 0, id: 'proof-stamps' });
  ev.push({ f: CUE.cell3, kind: 'tick', weight: 0.55, pan: 0.12, id: 'proof-upload' });
  ev.push({ f: textAt(copy('frames'), 96), kind: 'text', weight: 0.7, pan: -0.1, id: 'same-frames' });
  ev.push({ f: textAt(copy('encode'), 96), kind: 'text', weight: 0.7, pan: -0.1, id: 'no-reencode' });

  // The seal leaves the drawer for the lockup, the window exits underneath it, and the mark lands
  // with one clean hit on 1056 (the wordmark's resolved frame); the whoosh peaks on CUE.flightPeak.
  // No ticks through the end card.
  ev.push(move({ from: CUE.flight, to: CUE.lockup, ease: E.carry }, 1, 0.1, 'seal-flight'));
  ev.push({ f: copy('wordmark').resolved, kind: 'hit', weight: 0.3, pan: 0, id: 'lockup' });
  // The address resolves as its own quiet tick, so the end card does not sit under three seconds
  // of dead air. It is the last sound; the URL then holds in near-silence.
  ev.push({ f: copy('url').resolved, kind: 'tick', weight: 0.4, pan: 0, id: 'url' });

  for (const e of ev) {
    if (!(e.f >= 0 && e.f < TOTAL)) throw new Error(`sync: ${e.id} at f=${e.f} is outside the film (0..${TOTAL - 1})`);
    e.id = `${actOf(e.f)}:${e.id}`;
  }
  return ev;
}
