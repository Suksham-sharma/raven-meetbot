import { describe, expect, it } from "vitest";
import { findDeadlines, resolveDueDate } from "./dueDate";

const wednesday = new Date("2026-12-23T08:55:09Z");

describe("resolveDueDate", () => {
  it.each([
    ["by Monday", "2026-12-28"],
    ["Thursday", "2026-12-24"],
    ["by this Friday.", "2026-12-25"],
    ["today", "2026-12-23"],
    ["by tomorrow", "2026-12-24"],
  ])("resolves %s from the meeting date", (due, expected) => {
    expect(resolveDueDate(due, wednesday)).toBe(expected);
  });

  it("crosses the year end", () => {
    expect(resolveDueDate("Friday", new Date("2026-12-30T10:00:00Z"))).toBe("2027-01-01");
  });

  it.each(["next week", "next Monday", "Wednesday", "end of the month", "January 12"])(
    "leaves %s alone because the day is unclear or already stated",
    (due) => {
      expect(resolveDueDate(due, wednesday)).toBeNull();
    }
  );

  it("needs both a due phrase and a meeting date", () => {
    expect(resolveDueDate(null, wednesday)).toBeNull();
    expect(resolveDueDate("Monday", null)).toBeNull();
  });
});

describe("findDeadlines", () => {
  it("dates each deadline spoken in a transcript once", () => {
    const text =
      "Suksham: I will write the job post by Monday.\nMaria: Slides are due tomorrow. Again, by Monday.";
    expect(findDeadlines(text, wednesday)).toEqual([
      { said: "by Monday", due_date: "2026-12-28" },
      { said: "due tomorrow", due_date: "2026-12-24" },
    ]);
  });

  it("ignores days that are not deadlines", () => {
    expect(findDeadlines("On Monday we shipped it. Interviews are next week.", wednesday)).toEqual([]);
  });
});
