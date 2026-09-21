import { describe, expect, it } from "vitest";
import { hlsRelPath } from "./meetings.controller";
import { contentType } from "../../platform/artifacts";

describe("hlsRelPath", () => {
  it("joins the segments Express 5 hands back as an array", () => {
    expect(hlsRelPath(["master.m3u8"])).toBe("master.m3u8");
    expect(hlsRelPath(["720p", "seg0003.ts"])).toBe("720p/seg0003.ts");
  });

  it("accepts a plain string too", () => {
    expect(hlsRelPath("360p/playlist.m3u8")).toBe("360p/playlist.m3u8");
  });

  it("refuses to walk out of the meeting's own prefix", () => {
    for (const bad of [
      ["..", "..", "other.mp4"],
      ["720p", "..", "..", "secrets"],
      "../../.env",
      "/etc/passwd",
    ]) {
      expect(() => hlsRelPath(bad)).toThrow();
    }
  });

  it("refuses empty and missing paths", () => {
    expect(() => hlsRelPath(undefined)).toThrow();
    expect(() => hlsRelPath([])).toThrow();
    expect(() => hlsRelPath("")).toThrow();
  });
});

describe("contentType", () => {
  it("labels HLS parts so the browser will play them", () => {
    expect(contentType("a/master.m3u8")).toBe("application/vnd.apple.mpegurl");
    expect(contentType("a/720p/seg0000.ts")).toBe("video/mp2t");
  });

  it("still labels the existing artifacts", () => {
    expect(contentType("m.mp4")).toBe("video/mp4");
    expect(contentType("m.poster.jpg")).toBe("image/jpeg");
  });
});
