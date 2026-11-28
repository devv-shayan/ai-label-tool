// The product's asserted strings and numbers. One source for the card, the tool window and the
// proof drawer: a value cannot drift between the file row, the manifest and the proof.
// All of these are the real product's language (public/index.html: C2PA uuid boxes, the payload
// zeroed into a skippable free box, no re-encode, no upload).

export const APP = {
  name: 'AI Label Tool',
  local: 'Local only',
  manifest: 'Manifest',
  proof: 'Proof',
  proofSub: 'This session',
};

export const FILE = {
  name: 'take_042.mp4',
  size: '84.2 MB',
  dimensions: '3840 × 2160',
  fps: '24 fps',
  duration: '12 s',
  frames: 288,
  currentFrame: 108,
  currentTime: '00:04.500',
  totalTime: '00:12.000',
  meta: '84.2 MB · 3840 × 2160 · 24 fps',
};

export const LABEL = {
  ai: 'AI',
  standard: 'C2PA',
  generator: 'Adobe Firefly',
  type: 'trainedAlgorithmicMedia',
  payload: '18.4 KB',
  boxes: 3,
  found: 'AI label detected',
  clean: 'CLEAN',
  removed: 'Removed',
  zero: '0 B',
};

export const CARD = {
  stateBefore: 'AI label detected',
  stateAfter: 'CLEAN',
};

export const MANIFEST = {
  rows: [
    { key: 'label', label: 'Label', value: 'AI generated' },
    { key: 'generator', label: 'Generator', value: LABEL.generator },
    { key: 'type', label: 'Type', value: LABEL.type },
    { key: 'payload', label: 'Payload', value: LABEL.payload },
    { key: 'boxes', label: 'Boxes', value: String(LABEL.boxes) },
  ],
  footerBefore: 'C2PA provenance · signed',
  footerAfter: 'Payload zeroed · box freed',
};

export const ACTION = {
  titleBefore: 'Remove the label',
  titleAfter: 'AI label removed',
  subBefore: '3 boxes found in this file.',
  subAfter: 'Frames untouched.',
  run: 'Remove',
  download: 'Download video',
};

export const PROOF = {
  cells: [
    { key: 'frame', label: 'Frame', value: '108', sub: '9F3A7C21', note: 'hash unchanged' },
    { key: 'stamps', label: 'Timestamps', value: '288 / 288', sub: 'frame timestamps', note: 'match' },
    { key: 'upload', label: 'Uploaded', value: '0 B', sub: 'this session', note: '' },
  ],
  frame: '108',
  hash: '9F3A7C21',
  hashNote: 'hash unchanged',
  stamps: '288 / 288',
  stampsNote: 'match',
  uploaded: '0 B',
  uploadedNote: 'this session',
};

export const URL_TEXT = 'devv-shayan.github.io/ai-label-tool';
