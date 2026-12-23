import { asc, eq } from "drizzle-orm";
import { db } from "../../platform/db/client";
import { chapters, meetings } from "../../platform/db/schema";
import type { InCallRequest } from "../../platform/queues";
import { ask, REFUSAL } from "./ask";
import { findNewNotes, summarizeCall } from "./liveNotes";

export const SPOKEN_LIMIT = 400;

export interface Source {
  title: string;
  date: Date | null;
}

function shorten(answer: string): string {
  if (answer.length <= SPOKEN_LIMIT) return answer;
  const cut = answer.slice(0, SPOKEN_LIMIT);
  const sentenceEnd = cut.lastIndexOf(". ");
  return sentenceEnd > 0 ? cut.slice(0, sentenceEnd + 1) : `${cut.slice(0, cut.lastIndexOf(" "))}.`;
}

export function spokenReply(answer: string, source: Source | null): string {
  const body = shorten(answer.replace(/\s+([.,])/g, "$1").trim());
  if (!source) return body;
  const sentence = /[.!?]$/.test(body) ? body : `${body}.`;
  const day = source.date?.toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
  if (day && body.includes(day)) return sentence;
  return `${sentence} That was in ${source.title.slice(0, 80)}${day ? `, ${day}` : ""}.`;
}

async function describeSource(meetingId: string): Promise<Source | null> {
  const [meeting] = await db
    .select({ title: meetings.title, date: meetings.startedAt })
    .from(meetings)
    .where(eq(meetings.id, meetingId));
  if (!meeting) return null;
  if (meeting.title) return { title: meeting.title, date: meeting.date };
  const [first] = await db
    .select({ title: chapters.title })
    .from(chapters)
    .where(eq(chapters.meetingId, meetingId))
    .orderBy(asc(chapters.seq))
    .limit(1);
  return { title: first?.title ?? "an earlier meeting", date: meeting.date };
}

async function answerQuestion(question: InCallRequest): Promise<string> {
  const result = await ask(question.text, question.ownerId, {
    liveTranscript: question.transcript,
  });
  if (result.refused || (!result.citations.length && !result.usedLiveCall)) return REFUSAL;
  const source = result.citations.length
    ? await describeSource(result.citations[0].meetingId)
    : null;
  return spokenReply(result.answer, source);
}

export function handleInCall(request: InCallRequest): Promise<string> {
  if (request.kind === "notes") return findNewNotes(request);
  if (request.kind === "summary") return summarizeCall(request);
  return answerQuestion(request);
}
