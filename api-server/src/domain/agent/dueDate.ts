const WEEKDAYS = [
  "sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday",
];

const SPOKEN_DAY = new RegExp(
  `^(?:(?:by|on|before|due|until|this)\\s+)*(today|tomorrow|${WEEKDAYS.join("|")})$`
);

const DEADLINE_IN_SPEECH = new RegExp(
  `\\b(?:by|before|due|until)\\s+(?:on\\s+|this\\s+)?(?:today|tomorrow|${WEEKDAYS.join("|")})\\b`,
  "gi"
);

export interface SpokenDeadline {
  said: string;
  due_date: string;
}

function daysUntil(day: string, from: Date): number | null {
  if (day === "today") return 0;
  if (day === "tomorrow") return 1;
  const days = (WEEKDAYS.indexOf(day) - from.getUTCDay() + 7) % 7;
  return days === 0 ? null : days;
}

export function resolveDueDate(due: string | null, meetingDate: Date | null): string | null {
  if (!due || !meetingDate) return null;
  const spoken = due.toLowerCase().trim().replace(/[.,]+$/, "").match(SPOKEN_DAY);
  if (!spoken) return null;
  const days = daysUntil(spoken[1], meetingDate);
  if (days === null) return null;
  const resolved = new Date(meetingDate);
  resolved.setUTCDate(resolved.getUTCDate() + days);
  return resolved.toISOString().slice(0, 10);
}

export function findDeadlines(text: string, meetingDate: Date | null): SpokenDeadline[] {
  const phrases = new Set(text.match(DEADLINE_IN_SPEECH) ?? []);
  return [...phrases].flatMap((said) => {
    const due_date = resolveDueDate(said, meetingDate);
    return due_date ? [{ said, due_date }] : [];
  });
}
