import { describe, expect, it } from "vitest";
import { formatNotes, formatSummary, withoutRepeats } from "./liveNotes";

describe("formatNotes", () => {
  it("labels each note on its own line", () => {
    expect(
      formatNotes([
        { kind: "decision", text: "Launch on January 12" },
        { kind: "todo", text: "Priya books the hotel by Friday" },
      ])
    ).toBe("Decided: Launch on January 12\nTo do: Priya books the hotel by Friday");
  });

  it("never shows a machine label for a person", () => {
    expect(formatNotes([{ kind: "todo", text: "Speaker 1 will study tonight at 8 pm" }])).toBe(
      "To do: Someone will study tonight at 8 pm"
    );
  });

  it("is empty when nothing new was found", () => {
    expect(formatNotes([])).toBe("");
  });
});

describe("withoutRepeats", () => {
  it("drops a note that was already posted and keeps a real change", () => {
    const moved = { kind: "change" as const, text: "Launch on January 19" };
    expect(
      withoutRepeats([{ kind: "change", text: "Launch on January 12." }, moved], ["Decided: Launch on January 12"])
    ).toEqual([moved]);
  });
});

describe("formatSummary", () => {
  it("leaves out sections with nothing in them", () => {
    expect(
      formatSummary({ overview: "We planned the offsite.", decisions: ["Lisbon, March 9"], todos: [], open_questions: [] })
    ).toBe("Summary of this call\nWe planned the offsite.\n\nDecided\n- Lisbon, March 9");
  });
});
