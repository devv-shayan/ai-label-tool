import React from 'react';
import { C } from './tokens';

// AI Label Tool Mark:
// - A: The metadata tag body (rounded angled label)
// - B: The eyelet hole
// - D: The lime strike vector (story device) cutting diagonally across the tag
export const MARK = {
  A: {
    d: 'M76 48 L52 72 A6 6 0 0 1 43 72 L25 54 A6 6 0 0 1 23 50 V26 A6 6 0 0 1 29 20 H53 A6 6 0 0 1 57 22 L76 41 A6 6 0 0 1 76 48 Z',
    cx: 49,
    cy: 46,
    w: 56,
    h: 54,
  },
  B: { x: 31, y: 28, w: 10, h: 10, cx: 36, cy: 33, r: 5 },
  D: { cx: 50, cy: 50, r: 12 },
};

export type Piece = 'A' | 'B' | 'D';

/** Per-piece pose in mark units. `origin` defaults to the piece centre. */
export type PieceXf = { x?: number; y?: number; rot?: number; s?: number; sx?: number; sy?: number; o?: number; origin?: [number, number] };

const xf = (p: PieceXf | undefined, cx: number, cy: number) => {
  if (!p) return undefined;
  const [ox, oy] = p.origin ?? [cx, cy];
  const sx = Math.max(0, (p.s ?? 1) * (p.sx ?? 1));
  const sy = Math.max(0, (p.s ?? 1) * (p.sy ?? 1));
  return `translate(${p.x ?? 0} ${p.y ?? 0}) rotate(${p.rot ?? 0} ${ox} ${oy}) translate(${ox} ${oy}) scale(${sx} ${sy}) translate(${-ox} ${-oy})`;
};

export const Mark: React.FC<{
  size: number;
  ink?: string;
  dot?: string;
  a?: PieceXf;
  b?: PieceXf;
  d?: PieceXf;
  only?: Piece[];
  style?: React.CSSProperties;
}> = ({ size, ink = C.ink, dot = C.accent, a, b, d, only, style }) => {
  const { A, B, D } = MARK;
  const show = (p: Piece) => !only || only.includes(p);
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" style={{ overflow: 'visible', display: 'block', ...style }}>
      {show('A') && (
        <path
          d={A.d}
          fill="none"
          stroke={ink}
          strokeWidth="6"
          strokeLinejoin="round"
          transform={xf(a, A.cx, A.cy)}
          opacity={a?.o ?? 1}
        />
      )}
      {show('B') && (
        <circle
          cx={B.cx}
          cy={B.cy}
          r={B.r}
          fill={ink}
          transform={xf(b, B.cx, B.cy)}
          opacity={b?.o ?? 1}
        />
      )}
      {show('D') && (
        <g transform={xf(d, D.cx, D.cy)} opacity={d?.o ?? 1}>
          <line
            x1="20"
            y1="80"
            x2="80"
            y2="20"
            stroke={dot}
            strokeWidth="7"
            strokeLinecap="round"
          />
          <circle cx={D.cx} cy={D.cy} r={D.r} fill={dot} />
        </g>
      )}
    </svg>
  );
};

export const placeMark = (x: number, y: number, k = 1): React.CSSProperties => ({
  position: 'absolute',
  left: 0,
  top: 0,
  transformOrigin: '0 0',
  transform: `translate(${x}px, ${y}px) scale(${Math.max(1e-4, k)})`,
});
