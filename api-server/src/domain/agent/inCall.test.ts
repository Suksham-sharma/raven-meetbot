import { describe, expect, it } from "vitest";
import { SPOKEN_LIMIT, spokenReply } from "./inCall";

describe("spokenReply", () => {
  it("says which meeting an answer came from", () => {
    const source = { title: "Checkout launch", date: new Date("2026-12-22T10:00:00Z") };
    expect(spokenReply("We agreed on $24 per seat .", source)).toBe(
      "We agreed on $24 per seat. That was in Checkout launch, December 22."
    );
  });

  it("names no source when the answer is about the current call", () => {
    expect(spokenReply("You missed the budget.", null)).toBe("You missed the budget.");
  });

  it("ends a long answer on a full sentence", () => {
    const reply = spokenReply("This is one sentence. ".repeat(60), null);
    expect(reply.length).toBeLessThanOrEqual(SPOKEN_LIMIT);
    expect(reply.endsWith("sentence.")).toBe(true);
  });
});
