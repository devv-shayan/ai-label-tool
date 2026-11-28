import React from 'react';
import { Img, staticFile } from 'remotion';
import { C, FONT, U } from '../brand/tokens';
import { mixColor } from '../lib/color';
import { FILE, MANIFEST, PROOF } from './data';
import { TagMark } from './Tag';

// The product, drawn as the real tool: a 1520 x 780 app window with a file row, a video preview,
// a manifest and one action. The proof drawer is a bottom sheet over the preview; its three cells
// are values, not illustrations. Every number comes from product/data.ts.
export const WINDOW = { x: 200, y: 228, w: 1520, h: 780, chrome: 84, pad: 28 };
export const LEFT = { x: 228, y: 340, w: 880 };
export const RIGHT = { x: 1136, y: 340, w: 544 };
export const FILE_ROW = { x: 228, y: 340, w: 880, h: 88 };
export const PREVIEW = { x: 228, y: 448, w: 880, h: 495 };
export const MANIFEST_CARD = { x: 1136, y: 340, w: 544, h: 410 };
export const ACTION_CARD = { x: 1136, y: 774, w: 544, h: 202 };
export const ACTION_BUTTON = { x: 1160, y: 884, w: 496, h: 56 };
export const CLICK_POINT = { x: ACTION_BUTTON.x + ACTION_BUTTON.w / 2, y: ACTION_BUTTON.y + ACTION_BUTTON.h / 2 };
export const DRAWER = { x: 228, y: 708, w: 880, h: 300, hHidden: 300, hPeek: 110 };
export const CELL = { w: 270, h: 194, y: 730, xs: [238, 528, 818] };
export const PROOF_MARK = { x: 974, y: 858, w: 96, h: 48 };

/** The bottom sheet's hidden height (px) at a frame: 300 closed, 110 at the 720 peek, 0 at 836. */
export const drawerOffset = (f: number) => {
  if (f <= 690) return 300;
  if (f < 780) {
    // 690-720: rise to the 190 px peek; 765-780: settle the last 2 px.
    const rise = 1 - Math.pow(1 - Math.min(1, Math.max(0, (f - 690) / 30)), 3); // cubic-out, 300 -> 110
    const settle = Math.min(1, Math.max(0, (f - 765) / 15));
    return 300 + (110 - 300) * rise - 2 * settle;
  }
  const open = Math.min(1, Math.max(0, (f - 780) / 56));
  const e = open < 0.5 ? 2 * open * open : 1 - Math.pow(-2 * open + 2, 2) / 2; // ease-in-out
  return 108 + (0 - 108) * e;
};

const ui = (size: number, weight = 500, color = C.ink, track = -0.015): React.CSSProperties => ({
  fontFamily: FONT.text,
  fontSize: size * U,
  fontWeight: weight,
  letterSpacing: `${track}em`,
  lineHeight: 1.2,
  color,
  fontVariantNumeric: 'tabular-nums',
  whiteSpace: 'pre',
});

const Chip: React.FC<{ children: React.ReactNode; accent?: boolean; style?: React.CSSProperties }> = ({ children, accent = false, style }) => (
  <span
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      height: 24 * U,
      padding: `0 ${8 * U}px`,
      borderRadius: 6 * U,
      fontFamily: FONT.mono,
      fontSize: 12 * U,
      fontWeight: 500,
      letterSpacing: '0.07em',
      lineHeight: 1,
      color: accent ? C.accent : C.faint,
      background: accent ? C.accentWell : 'transparent',
      border: accent ? 'none' : `1px solid ${C.line}`,
      ...style,
    }}
  >
    {children}
  </span>
);

const ModeToggle: React.FC = () => (
  <div
    style={{
      display: 'flex',
      alignItems: 'center',
      gap: 2 * U,
      padding: 4 * U,
      height: 44 * U,
      borderRadius: 999,
      border: `1px solid ${C.line}`,
      background: C.paper,
    }}
  >
    <span
      style={{
        ...ui(16, 600, C.paper, -0.01),
        display: 'inline-flex',
        alignItems: 'center',
        height: 36 * U,
        padding: `0 ${14 * U}px`,
        borderRadius: 999,
        background: C.ink,
      }}
    >
      Remove label
    </span>
    <span style={{ ...ui(16, 500, C.mute, -0.01), display: 'inline-flex', alignItems: 'center', height: 36 * U, padding: `0 ${14 * U}px` }}>Add label</span>
  </div>
);

