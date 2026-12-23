import { describe, expect, it } from "vitest";
import { meetingsNamedIn } from "./namedMeetings";

const meeting = (meeting_id: string, participants: string[]) => ({ meeting_id, title: null, participants });
const LISTED = [
  meeting("solo", ["Suksham"]),
  meeting("sept", ["Suksham", "Arjun Mehta"]),
  meeting("offsite", ["Suksham", "Priya"]),
  meeting("june", ["suksham", "Arjun Mehta"]),
];
const ids = (question: string) => meetingsNamedIn(question, LISTED).map((m) => m.meeting_id);

describe("meetingsNamedIn", () => {
  it("finds every meeting with the person, newest first", () => {
    expect(ids("can you check my meeting with Arjun?")).toEqual(["sept", "june"]);
  });

  it("ignores a name that is in most meetings", () => {
    expect(ids("what did Suksham and Priya agree?")).toEqual(["offsite"]);
  });

  it("finds nothing when nobody is named", () => {
    expect(ids("what did we decide about pricing?")).toEqual([]);
  });
});
