import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WAKE_TIMING, WakeListener } from "./wakeListener";

describe("WakeListener", () => {
  let asked: string[];
  let drafts: string[];
  let greetings: number;
  let listener: WakeListener;

  beforeEach(() => {
    vi.useFakeTimers();
    asked = [];
    drafts = [];
    greetings = 0;
    listener = new WakeListener({
      onQuestion: (q) => asked.push(q),
      onDraft: (q) => drafts.push(q),
      onGreeting: () => greetings++,
    });
  });
  afterEach(() => vi.useRealTimers());

  const pass = (ms: number) => vi.advanceTimersByTime(ms);

  it("takes a finished question soon after it ends", () => {
    listener.hear("So, hey Raven, what did we", false);
    listener.hear("So, hey Raven, what did we decide about pricing?", true);
    expect(drafts).toEqual(["what did we decide about pricing?"]);
    pass(WAKE_TIMING.SENTENCE_END_MS);
    expect(asked).toEqual(["what did we decide about pricing?"]);
    expect(greetings).toBe(0);
  });

  it("answers a bare greeting as soon as it is final", () => {
    listener.hear("Hi Raven", false);
    listener.hear("Hi, Raven.", true);
    pass(WAKE_TIMING.GREETING_MS);
    expect(greetings).toBe(1);
  });

  it("does not talk over a question that follows the wake phrase", () => {
    listener.hear("Hey, Raven.", false);
    pass(2_000);
    listener.hear("Hey, Raven. What price", false);
    pass(1_000);
    listener.hear("Hey, Raven. What price did we agree?", true);
    pass(WAKE_TIMING.SENTENCE_END_MS);
    expect(greetings).toBe(0);
    expect(asked).toEqual(["What price did we agree?"]);
  });

  it("takes the question after a greeting without the wake phrase", () => {
    listener.hear("Hi, Raven.", true);
    pass(WAKE_TIMING.GREETING_MS);
    pass(2_000);
    listener.hear("What did we decide about pricing?", true);
    pass(WAKE_TIMING.SENTENCE_END_MS);
    expect(greetings).toBe(1);
    expect(asked).toEqual(["What did we decide about pricing?"]);
  });

  it("keeps waiting while someone is still talking", () => {
    listener.hear("Hey Raven, who owns", true);
    pass(900);
    listener.hear("the pricing", false);
    pass(900);
    listener.hear("the pricing page?", true);
    pass(WAKE_TIMING.SENTENCE_END_MS);
    expect(asked).toEqual(["who owns the pricing page?"]);
  });

  it.each([
    ["Hey Raven, can you tell me what I discussed with my", "friend Arjun?"],
    ["Hey Raven, could you check what's the", "deadline for the pricing page?"],
  ])("waits through a pause in the middle of: %s", (first, rest) => {
    listener.hear(first, true);
    pass(2_500);
    expect(asked).toEqual([]);
    listener.hear(rest, true);
    pass(WAKE_TIMING.SENTENCE_END_MS);
    expect(asked).toEqual([`${first.replace("Hey Raven, ", "")} ${rest}`]);
  });

  it("greets again when called twice, instead of asking its own name", () => {
    listener.hear("Hi, Raven.", true);
    pass(WAKE_TIMING.GREETING_MS);
    listener.hear("Hi, Raven.", true);
    pass(WAKE_TIMING.GREETING_MS);
    expect(greetings).toBe(2);
    expect(asked).toEqual([]);
  });

  it("takes the next sentence when a reply is expected", () => {
    listener.expectReply();
    listener.hear("I'll study tonight at eight.", true);
    pass(WAKE_TIMING.SENTENCE_END_MS);
    expect(asked).toEqual(["I'll study tonight at eight."]);
  });

  it("does not let repeated partial results delay the question", () => {
    listener.hear("Hey Raven what did I miss", false);
    pass(600);
    listener.hear("Hey Raven what did I miss", false);
    pass(WAKE_TIMING.MID_SENTENCE_MS - 600);
    expect(asked).toEqual(["what did I miss"]);
  });

  it("drops a partial wake phrase that the final transcript corrects", () => {
    listener.hear("Hey Raven", false);
    listener.hear("They're having lunch today.", true);
    pass(WAKE_TIMING.GIVE_UP_MS);
    expect(greetings).toBe(0);
    expect(asked).toEqual([]);
  });

  it("ignores talk about Raven, and goes quiet when no question follows", () => {
    listener.hear("Raven is taking notes for us today.", true);
    pass(WAKE_TIMING.GIVE_UP_MS);
    expect(greetings).toBe(0);
    listener.hear("Raven?", true);
    pass(WAKE_TIMING.GREETING_MS + WAKE_TIMING.GIVE_UP_MS);
    listener.hear("Anyway, back to the budget.", true);
    pass(WAKE_TIMING.MID_SENTENCE_MS);
    expect(greetings).toBe(1);
    expect(asked).toEqual([]);
  });

  it("stops listening after the time limit even if nobody pauses", () => {
    listener.hear("Hey Raven, tell me about", true);
    for (let i = 0; i < 25; i++) {
      pass(900);
      if (!asked.length) listener.hear(`more ${i}`, false);
    }
    expect(asked).toHaveLength(1);
  });
});
