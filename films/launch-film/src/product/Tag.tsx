import React from 'react';
import { C, FONT } from '../brand/tokens';

// The product's own object: a wide 2:1 hang tag. The official favicon (public/favicon.svg) is a
// near-square tag with an eyelet and a lime strike; this is the same mark drawn for a 16:9 frame:
// a rounded left end, a pointed right end, the eyelet near the left, and the strike from
// bottom-left to top-right. The AI label on the file is the filled white variant (no strike); the
// film's final mark and the proof seal are the outline variant.
//
// The body fills the 120 x 60 viewBox ink box exactly (stroke included), so <TagMark height={h}>
// is h px tall and 2h wide, and the lockup can sit its ink on the wordmark's ascender line.
export const TAG = {
  w: 120,
  h: 60,
  // The body, inset 2 units so the 4-unit stroke lands on the viewBox edge. A semicircular left
  // cap, straight top and bottom, and a lightly rounded point on the right.
  body: 'M30 2 H84 L115 28.5 Q118 30 115 31.5 L84 58 H30 A28 28 0 0 1 30 2 Z',
  eyelet: { cx: 17, cy: 30, r: 4.2 },
  slash: { x1: 29, y1: 51, x2: 93, y2: 11 },
  stroke: 4,
  slashStroke: 5.2,
  // The cut on the label tag (axis-aligned, just under the eyelet): 57% of the height.
  cut: 0.567,
};

const holePath = () => {
  const { cx, cy, r } = TAG.eyelet;
  return `M${cx + r} ${cy} A${r} ${r} 0 1 0 ${cx - r} ${cy} A${r} ${r} 0 1 0 ${cx + r} ${cy} Z`;
};

/**
 * The brand mark: the tag's outline, the eyelet as a white dot (as the favicon draws it), and the
 * lime strike. `height` is the mark's ink height; width is always 2 x height.
 */
export const TagMark: React.FC<{ height: number; ink?: string; accent?: string; opacity?: number; style?: React.CSSProperties }> = ({
  height,
  ink = C.ink,
  accent = C.accent,
  opacity = 1,
  style,
}) => (
  <svg
    width={height * 2}
    height={height}
    viewBox={`0 0 ${TAG.w} ${TAG.h}`}
    style={{ display: 'block', overflow: 'visible', opacity, ...style }}
    aria-hidden="true"
  >
    <path d={TAG.body} fill="none" stroke={ink} strokeWidth={TAG.stroke} strokeLinejoin="round" strokeLinecap="round" />
    <circle cx={TAG.eyelet.cx} cy={TAG.eyelet.cy} r={TAG.eyelet.r} fill={ink} />
    <path d={`M${TAG.slash.x1} ${TAG.slash.y1} L${TAG.slash.x2} ${TAG.slash.y2}`} stroke={accent} strokeWidth={TAG.slashStroke} strokeLinecap="round" />
  </svg>
);

/**
 * The AI label as it arrives on the file: a white filled tag with a real eyelet hole, the "AI"
 * stamp, and (once inspected) the generator and the C2PA assertion type. `height` in px; the width
 * is 2 x height. The metadata is printed on the tag, not in a floating caption.
 */
export const LabelTag: React.FC<{
  height: number;
  generator?: number; // 0..1 reveal of "Adobe Firefly"
  assertion?: number; // 0..1 reveal of "trainedAlgorithmicMedia"
  shadow?: boolean;
  style?: React.CSSProperties;
}> = ({ height, generator = 0, assertion = 0, shadow = false, style }) => {
  const w = height * 2;
  const font = FONT.text;
  const line = (p: number): React.CSSProperties => ({
    position: 'absolute',
    left: 0.27 * w,
    top: 0,
    transform: `translateY(${(1 - p) * 7}px)`,
    opacity: p,
    fontFamily: font,
    fontSize: 0.115 * height,
    fontWeight: 500,
    letterSpacing: '-0.014em',
    lineHeight: 1.2,
    color: C.paper,
    whiteSpace: 'nowrap',
  });
  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: w,
        height,
        filter: shadow ? 'drop-shadow(0 18px 30px rgba(0,0,0,0.32))' : undefined,
        ...style,
      }}
    >
      <svg width={w} height={height} viewBox={`0 0 ${TAG.w} ${TAG.h}`} style={{ display: 'block' }} aria-hidden="true">
        <path d={`${TAG.body} ${holePath()}`} fill={C.ink} fillRule="evenodd" />
      </svg>
      <span
        style={{
          position: 'absolute',
          left: 0.27 * w,
          top: 0.125 * height,
          fontFamily: font,
          fontSize: 0.3 * height,
          fontWeight: 600,
          letterSpacing: '-0.055em',
          lineHeight: 1,
          color: C.paper,
        }}
      >
        {`AI`}
      </span>
      {height >= 140 && (
        <span
          style={{
            position: 'absolute',
            left: 0.5 * w,
            top: 0.19 * height,
            fontFamily: FONT.mono,
            fontSize: 0.075 * height,
            fontWeight: 500,
            letterSpacing: '0.055em',
            lineHeight: 1,
            color: C.paper,
            opacity: 0.58 * Math.max(generator, assertion),
          }}
        >
          C2PA
        </span>
      )}
      {height >= 140 && (
        <span
          style={{
            position: 'absolute',
            left: 0.27 * w,
            top: 0.455 * height,
            width: 0.57 * w,
            height: 1,
            background: C.paper,
            opacity: 0.14,
          }}
        />
      )}
      <span style={{ ...line(generator), top: 0.51 * height }}>Adobe Firefly</span>
      <span style={{ ...line(assertion), top: 0.67 * height, fontSize: 0.086 * height, letterSpacing: '-0.025em' }}>
        trainedAlgorithmicMedia
      </span>
    </div>
  );
};
