import { describe, expect, it } from "vitest";
import { dayBound } from "./tools";

describe("dayBound", () => {
  it("covers the whole day when a bare date is the upper bound", () => {
    const from = dayBound("2026-09-08", "start");
    const to = dayBound("2026-09-08", "end");
    const meeting = new Date("2026-09-08T16:42:00Z");
    expect(from!.toISOString()).toBe("2026-09-08T00:00:00.000Z");
    expect(to!.toISOString()).toBe("2026-09-08T23:59:59.999Z");
    expect(meeting >= from! && meeting <= to!).toBe(true);
  });

  it("keeps a bare date at midnight as a lower bound", () => {
    expect(dayBound("2026-09-08", "start")!.toISOString()).toBe("2026-09-08T00:00:00.000Z");
  });

  it("leaves an explicit timestamp untouched at either edge", () => {
    expect(dayBound("2026-09-08T09:30:00Z", "end")!.toISOString()).toBe(
      "2026-09-08T09:30:00.000Z"
    );
    expect(dayBound("2026-09-08T09:30:00Z", "start")!.toISOString()).toBe(
      "2026-09-08T09:30:00.000Z"
    );
  });

  it("returns null for an unparseable date instead of an Invalid Date", () => {
    expect(dayBound("last tuesday", "end")).toBeNull();
    expect(dayBound("2026-13-45", "start")).toBeNull();
  });
});
