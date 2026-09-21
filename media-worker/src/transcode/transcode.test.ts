import { describe, expect, it } from "vitest";
import { HLS_LADDER, hlsKeyFor, hlsPrefixFor, posterSeekS } from "./transcode";

describe("posterSeekS", () => {
  it("lands past the Meet lobby on a normal meeting", () => {
    expect(posterSeekS(616)).toBeCloseTo(123.2, 1);
    expect(posterSeekS(3600)).toBe(180);
  });

  it("never seeks past the end of a very short recording", () => {
    expect(posterSeekS(8)).toBeLessThanOrEqual(8 * 0.9);
    expect(posterSeekS(2)).toBeLessThanOrEqual(2 * 0.9);
  });

  it("stays off the first frames, which are always the waiting room", () => {
    expect(posterSeekS(600)).toBeGreaterThan(5);
  });
});

describe("HLS_LADDER", () => {
  it("is ordered worst-first so playback opens cheap and climbs", () => {
    const heights = HLS_LADDER.map((r) => r.height);
    expect(heights).toEqual([...heights].sort((a, b) => a - b));
  });

  it("gives every rung a distinct name and a ceiling", () => {
    expect(new Set(HLS_LADDER.map((r) => r.name)).size).toBe(HLS_LADDER.length);
    for (const r of HLS_LADDER) expect(r.maxrateK).toBeGreaterThan(0);
  });

  it("raises the bitrate ceiling with resolution", () => {
    const rates = HLS_LADDER.map((r) => r.maxrateK);
    expect(rates).toEqual([...rates].sort((a, b) => a - b));
  });
});

describe("HLS artifact keys", () => {
  it("keeps every rendition beneath the meeting's own prefix", () => {
    expect(hlsPrefixFor("meeting-1")).toBe("meeting-1/hls");
    expect(hlsKeyFor("meeting-1")).toBe("meeting-1/hls/master.m3u8");
  });
});