const LocalChip: React.FC<{ pulse: number }> = ({ pulse }) => (
  <span
    style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: 8 * U,
      height: 32 * U,
      padding: `0 ${12 * U}px`,
      borderRadius: 999,
      border: `1px solid ${mixColor(C.line, C.soft, pulse)}`,
      background: mixColor(C.paper, C.accentWell, pulse * 0.9),
      ...ui(15, 500, mixColor(C.mute, C.ink, pulse)),
    }}
  >
    <span
      style={{
        width: 6 * U,
        height: 6 * U,
        borderRadius: 999,
        background: pulse > 0.01 ? mixColor(C.mute, C.accent, pulse) : C.soft,
      }}
    />
    Local only
  </span>
);

const FileRow: React.FC<{ clean: boolean }> = ({ clean }) => (
  <div
    style={{
      position: 'absolute',
      left: FILE_ROW.x - WINDOW.x,
      top: FILE_ROW.y - WINDOW.y,
      width: FILE_ROW.w,
      height: FILE_ROW.h,
      borderRadius: 14 * U,
      background: C.well,
      border: `1px solid ${C.line}`,
      boxSizing: 'border-box',
      overflow: 'hidden',
    }}
  >
    <Img
      src={staticFile('night-lake.png')}
      style={{
        position: 'absolute',
        left: 14 * U,
        top: 16 * U,
        width: 56 * U,
        height: 56 * U,
        borderRadius: 9 * U,
        objectFit: 'cover',
        filter: 'brightness(1.5) contrast(1.04)',
      }}
    />
    <div style={{ position: 'absolute', left: 84 * U, top: 18 * U, display: 'flex', flexDirection: 'column', gap: 3 * U }}>
      <span style={ui(25, 500, C.ink, -0.018)}>{FILE.name}</span>
      <span style={ui(16, 450, C.faint, -0.004)}>{`${FILE.size} · ${FILE.dimensions} · ${FILE.fps}`}</span>
    </div>
    {clean && (
      <span
        style={{
          position: 'absolute',
          right: 26 * U,
          top: 28 * U,
          display: 'inline-flex',
          alignItems: 'center',
          height: 32 * U,
          padding: `0 ${12 * U}px`,
          borderRadius: 999,
          background: C.accentWell,
          ...ui(14, 600, C.accent, 0.06),
        }}
      >
        CLEAN
      </span>
    )}
  </div>
);

const Preview: React.FC = () => (
  <div
    style={{
      position: 'absolute',
      left: PREVIEW.x - WINDOW.x,
      top: PREVIEW.y - WINDOW.y,
      width: PREVIEW.w,
      height: PREVIEW.h,
      borderRadius: 14 * U,
      border: `1px solid ${C.line}`,
      boxSizing: 'border-box',
      overflow: 'hidden',
      background: C.paper,
    }}
  >
    <Img
      src={staticFile('night-lake.png')}
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: PREVIEW.w,
        height: PREVIEW.h,
        objectFit: 'cover',
        filter: 'brightness(1.5) contrast(1.04)',
      }}
    />
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom: 0,
        height: 52 * U,
        background: C.paper,
        borderTop: `1px solid ${C.line}`,
        display: 'flex',
        alignItems: 'center',
        gap: 14 * U,
        padding: `0 ${18 * U}px`,
      }}
    >
      <svg width={14 * U} height={14 * U} viewBox="0 0 14 14" aria-hidden="true" style={{ display: 'block' }}>
        <path d="M2.5 1 12.5 7 2.5 13Z" fill={C.ink} />
      </svg>
      <span style={{ ...ui(15, 400, C.mute, 0.01), fontFamily: FONT.mono }}>{`${FILE.currentTime} / ${FILE.totalTime}`}</span>
      <div style={{ flex: 1, height: 2 * U, background: C.soft, position: 'relative' }}>
        <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '37.5%', background: C.ink }} />
        <div
          style={{
            position: 'absolute',
            left: '37.5%',
            top: -4 * U,
            width: 10 * U,
            height: 10 * U,
            marginLeft: -5 * U,
            borderRadius: 999,
            background: C.ink,
          }}
        />
      </div>
      <span style={{ ...ui(14, 500, C.faint) }}>{`${FILE.frames} frames`}</span>
    </div>
  </div>
);

