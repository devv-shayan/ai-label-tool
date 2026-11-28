// Brand tokens for AI Label Tool launch film
import type React from 'react';
import { safeInsets } from '../lib/safe';
import { H, W } from '../timeline';

// cinetic:brand-supplied dark stage #0A0A0A with lime strike accent #C6F24E
export const C = {
  ink: '#FFFFFF', // primary typography, marks, foreground
  ink2: '#E5E7EB', // raised elements on stage
  paper: '#0A0A0A', // the dark stage
  mist: '#161616', // card backgrounds and subtle panels
  well: '#1A1A1A', // the product's inset file row and proof cells
  line: '#262626', // dividers, hairlines
  soft: '#303030', // stronger hairlines and control borders
  mute: '#A3A3A3', // secondary descriptive text
  faint: '#8F8F8F', // tertiary labels, timestamps
  white: '#FFFFFF',
  // cinetic:brand-supplied accent: the diagonal strike vector cutting AI labels
  accent: '#C6F24E',
  accentWell: '#1E260F', // accent-tinted success surface, from the product
};

export const FONT = {
  text: '"Inter Variable", system-ui, sans-serif',
  mono: '"Geist Mono Variable", "Geist Mono", ui-monospace, monospace',
};

/** Faces the FontGate waits for before anything renders or measures */
export const FACES = ['400 16px "Inter Variable"', '600 16px "Inter Variable"', '400 16px "Geist Mono Variable"'];

/** Layout unit: 1 at 1080p, scales every size with the short side of the frame */
export const U = Math.min(W, H) / 1080;

export const TYPE = {
  display: { size: 120, weight: 600, track: -0.045, lead: 1.0 }, // statements and the wordmark
  line: { size: 64, weight: 500, track: -0.025, lead: 1.1 }, // fragment chains (fx/Chain)
  secondary: { size: 48, weight: 450, track: -0.02, lead: 1.15 }, // descriptor lines, URLs
  ui: { size: 24, weight: 500, track: -0.01, lead: 1.3 }, // smallest readable size
};

/** CSS for a type role at a size (px). Tabular figures always. */
export const typeStyle = (role: keyof typeof TYPE, size = TYPE[role].size * U): React.CSSProperties => ({
  fontFamily: FONT.text,
  fontSize: size,
  fontWeight: TYPE[role].weight,
  letterSpacing: `${TYPE[role].track}em`,
  lineHeight: TYPE[role].lead,
  fontVariantNumeric: 'tabular-nums',
  whiteSpace: 'pre',
});

export const safeArea = (w: number, h: number) => {
  const i = safeInsets(undefined, w, h);
  return { x: Math.max(i.left, i.right), y: Math.max(i.top, i.bottom) };
};

export const SAFE = safeArea(W, H);
