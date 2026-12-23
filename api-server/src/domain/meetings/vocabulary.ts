import { desc, eq } from "drizzle-orm";
import { db } from "../../platform/db/client";
import { meetings } from "../../platform/db/schema";

const RECENT_MEETINGS = 100;
const MAX_NAMES = 60;
const MIN_NAME_LENGTH = 3;

export function namesToListenFor(participants: (string[] | null)[]): string[] {
  const names = new Map<string, string>();
  for (const word of participants.flatMap((p) => p ?? []).flatMap((name) => name.split(/[^\p{L}'-]+/u))) {
    const key = word.toLowerCase();
    if (word.length >= MIN_NAME_LENGTH && key !== "speaker" && !names.has(key)) names.set(key, word);
  }
  return [...names.values()].slice(0, MAX_NAMES);
}

export async function knownNames(ownerId: string): Promise<string[]> {
  const rows = await db
    .select({ participants: meetings.participants })
    .from(meetings)
    .where(eq(meetings.ownerId, ownerId))
    .orderBy(desc(meetings.startedAt))
    .limit(RECENT_MEETINGS);
  return namesToListenFor(rows.map((r) => r.participants as string[] | null));
}
