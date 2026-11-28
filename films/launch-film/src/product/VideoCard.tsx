import React from 'react';
import { Img, staticFile } from 'remotion';
import { C, FONT, U } from '../brand/tokens';
import { FILE } from './data';

// Act 1's file: a real-looking 4K video card. The night-lake frame is the film's only photographic
// material, a 2160 x 1216 still made for this film; it stands in for the file's picture so the label
// has something real to be attached to.
export const CARD = { x: 420, y: 292, w: 1080, h: 672, header: 64, radius: 20 };
export const PREVIEW = { x: 0, y: CARD.header, w: CARD.w, h: CARD.h - CARD.header };

const MetaIcon: React.FC = () => (
  <svg width={30} height={30} viewBox="0 0 30 30" aria-hidden="true" style={{ display: 'block' }}>
    <rect x="1" y="1" width="28" height="28" rx="7" fill="none" stroke={C.soft} strokeWidth="1.4" />
    <path d="M12 9.5 21 15 12 20.5Z" fill={C.ink} />
  </svg>
);

export const VideoCard: React.FC<{ style?: React.CSSProperties }> = ({ style }) => (
  <div
    style={{
      position: 'absolute',
      left: CARD.x,
      top: CARD.y,
      width: CARD.w,
      height: CARD.h,
      borderRadius: CARD.radius,
      overflow: 'hidden',
      background: C.mist,
      border: `1px solid ${C.line}`,
      boxShadow: '0 30px 80px rgba(0,0,0,0.55)',
      ...style,
    }}
  >
    <div
      style={{
        height: CARD.header,
        display: 'flex',
        alignItems: 'center',
        gap: 14 * U,
        padding: `0 ${26 * U}px`,
        background: C.mist,
        borderBottom: `1px solid ${C.line}`,
      }}
    >
      <MetaIcon />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 2 * U }}>
        <span
          style={{
            fontFamily: FONT.text,
            fontSize: 24 * U,
            fontWeight: 500,
            letterSpacing: '-0.018em',
            lineHeight: 1.1,
            color: C.ink,
          }}
        >
          {FILE.name}
        </span>
        <span
          style={{
            fontFamily: FONT.text,
            fontSize: 16 * U,
            fontWeight: 450,
            letterSpacing: '-0.005em',
            lineHeight: 1.2,
            color: C.faint,
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {`MP4 · ${FILE.meta}`}
        </span>
      </div>
    </div>

    <div style={{ position: 'relative', width: PREVIEW.w, height: PREVIEW.h, overflow: 'hidden', background: C.paper }}>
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
          height: 46 * U,
          background: C.paper,
          display: 'flex',
          alignItems: 'center',
          gap: 12 * U,
          padding: `0 ${20 * U}px`,
        }}
      >
        <svg width={16 * U} height={16 * U} viewBox="0 0 16 16" aria-hidden="true" style={{ display: 'block' }}>
          <path d="M3 1.5 14 8 3 14.5Z" fill={C.ink} />
        </svg>
        <span
          style={{
            fontFamily: FONT.mono,
            fontSize: 14 * U,
            fontWeight: 400,
            letterSpacing: '0.01em',
            lineHeight: 1,
            color: C.mute,
            fontVariantNumeric: 'tabular-nums',
            whiteSpace: 'pre',
          }}
        >
          {`${FILE.currentTime} / ${FILE.totalTime}`}
        </span>
        <div style={{ flex: 1, height: 2 * U, background: C.soft, position: 'relative' }}>
          <div style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: '37.5%', background: C.ink }} />
        </div>
      </div>
    </div>
  </div>
);
