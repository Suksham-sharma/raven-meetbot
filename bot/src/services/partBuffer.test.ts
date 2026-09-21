import { describe, expect, it } from "vitest";
import { PartBuffer } from "./partBuffer";

const PART = 1000;

function drain(chunkSizes: number[], partSize = PART) {
  const buffer = new PartBuffer(partSize);
  const source: Buffer[] = [];
  const parts: Buffer[] = [];

  let fill = 0;
  for (const size of chunkSizes) {
    const chunk = Buffer.alloc(size, fill++ % 251);
    source.push(chunk);
    buffer.push(chunk);
    while (buffer.hasFullPart()) parts.push(buffer.takePart());
  }
  if (buffer.size > 0) parts.push(buffer.takeRemainder());

  return { parts, sizes: parts.map((p) => p.length), source };
}

describe("PartBuffer", () => {
  it("cuts every non-trailing part to exactly the part size", () => {
    const { sizes } = drain(Array(18).fill(260));

    expect(sizes.length).toBeGreaterThan(1);
    expect(new Set(sizes.slice(0, -1))).toEqual(new Set([PART]));
  });

  it("holds the invariant when a single chunk spans several parts", () => {
    const { sizes } = drain([2400, 600, 1]);

    expect(new Set(sizes.slice(0, -1))).toEqual(new Set([PART]));
    expect(sizes.at(-1)).toBe(1);
  });

  it("preserves the byte stream exactly across part boundaries", () => {
    const { parts, source } = drain([800, 500, 1200, 180]);

    expect(Buffer.concat(parts).equals(Buffer.concat(source))).toBe(true);
  });

  it("emits no trailing part when the stream divides evenly", () => {
    const { sizes } = drain([PART * 2]);

    expect(sizes).toEqual([PART, PART]);
  });

  it("keeps a short stream as one trailing part", () => {
    const { sizes } = drain([10, 20]);

    expect(sizes).toEqual([30]);
  });
});