const Manifest: React.FC<{ clean: boolean }> = ({ clean }) => (
  <div
    style={{
      position: 'absolute',
      left: MANIFEST_CARD.x - WINDOW.x,
      top: MANIFEST_CARD.y - WINDOW.y,
      width: MANIFEST_CARD.w,
      height: MANIFEST_CARD.h,
      borderRadius: 16 * U,
      background: C.paper,
      border: `1px solid ${C.line}`,
      boxSizing: 'border-box',
      padding: 24 * U,
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <span style={ui(24, 600, C.ink, -0.02)}>Manifest</span>
      <Chip accent={clean}>{clean ? 'CLEARED' : 'C2PA'}</Chip>
    </div>
    <div style={{ height: 1, background: C.line, marginTop: 18 * U }} />
    <div style={{ marginTop: 10 * U }}>
      {MANIFEST.rows.map((row, i) => {
        const live = !clean || row.key === 'payload' || row.key === 'boxes';
        const value = clean && row.key === 'payload' ? '0 B' : clean && row.key === 'boxes' ? '0' : row.value;
        return (
          <div
            key={row.key}
            style={{
              height: 54 * U,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: i < MANIFEST.rows.length - 1 ? `1px solid ${C.line}` : 'none',
            }}
          >
            <span style={ui(17, 500, C.faint, -0.005)}>{row.label}</span>
            <span style={ui(21, 500, live ? (clean && (row.key === 'payload' || row.key === 'boxes') ? C.accent : C.ink) : C.faint, -0.012)}>{value}</span>
          </div>
        );
      })}
    </div>
    <div style={{ position: 'absolute', left: 24 * U, right: 24 * U, bottom: 22 * U, display: 'flex', alignItems: 'center', gap: 8 * U }}>
      <span style={{ width: 5 * U, height: 5 * U, borderRadius: 999, background: clean ? C.accent : C.soft }} />
      <span style={ui(15, 450, clean ? C.mute : C.faint, -0.004)}>{clean ? MANIFEST.footerAfter : MANIFEST.footerBefore}</span>
    </div>
  </div>
);

const ArrowDown: React.FC<{ color: string }> = ({ color }) => (
  <svg width={16 * U} height={16 * U} viewBox="0 0 16 16" aria-hidden="true" style={{ display: 'block' }}>
    <path d="M8 2v8m0 0 3.4-3.4M8 10 4.6 6.6M3 13h10" fill="none" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const ActionCard: React.FC<{ clean: boolean; press: number }> = ({ clean, press }) => (
  <div
    style={{
      position: 'absolute',
      left: ACTION_CARD.x - WINDOW.x,
      top: ACTION_CARD.y - WINDOW.y,
      width: ACTION_CARD.w,
      height: ACTION_CARD.h,
      borderRadius: 16 * U,
      background: C.well,
      border: `1px solid ${C.line}`,
      boxSizing: 'border-box',
      padding: 24 * U,
    }}
  >
    <span style={ui(30, 600, clean ? C.accent : C.ink, -0.025)}>{clean ? 'AI label removed' : 'Remove the label'}</span>
    <div style={{ marginTop: 5 * U }}>
      <span style={ui(18, 450, C.mute, -0.008)}>{clean ? 'Frames untouched.' : '3 boxes found in this file.'}</span>
    </div>
    <div
      style={{
        position: 'absolute',
        left: ACTION_BUTTON.x - ACTION_CARD.x,
        top: ACTION_BUTTON.y - ACTION_CARD.y,
        width: ACTION_BUTTON.w,
        height: ACTION_BUTTON.h,
        borderRadius: 999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 9 * U,
        background: clean ? 'transparent' : C.ink,
        border: clean ? `1px solid ${C.soft}` : 'none',
        transform: `scale(${1 - 0.02 * press})`,
      }}
    >
      {clean && <ArrowDown color={C.ink} />}
      <span style={ui(18, 600, clean ? C.ink : C.paper, -0.01)}>{clean ? 'Download video' : 'Remove'}</span>
    </div>
  </div>
);

const CellContent: React.FC<{ index: number }> = ({ index }) => {
  const c = PROOF.cells[index];
  return (
    <>
      <span style={{ ...ui(15, 500, C.faint, 0.01), position: 'absolute', left: 18 * U, top: 18 * U }}>{c.label}</span>
      <span style={{ ...ui(38, 600, C.ink, -0.03), position: 'absolute', left: 18 * U, top: 48 * U, lineHeight: 1 }}>{c.value}</span>
      <span style={{ ...ui(16, 450, C.mute, -0.005), position: 'absolute', left: 18 * U, top: 96 * U }}>{c.sub}</span>
      {c.note && <span style={{ ...ui(16, 500, C.accent, -0.005), position: 'absolute', left: 18 * U, top: 128 * U }}>{c.note}</span>}
    </>
  );
};

const ProofDrawer: React.FC<{ offset: number; cells: [number, number, number]; slots: number; seal: number }> = ({ offset, cells, slots, seal }) => (
  <div
    style={{
      position: 'absolute',
      left: DRAWER.x - WINDOW.x,
      top: DRAWER.y - WINDOW.y,
      width: DRAWER.w,
      height: DRAWER.h,
      transform: `translateY(${offset}px)`,
      background: C.paper,
      borderTopLeftRadius: 16 * U,
      borderTopRightRadius: 16 * U,
      boxShadow: '0 -18px 50px rgba(0,0,0,0.45)',
      boxSizing: 'border-box',
      overflow: 'hidden',
    }}
  >
    <div style={{ position: 'absolute', left: 0, top: 0, right: 0, height: 1, background: C.line }} />
    <div style={{ position: 'absolute', left: 0, top: 0, width: 72 * U, height: 2, background: C.accent }} />
    <div style={{ position: 'absolute', left: 10 * U, right: 20 * U, top: 5 * U, display: 'flex', justifyContent: 'space-between' }}>
      <span style={{ fontFamily: FONT.mono, fontSize: 11 * U, fontWeight: 500, letterSpacing: '0.14em', color: C.faint }}>PROOF</span>
      <span style={{ fontFamily: FONT.mono, fontSize: 11 * U, fontWeight: 500, letterSpacing: '0.14em', color: C.faint }}>THIS SESSION</span>
    </div>
    {CELL.xs.map((x, i) => (
      <div
        key={i}
        style={{
          position: 'absolute',
          left: x - DRAWER.x,
          top: CELL.y - DRAWER.y,
          width: CELL.w,
          height: CELL.h,
          borderRadius: 12 * U,
          background: C.well,
          border: `1px solid ${C.line}`,
          opacity: slots,
        }}
      >
        <div style={{ position: 'absolute', inset: 0, opacity: cells[i], transform: `translateY(${(1 - cells[i]) * 8}px)` }}>
          <CellContent index={i} />
        </div>
      </div>
    ))}
    {seal > 0 && (
      <div
        style={{
          position: 'absolute',
          left: PROOF_MARK.x - DRAWER.x,
          top: PROOF_MARK.y - DRAWER.y,
          width: PROOF_MARK.w,
          height: PROOF_MARK.h,
          opacity: seal,
          transform: `scale(${1.12 - 0.12 * seal})`,
          transformOrigin: '50% 50%',
        }}
      >
        <TagMark height={PROOF_MARK.h} />
      </div>
    )}
    <div style={{ position: 'absolute', left: 10 * U, width: 850 * U, top: 236 * U, height: 1, background: C.line, opacity: slots }} />
    <span style={{ ...ui(15, 450, C.faint, -0.004), position: 'absolute', left: 10 * U, top: 250 * U, opacity: slots }}>Checked against the original file.</span>
  </div>
);

export type ToolWindowProps = {
  clean: boolean;
  drawerOffset?: number;
  cells?: [number, number, number];
  slots?: number;
  seal?: number;
  press?: number;
  localPulse?: number;
  style?: React.CSSProperties;
};

export const ToolWindow: React.FC<ToolWindowProps> = ({ clean, drawerOffset: off = 300, cells = [0, 0, 0], slots = 0, seal = 0, press = 0, localPulse = 0, style }) => (
  <div style={{ position: 'absolute', inset: 0, ...style }}>
    <div
      style={{
        position: 'absolute',
        left: WINDOW.x,
        top: WINDOW.y,
        width: WINDOW.w,
        height: WINDOW.h,
        borderRadius: 22 * U,
        background: C.mist,
        border: `1px solid ${C.line}`,
        boxShadow: '0 40px 100px rgba(0,0,0,0.6)',
        boxSizing: 'border-box',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          height: WINDOW.chrome,
          padding: `0 ${28 * U}px`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          background: C.paper,
          borderBottom: `1px solid ${C.line}`,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 * U }}>
          <svg width={44 * U} height={22 * U} viewBox="0 0 120 60" aria-hidden="true" style={{ display: 'block' }}>
            <path d="M30 2 H84 L115 28.5 Q118 30 115 31.5 L84 58 H30 A28 28 0 0 1 30 2 Z" fill="none" stroke={C.ink} strokeWidth="4" strokeLinejoin="round" />
            <circle cx="17" cy="30" r="4.2" fill={C.ink} />
            <path d="M29 51 93 11" stroke={C.accent} strokeWidth="5.2" strokeLinecap="round" />
          </svg>
          <span style={ui(23, 600, C.ink, -0.025)}>AI Label Tool</span>
          <LocalChip pulse={localPulse} />
        </div>
        <ModeToggle />
      </div>

      <FileRow clean={clean} />
      <Preview />
      <Manifest clean={clean} />
      <ActionCard clean={clean} press={press} />
      <ProofDrawer offset={off} cells={cells} slots={slots} seal={seal} />
    </div>
  </div>
);
