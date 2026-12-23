import { describe, expect, it } from "vitest";
import { parseCommand, soundsLikeGoodbye } from "./commands";

describe("parseCommand", () => {
  it.each([
    ["send the summary.", { type: "summary" }],
    ["Can you please post a recap to everyone?", { type: "summary" }],
    ["summarize this call", { type: "summary" }],
    ["just write that down in chat", { type: "reply_in_chat", repeatLast: true }],
    [
      "check my meet with Arjun, and type that into chat.",
      { type: "ask_in_chat", question: "check my meet with Arjun" },
    ],
    [
      "what did we decide about pricing? Can you put it in the chat?",
      { type: "ask_in_chat", question: "what did we decide about pricing" },
    ],
    [
      "write in the chat what we decided about pricing",
      { type: "ask_in_chat", question: "what we decided about pricing" },
    ],
    ["Answer in the chat.", { type: "reply_in_chat", repeatLast: false }],
    ["answer out loud", { type: "reply_by_voice" }],
    ["take notes", { type: "notes_on" }],
    ["stop taking notes", { type: "notes_off" }],
    ["Please make a note of", { type: "note_next" }],
    ["take a note", { type: "note_next" }],
    ["Please make a note of my study plan for tonight", { type: "note", text: "my study plan for tonight" }],
    ["write this down: the budget is ninety thousand", { type: "note", text: "the budget is ninety thousand" }],
    ["Stop.", { type: "stop" }],
    ["note that Priya owns the hotel booking.", { type: "note", text: "Priya owns the hotel booking" }],
  ])("reads %s", (spoken, expected) => {
    expect(parseCommand(spoken)).toEqual(expected);
  });

  it.each([
    "what did we decide about pricing?",
    "what was the summary of the checkout call?",
    "give me a summary of the last meeting",
    "summarize the call with Arjun",
    "who is taking notes?",
    "what did Priya write in the chat?",
  ])("leaves the question %s alone", (spoken) => {
    expect(parseCommand(spoken)).toBeNull();
  });
});

describe("soundsLikeGoodbye", () => {
  it.each(["Okay, thanks everyone, bye.", "That's all for today.", "Let's wrap this up."])("hears %s", (s) => {
    expect(soundsLikeGoodbye(s)).toBe(true);
  });

  it.each(["That's all the budget we have.", "Let's go by the numbers.", "Thanks, I'll check."])("ignores %s", (s) => {
    expect(soundsLikeGoodbye(s)).toBe(false);
  });
});
