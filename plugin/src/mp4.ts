const C2PA_UUID = new Uint8Array([
  0xd8, 0xfe, 0xc3, 0xd6, 0x1b, 0x0e, 0x48, 0x3c,
  0x92, 0x97, 0x58, 0x28, 0x87, 0x7e, 0xc4, 0x81
]);

export type Mp4Box = {
  offset: number;
  size: number;
  headerSize: number;
  type: string;
};

export type ScanResult = {
  boxes: number;
  labels: number;
  c2pa: number;
  payloadBytes: number;
};

export type StripResult = ScanResult & {
  bytes: Uint8Array;
  removed: number;
  removedBytes: number;
  changed: boolean;
};

function readType(view: DataView, offset: number): string {
  if (offset + 4 > view.byteLength) return "";
  return String.fromCharCode(
    view.getUint8(offset),
    view.getUint8(offset + 1),
    view.getUint8(offset + 2),
    view.getUint8(offset + 3)
  );
}

/** Reads the top-level ISO BMFF boxes. A malformed trailing box is ignored. */
export function readBoxes(bytes: Uint8Array): Mp4Box[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const boxes: Mp4Box[] = [];
  let offset = 0;

  while (offset + 8 <= bytes.byteLength) {
    let size = view.getUint32(offset, false);
    let headerSize = 8;
    const type = readType(view, offset + 4);

    if (size === 1) {
      if (offset + 16 > bytes.byteLength) break;
      const high = view.getUint32(offset + 8, false);
      const low = view.getUint32(offset + 12, false);
      size = high * 4294967296 + low;
      headerSize = 16;
      if (!Number.isSafeInteger(size)) break;
    } else if (size === 0) {
      size = bytes.byteLength - offset;
    }

    if (size < headerSize || offset + size > bytes.byteLength) break;

    boxes.push({ offset, size, headerSize, type });
    offset += size;
  }

  return boxes;
}

function hasC2paUserType(bytes: Uint8Array, box: Mp4Box): boolean {
  const start = box.offset + box.headerSize;
  if (box.type !== "uuid" || start + C2PA_UUID.length > box.offset + box.size) {
    return false;
  }

  for (let index = 0; index < C2PA_UUID.length; index += 1) {
    if (bytes[start + index] !== C2PA_UUID[index]) return false;
  }
  return true;
}

export function scanLabel(bytes: Uint8Array): ScanResult {
  const boxes = readBoxes(bytes);
  let labels = 0;
  let c2pa = 0;
  let payloadBytes = 0;

  for (const box of boxes) {
    if (box.type !== "uuid") continue;
    labels += 1;
    payloadBytes += box.size - box.headerSize;
    if (hasC2paUserType(bytes, box)) c2pa += 1;
  }

  return { boxes: boxes.length, labels, c2pa, payloadBytes };
}

/**
 * Neutralizes top-level `uuid` boxes in place. The box type becomes `free`
 * and its payload is zeroed, so every following byte keeps its original
 * offset. Video and audio streams are never re-encoded.
 */
export function stripLabel(
  bytes: Uint8Array,
  options: { mutate?: boolean } = {}
): StripResult {
  const output = options.mutate ? bytes : bytes.slice();
  const boxes = readBoxes(output);
  let removed = 0;
  let c2pa = 0;
  let removedBytes = 0;

  for (const box of boxes) {
    if (box.type !== "uuid") continue;
    if (hasC2paUserType(output, box)) c2pa += 1;

    output[box.offset + 4] = 0x66; // f
    output[box.offset + 5] = 0x72; // r
    output[box.offset + 6] = 0x65; // e
    output[box.offset + 7] = 0x65; // e
    output.fill(0, box.offset + box.headerSize, box.offset + box.size);

    removed += 1;
    removedBytes += box.size - box.headerSize;
  }

  return {
    bytes: output,
    boxes: boxes.length,
    labels: removed,
    c2pa,
    payloadBytes: removedBytes,
    removed,
    removedBytes,
    changed: removed > 0
  };
}

export function bytesToBase64(bytes: Uint8Array): string {
  const chunks: string[] = [];
  const chunkSize = 0x8000;

  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const chunk = bytes.subarray(offset, offset + chunkSize);
    let binary = "";
    for (let index = 0; index < chunk.length; index += 1) {
      binary += String.fromCharCode(chunk[index]);
    }
    chunks.push(binary);
  }

  return btoa(chunks.join(""));
}

export function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return bytes;
}
