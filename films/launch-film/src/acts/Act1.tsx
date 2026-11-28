import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { C, TYPE } from '../brand/tokens';
import { Chain } from '../fx/Chain';
import { E, lmix, mix, prog, squash } from '../lib/anim';
import { camera, lc } from '../lib/camera';
import { LabelTag } from '../product/Tag';
import { VideoCard } from '../product/VideoCard';
import { ACT, CUE } from '../timeline';

// ACT 1 - the object. A 4K file sits on the dark stage with the label already hanging over its
// top edge; the label is a physical thing, a white hang tag with an eyelet, the "AI" stamp, and
// (once the camera has pushed in) the provenance printed on it. Nothing is explained yet: the
// first line names the situation while the tag swings in and catches the file's edge.
//
// The tag enters from frame right, hooks onto the card at CUE.land, and holds. On the downbeat of
// bar 3 the camera pushes into its printed metadata (Adobe Firefly, trainedAlgorithmicMedia), so
// the last thing Act 1 leaves us with is the claim the tool is about to remove. Hard cut to the
// tool on CUE.tool.

/** The attach line's size (px): one display line, left-aligned above the file. */
export const ATTACH_SIZE = 96;

/** The label's ink height (px); width is always 2x. */
const TAG_H = 220;
const TAG = { x: 960, y: 182 };
const EYELET = { x: 0.17 * 2 * TAG_H, y: 0.5 * TAG_H };
const ENTER = { x: 1920, y: 150 };

/** The tag's entrance and hook, exported so src/sync.ts can put the landing on its contact frame. */
export const TAG_FLIGHT = { from: CUE.enter, to: CUE.land, ease: E.out };
/** The camera push (240..300), whose velocity peak is CUE.pushPeak. */
export const PUSH_MOVE = { from: CUE.push, to: CUE.meta1, ease: E.inOut };
const PUSH_K = 1.135;
const CREEP_K = 1.015;

export const Act1: React.FC = () => {
  const f = useCurrentFrame();

  // --- camera ---------------------------------------------------------------------------------
  // A barely-there creep keeps the read alive; at CUE.push the shot commits to the label, moving
  // its anchor and its scale together on E.inOut so the loudest point is CUE.pushPeak.
  const push = prog(f, PUSH_MOVE.from, PUSH_MOVE.to, PUSH_MOVE.ease);
  const before = camera({ ax: 960, ay: 540, sx: 960, sy: 540, k: lmix(1, CREEP_K, prog(f, 0, CUE.push, E.linear)) });
  const pushed = camera(lc(
    { ax: 960, ay: 540, sx: 960, sy: 540, k: CREEP_K },
    { ax: 1180, ay: 292, sx: 960, sy: 540, k: PUSH_K },
    push,
  ));
  const cam = f <= CUE.push ? before : pushed;

  // --- the tag --------------------------------------------------------------------------------
  // It travels in from frame right, then drops the last 32 px onto the file's top edge. The
  // horizontal move is home at 78; the vertical contact happens exactly on CUE.land, where the
  // squash starts. Rotation turns about the eyelet, so the eyelet itself lands on the edge.
  const inP = prog(f, TAG_FLIGHT.from, 78, E.out);
  const drop = prog(f, 72, CUE.land, E.contact);
  const tx = mix(ENTER.x, TAG.x, inP);
  const ty = mix(ENTER.y, TAG.y, drop);
  const rot = mix(14, 0, prog(f, 0, CUE.land, E.outSoft));
  const sq = squash(f - CUE.land);

  // The label's printed provenance resolves after the camera has arrived: a first line, then the
  // assertion type. This is also the only moment the C2PA mark on the tag is visible.
  const generator = prog(f, CUE.meta1, CUE.meta1 + 14, E.out);
  const assertion = prog(f, CUE.meta2, CUE.meta2 + 14, E.out);

  return (
    <AbsoluteFill style={{ background: C.paper, overflow: 'hidden' }}>
      <div style={cam}>
        <Chain
          chain="attach"
          frame={f}
          from={ACT.attach.from}
          role="display"
          size={ATTACH_SIZE}
          x={200}
          top={72}
          align="left"
          accent="recency"
        />
        <VideoCard />
        <div
          data-mover="label"
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: TAG_H * 2,
            height: TAG_H,
            transform: `translate(${tx.toFixed(3)}px, ${ty.toFixed(3)}px) rotate(${rot.toFixed(3)}deg) scale(${sq.across.toFixed(4)}, ${sq.along.toFixed(4)})`,
            transformOrigin: `${EYELET.x.toFixed(2)}px ${EYELET.y.toFixed(2)}px`,
          }}
        >
          <LabelTag height={TAG_H} generator={generator} assertion={assertion} shadow />
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** The tag's rest pose (screen px, before the camera): Act 2 inherits the label at this place. */
export const TAG_REST = { x: TAG.x, y: TAG.y, h: TAG_H, w: TAG_H * 2 };

/** The display role's size, used by src/sync.ts for the attach line's text sounds. */
export const ATTACH_TYPE = TYPE.display;
