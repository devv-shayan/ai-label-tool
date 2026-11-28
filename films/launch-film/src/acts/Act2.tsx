import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { C, typeStyle } from '../brand/tokens';
import { Cursor, cursorArc, pressAt } from '../fx/Cursor';
import { Words } from '../fx/Words';
import { E, lmix, prog } from '../lib/anim';
import { camera, toScreen } from '../lib/camera';
import { LabelTag, TAG } from '../product/Tag';
import { CLICK_POINT, ToolWindow, drawerOffset } from '../product/ToolWindow';
import { ACT, CUE, copy, f60 } from '../timeline';

// ACT 2 - the cut. Hard cut to the tool, already open, already holding the file. The label is on
// the file row; the cursor finds Remove on CUE.click; a lime line severs the tag's lower half and
// both halves fall away. The UI confirms at CUE.cut: CLEAN chip, cleared manifest, a download
// button. "No upload." lands over the Local only chip, which pulses: the file never left.
//
// Everything is drawn at 1.00-1.012 camera scale so the UI stays pin-sharp; the cursor is an
// overlay in screen space and tracks the button under that scale.

const MINI = { x: 900, y: 340, w: 180, h: 90 };
const CUT_Y = TAG.cut * MINI.h;
const CURSOR_FROM = { x: 1830, y: 1080 };
const CURSOR_TO = CLICK_POINT;
const CURSOR_BOW = 0.15;

/** The cut's motion envelope (450..480), whose velocity peak (465) carries the whoosh. */
export const CUT_MOVE = { from: CUE.click, to: CUE.cut, ease: E.smooth };
/** The proof sheet's first rise (690..720), for the drawer's whoosh. */
export const DRAWER_RISE = { from: CUE.drawer, to: CUE.proof, ease: E.out };
/** The sheet's opening to full height (780..836), for the second, softer whoosh. */
export const DRAWER_OPEN = { from: 780, to: 836, ease: E.inOut };

export const Act2: React.FC = () => {
  const f = useCurrentFrame();
  const F = ACT.remove.from + f;

  // --- camera: a 1.2% push across the act, continuing into Act 3 -------------------------------
  const cam = camera({ ax: 960, ay: 540, sx: 960, sy: 540, k: lmix(1, 1.012, f / ACT.remove.dur) });

  // --- the label on the file row ---------------------------------------------------------------
  // The line sweeps left-to-right on the click; the split opens a few frames later, and each half
  // drops and fades before the clean chip lands at CUE.cut.
  const sweep = prog(F, CUE.click, CUE.click + 12, E.in);
  const fall = prog(F, 462, CUE.cut, E.in);
  const gone = prog(F, 468, 482, E.smooth);
  const sealLine = 1 - prog(F, 468, 480, E.smooth);

  // --- cursor ----------------------------------------------------------------------------------
  const move = prog(F, CUE.cursor, CUE.click - 12, E.glide);
  const p = cursorArc(CURSOR_FROM, CURSOR_TO, move, CURSOR_BOW);
  const cur = toScreen({ ax: 960, ay: 540, sx: 960, sy: 540, k: lmix(1, 1.012, f / ACT.remove.dur) }, p);
  const press = pressAt(F, CUE.click);
  const cursorIn = prog(F, CUE.cursor - 2, CUE.cursor + 10, E.out);
  // Withdraw through the label's fall, not after the clean state lands: the cursor must not read
  // as a click on the Download button that replaces Remove at CUE.cut.
  const cursorOut = 1 - prog(F, 468, 492, E.smooth);

  // --- copy -----------------------------------------------------------------------------------
  const cut = copy('cut');
  const upload = copy('upload');
  const local = prog(F, CUE.upload, CUE.upload + 20, E.out) * (1 - prog(F, 570, 600, E.smooth));

  const cell = (at: number) => prog(F, at, at + 12, E.out);

  return (
    <AbsoluteFill style={{ background: C.paper, overflow: 'hidden' }}>
      <div style={cam}>
        <ToolWindow
          clean={F >= CUE.cut}
          press={press}
          localPulse={local}
          drawerOffset={drawerOffset(F)}
          slots={prog(F, 812, 832, E.out)}
          cells={[cell(CUE.cell1), cell(CUE.cell2), cell(CUE.cell3)]}
        />

        {F < CUE.cut && (
          <>
            <div
              data-mover="label"
              style={{
                position: 'absolute',
                left: MINI.x,
                top: MINI.y,
                width: MINI.w,
                height: MINI.h,
                opacity: 1 - gone,
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  clipPath: `inset(0 0 ${(MINI.h - CUT_Y).toFixed(2)}px 0)`,
                  transform: `translateY(${(-22 * fall).toFixed(2)}px)`,
                }}
              >
                <LabelTag height={MINI.h} />
              </div>
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  clipPath: `inset(${CUT_Y.toFixed(2)}px 0 0 0)`,
                  transform: `translateY(${(44 * fall).toFixed(2)}px)`,
                }}
              >
                <LabelTag height={MINI.h} />
              </div>
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  top: CUT_Y - 1,
                  width: MINI.w * sweep,
                  height: 3,
                  background: C.accent,
                  opacity: sealLine,
                }}
              />
            </div>
          </>
        )}
      </div>

      {F < CUE.upload && (
        <Words
          id="cut"
          text={cut.text}
          frame={F}
          start={cut.in}
          out={cut.out}
          size={96}
          style={{ ...typeStyle('display', 96), position: 'absolute', left: 200, top: 70 }}
        />
      )}
      {F >= CUE.upload && F < CUE.drawer && (
        <Words
          id="upload"
          text={upload.text}
          frame={F}
          start={upload.in}
          out={upload.out}
          size={96}
          style={{ ...typeStyle('display', 96), position: 'absolute', left: 200, top: 70 }}
        />
      )}

      <Cursor x={cur.x} y={cur.y} press={press} opacity={cursorIn * cursorOut} />
    </AbsoluteFill>
  );
};

/** The cut line's visual length (frames), for src/sync.ts. */
export const CUT_SWEEP = f60(12);
