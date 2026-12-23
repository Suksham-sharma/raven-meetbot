import { describe, expect, it } from "vitest";
import { namesToListenFor } from "./vocabulary";

describe("namesToListenFor", () => {
  it("lists each name once and skips diarization labels", () => {
    expect(namesToListenFor([["Suksham", "Arjun Mehta"], ["suksham", "Speaker 1"], null])).toEqual([
      "Suksham",
      "Arjun",
      "Mehta",
    ]);
  });
});
