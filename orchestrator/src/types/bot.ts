export interface MeetBotJob {
  url: string;
  botName: string;
  maxDurationMinutes: number | null;
  ownerId?: string | null;
  title?: string | null;
  replies?: "off" | "voice" | "chat";
  liveNotes?: boolean;
  knownNames?: string[];
  scheduledStartMs?: number | null;
  calendarScheduleId?: number | null;
}

export interface StatusEvent {
  state: string;
  timestamp: string;
  recording?: string;
  speakers?: string;
  [key: string]: unknown;
}

export interface BotQuestion {
  id: string;
  kind: "ask" | "notes" | "summary";
  text: string;
  transcript: string;
  notes: string[];
}

export interface BotMetrics {
  deepgramSeconds: number;
  r2BytesStored: number;
}

export const TERMINAL_STATES = new Set([
  "ended",
  "kicked",
  "error",
  "timeout",
  "complete",
]);

export const POST_JOIN_STATES = new Set([
  "admitted",
  "recording",
  "alone_detected",
  "finalizing_upload",
  "complete",
]);
