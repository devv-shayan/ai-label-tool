import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { C, TYPE, typeStyle } from '../brand/tokens';
import { Words } from '../fx/Words';
import { E, blurOut, lmix, mix, prog } from '../lib/anim';
import { camera } from '../lib/camera';
import { baselineOf, inkBox, measureTracked } from '../lib/measure';
import { TagMark } from '../product/Tag';
import { PROOF_MARK, ToolWindow, drawerOffset } from '../product/ToolWindow';
import { ACT, CUE, W, copy } from '../timeline';

// ACT 3 - the proof, then the brand. The tool's proof sheet has been rising since CUE.drawer;
// here it opens, its three cells land (frame 108's hash unchanged, 288 of 288 timestamps match,
// 0 B uploaded), and the last cell stamps the mark. The seal then leaves the drawer, the window
// clears, and the mark grows into the end-card lockup: the proof becomes the brand.
//
// The mark's flight is one 60 f screen-space carry (960..1020, E.carry, apex 990); the tool window
// fades over the first 16 f and finishes its exit on the apex, leaving the last 30 f to the mark.
// The end card's camera is exactly 1.00 on the landing frame, and the wordmark starts on that same
// frame, so the handoff has no jump and the seal never crosses the type.

const CAM_AT_FLIGHT = 1.018;
const WINDOW_EXIT_PX = 860;
const END = { centre: 450, name: 132, descriptor: 640, url: 780 };

export const Act3: React.FC = () => {
  const f = useCurrentFrame();
  const F = ACT.keep.from + f;

  // --- the tool -------------------------------------------------------------------------------
  const toolK = lmix(1.012, CAM_AT_FLIGHT, prog(F, ACT.keep.from, CUE.flight, E.linear));
  const exit = prog(F, CUE.flight, CUE.flightPeak, E.in);
  const exitFade = 1 - prog(F, CUE.flight + 2, CUE.flight + 16, E.smooth);
  const seal = F < CUE.flight ? prog(F, CUE.cell3, CUE.cell3 + 14, E.out) : 0;
  const cell = (at: number) => prog(F, at, at + 12, E.out);

  // --- end-card layout from the real font ------------------------------------------------------
  const NAME = copy('wordmark');
  const disp = TYPE.display;
  const nameSize = END.name;
  const nameW = measureTracked(NAME.text, nameSize, disp.weight, disp.track) - disp.track * nameSize;
  const M = inkBox(NAME.text, nameSize, disp.weight).ascent; // the mark's ink height = the name's ascender
  const gap = 0.3 * M;
  const lockW = 2 * M + gap + nameW;
  const lockX = (W - lockW) / 2;
  const markTop = END.centre - M / 2;
  const baseline = markTop + M;
  const nameX = lockX + 2 * M + gap;
  const nameTop = baseline - baselineOf(nameSize, disp.weight, 1);

  // The seal's screen start under the window camera, so the overlay takes over with no jump.
  const sealCentre = {
    x: 960 + (PROOF_MARK.x + PROOF_MARK.w / 2 - 960) * CAM_AT_FLIGHT,
    y: 540 + (PROOF_MARK.y + PROOF_MARK.h / 2 - 540) * CAM_AT_FLIGHT,
  };
  const sealH = PROOF_MARK.h * CAM_AT_FLIGHT;
  // A 625 px screen-space move on a whip ease peaks at 130 px/f: too fast for clean motion blur
  // and too fast to read as a seal being carried. A 60 f carry (960..1020) peaks near 13 px/f,
  // under a tenth of the whip's speed, and gives the mark time to grow into the lockup.
  const fly = prog(F, CUE.flight, CUE.lockup, E.carry);
  const flyH = mix(sealH, M, fly);
  const flyCX = mix(sealCentre.x, lockX + M, fly);
  const flyCY = mix(sealCentre.y, END.centre, fly);

  // --- end card --------------------------------------------------------------------------------
  const endIn = F >= CUE.lockup;
  const descriptor = copy('descriptor');
  const url = copy('url');
  const urlP = prog(F, url.in, url.resolved, E.out);
  // Settle the 3% creep as the URL lands, then hold a fixed frame. A creep that runs under the
  // URL's hold re-rasterises the white type at a pixel threshold and pops a single frame. The
  // creep starts on the mark's landing, so the flying seal and the static mark share scale 1.00.
  const creep = camera({
    ax: 960,
    ay: 540,
    sx: 960,
    sy: 540,
    k: lmix(1, 1.03, prog(F, CUE.lockup, url.resolved, E.dolly)),
  });

  return (
    <AbsoluteFill style={{ background: C.paper, overflow: 'hidden' }}>
      <div style={camera({ ax: 960, ay: 540, sx: 960, sy: 540, k: toolK })}>
        <ToolWindow
          clean
          drawerOffset={drawerOffset(F)}
          slots={prog(F, 812, 832, E.out)}
          cells={[cell(CUE.cell1), cell(CUE.cell2), cell(CUE.cell3)]}
          seal={seal}
          style={{
            transform: `translateY(${(exit * WINDOW_EXIT_PX).toFixed(2)}px)`,
            opacity: exitFade,
            filter: exit > 0.3 ? `blur(${blurOut(exit, 8).toFixed(2)}px)` : undefined,
          }}
        />
      </div>

      {F < CUE.cell2 && (
        <Words
          id="frames"
          text={copy('frames').text}
          frame={F}
          start={copy('frames').in}
          out={copy('frames').out}
          size={96}
          style={{ ...typeStyle('display', 96), position: 'absolute', left: 200, top: 70 }}
        />
      )}
      {F >= CUE.cell2 && F < CUE.flight && (
        <Words
          id="encode"
          text={copy('encode').text}
          frame={F}
          start={copy('encode').in}
          out={copy('encode').out}
          size={96}
          style={{ ...typeStyle('display', 96), position: 'absolute', left: 200, top: 70 }}
        />
      )}

      {F >= CUE.flight && F < CUE.lockup && (
        <div
          data-mover="seal"
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: flyH * 2,
            height: flyH,
            transform: `translate(${(flyCX - flyH).toFixed(3)}px, ${(flyCY - flyH / 2).toFixed(3)}px)`,
          }}
        >
          <TagMark height={flyH} />
        </div>
      )}

      {endIn && (
        <div style={creep}>
          <div style={{ position: 'absolute', left: lockX, top: markTop, width: 2 * M, height: M }}>
            <TagMark height={M} />
          </div>
          <Words
            id="wordmark"
            text={NAME.text}
            frame={F}
            start={NAME.in}
            starts={[NAME.in, NAME.in + 6, NAME.in + 12]}
            dur={24}
            size={nameSize}
            style={{ ...typeStyle('display', nameSize), lineHeight: 1, position: 'absolute', left: nameX, top: nameTop }}
          />
          <div style={{ position: 'absolute', left: 0, top: END.descriptor, width: W, display: 'flex', justifyContent: 'center' }}>
            <Words
              id="descriptor"
              text={descriptor.text}
              frame={F}
              start={descriptor.in}
              size={40}
              style={{ ...typeStyle('secondary', 40), color: C.mute }}
            />
          </div>
          <div
            data-ui
            style={{ position: 'absolute', left: 0, top: END.url, width: W, display: 'flex', justifyContent: 'center' }}
          >
            <span
              data-text="url"
              style={{
                ...typeStyle('secondary', 38),
                color: C.ink,
                opacity: prog(F, url.in, url.in + 12, E.smooth),
                transform: `translateY(${((1 - urlP) * 12).toFixed(2)}px)`,
              }}
            >
              {url.text}
            </span>
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};
