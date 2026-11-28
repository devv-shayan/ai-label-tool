import test from "node:test";
import assert from "node:assert/strict";
import {
  base64ToBytes,
  bytesToBase64,
  readBoxes,
  scanLabel,
  stripLabel
} from "../src/mp4.ts";

const C2PA_UUID = new Uint8Array([
  0xd8, 0xfe, 0xc3, 0xd6, 0x1b, 0x0e, 0x48, 0x3c,
  0x92, 0x97, 0x58, 0x28, 0x87, 0x7e, 0xc4, 0x81
]);

function box(type: string, payload: Uint8Array = new Uint8Array()): Uint8Array {
  const output = new Uint8Array(8 + payload.length);
  new DataView(output.buffer).setUint32(0, output.length, false);
  for (let index = 0; index < 4; index += 1) {
    output[4 + index] = type.charCodeAt(index);
  }
  output.set(payload, 8);
  return output;
}

function largeBox(type: string, payload: Uint8Array = new Uint8Array()): Uint8Array {
  const output = new Uint8Array(16 + payload.length);
  const view = new DataView(output.buffer);
  view.setUint32(0, 1, false);
  for (let index = 0; index < 4; index += 1) {
    output[4 + index] = type.charCodeAt(index);
  }
  view.setUint32(8, 0, false);
  view.setUint32(12, output.length, false);
  output.set(payload, 16);
  return output;
}

function join(parts: Uint8Array[]): Uint8Array {
  const output = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;
  for (const part of parts) {
    output.set(part, offset);
    offset += part.length;
  }
  return output;
}

function makeInput(): { bytes: Uint8Array; c2paSize: number; otherSize: number; mdat: Uint8Array } {
  const c2pa = box("uuid", join([C2PA_UUID, new Uint8Array(12).fill(7)]));
  const otherUuid = box("uuid", new Uint8Array(20).fill(3));
  const mdat = box("mdat", new Uint8Array(32).fill(5));
  return {
    bytes: join([
      box("ftyp", new Uint8Array([0x69, 0x73, 0x6f, 0x6d, 0, 0, 0, 0])),
      c2pa,
      otherUuid,
      mdat
    ]),
    c2paSize: c2pa.length,
    otherSize: otherUuid.length,
    mdat
  };
}

function mdatOffset(bytes: Uint8Array): number {
  return readBoxes(bytes).find((box) => box.type === "mdat")?.offset ?? -1;
}

test("reads top-level boxes and counts uuid metadata", () => {
  const fixture = makeInput();
  const boxes = readBoxes(fixture.bytes);

  assert.deepEqual(
    boxes.map((box) => box.type),
    ["ftyp", "uuid", "uuid", "mdat"]
  );
  assert.deepEqual(scanLabel(fixture.bytes), {
    boxes: 4,
    labels: 2,
    c2pa: 1,
    payloadBytes: fixture.c2paSize - 8 + fixture.otherSize - 8
  });
});

test("neutralizes uuid boxes without changing file length or offsets", () => {
  const fixture = makeInput();
  const before = readBoxes(fixture.bytes);
  const result = stripLabel(fixture.bytes, { mutate: true });

  assert.equal(result.changed, true);
  assert.equal(result.removed, 2);
  assert.equal(result.c2pa, 1);
  assert.equal(result.bytes.byteLength, fixture.bytes.byteLength);
  assert.equal(result.bytes, fixture.bytes);

  const after = readBoxes(result.bytes);
  assert.deepEqual(
    after.map((box) => [box.type, box.offset, box.size]),
    before.map((box) => [
      box.type === "uuid" ? "free" : box.type,
      box.offset,
      box.size
    ])
  );
  assert.equal(scanLabel(result.bytes).labels, 0);
  assert.deepEqual(
    result.bytes.subarray(mdatOffset(result.bytes), mdatOffset(result.bytes) + fixture.mdat.length),
    fixture.mdat
  );
});

test("copies by default and leaves the source untouched", () => {
  const fixture = makeInput();
  const source = fixture.bytes.slice();
  const result = stripLabel(fixture.bytes);

  assert.notEqual(result.bytes, fixture.bytes);
  assert.deepEqual(fixture.bytes, source);
  assert.equal(scanLabel(result.bytes).labels, 0);
});

test("reads 64-bit box sizes", () => {
  const bytes = join([
    box("ftyp", new Uint8Array(8)),
    largeBox("mdat", new Uint8Array(12).fill(9))
  ]);

  assert.deepEqual(
    readBoxes(bytes).map((item) => [item.type, item.headerSize, item.size]),
    [
      ["ftyp", 8, 16],
      ["mdat", 16, 28]
    ]
  );
});

test("round-trips bytes through base64", () => {
  const bytes = new Uint8Array([0, 1, 2, 127, 128, 254, 255]);
  const encoded = bytesToBase64(bytes);

  assert.equal(encoded, "AAECf4D+/w==");
  assert.deepEqual(base64ToBytes(encoded), bytes);
});
