import { describe, expect, it } from "vitest";
import { LiveSpeakers } from "./liveSpeakers";

const event = (e: object) => JSON.stringify(e);

describe("LiveSpeakers", () => {
  it("names the only other person without waiting for a match", () => {
    const speakers = new LiveSpeakers(["Raven"]);
    speakers.handle(event({ type: "tile", t: 1, pid: "a", names: ["devices", "Suksham"] }));
    speakers.handle(event({ type: "tile", t: 1, pid: "b", names: ["Raven"] }));
    expect(speakers.nameBetween(100, 200)).toBe("Suksham");
  });

  it("names whoever was loudest, and nobody when it cannot tell", () => {
    const speakers = new LiveSpeakers([]);
    speakers.handle(event({ type: "tile", t: 1, pid: "a", names: ["Suksham"] }));
    speakers.handle(event({ type: "tile", t: 1, pid: "b", names: ["Arjun"] }));
    speakers.handle(event({ type: "csrc", t: 150, entries: [{ id: 5000, lvl: 0.1 }, { id: 6000, lvl: 0.4 }] }));
    expect(speakers.nameBetween(100, 200)).toBeNull();
    speakers.handle(event({ type: "bind", t: 300, id: 6000, names: ["Arjun"] }));
    expect(speakers.nameBetween(100, 200)).toBe("Arjun");
  });
});
