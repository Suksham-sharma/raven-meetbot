export interface ListedMeeting {
  meeting_id: string;
  title: string | null;
  participants: string[] | null;
}

const MIN_NAME_LENGTH = 3;
const COMMON_SHARE = 0.5;

function words(text: string): string[] {
  return text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
}

export function meetingsNamedIn<T extends ListedMeeting>(question: string, listed: T[]): T[] {
  const asked = new Set(words(question).filter((w) => w.length >= MIN_NAME_LENGTH));
  const attended = new Map<string, T[]>();
  for (const meeting of listed) {
    for (const name of new Set((meeting.participants ?? []).flatMap(words))) {
      if (asked.has(name)) attended.set(name, [...(attended.get(name) ?? []), meeting]);
    }
  }
  const distinctive = [...attended.values()].filter(
    (found) => found.length === 1 || found.length <= listed.length * COMMON_SHARE
  );
  const named = new Set(distinctive.flat());
  return listed.filter((meeting) => named.has(meeting));
}
