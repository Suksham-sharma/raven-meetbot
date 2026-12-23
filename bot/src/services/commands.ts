export type Command =
  | { type: "summary" }
  | { type: "ask_in_chat"; question: string }
  | { type: "reply_in_chat"; repeatLast: boolean }
  | { type: "reply_by_voice" }
  | { type: "notes_on" }
  | { type: "notes_off" }
  | { type: "note"; text: string }
  | { type: "note_next" }
  | { type: "stop" };

const POLITE = /^(?:(?:please|can you|could you|will you|would you|just|now|and|also)[\s,]+)*/i;
const IN_CHAT =
  /[\s,.?!]*(?:\b(?:and|then|also|please|just|can you|could you)\b[\s,]*)*\b(?:write|type|put|post|send|drop|share|reply|answer|respond|tell me)\b(?:\s+(?:that|this|it|them|me|us|down|back|the answer|the reply|everything)\b)*\s+(?:in|into|on|to)\s+(?:the\s+|this\s+)?(?:meet(?:ing)?\s+)?chat\b(?:\s+box)?[\s,.?!:]*/i;
const ASKS_ABOUT_CHAT = /^(?:what|who|when|why|did|has|have)\b[^,.?!]*\b(?:write|type|put|post|send|drop|share|reply|answer|respond)\s+(?:in|into|on|to)\b/i;
const NOTE =
  /^(?:note(?: down)?(?! ?taking)|(?:make|take|add|write) (?:a |this |that )?(?:quick )?note|(?:write|jot) (?:this |that )?down(?! (?:in|on|to)\b))(?: (?:of this|of that|of|that|this|down|in (?:the )?chat))*(?:[\s,.:]+(.+))?$/i;
const PAST_MEETING = /\b(?:last|previous|yesterday|earlier|with|from)\b/i;

export function parseCommand(spoken: string): Command | null {
  const text = spoken.trim().replace(POLITE, "").replace(/[.!?\s]+$/, "");

  if (/^(?:stop(?: it| talking)?|be quiet|quiet|never ?mind|cancel(?: that)?|enough)$/i.test(text)) {
    return { type: "stop" };
  }
  const note = text.match(NOTE);
  if (note) {
    const noted = note[1]?.trim() ?? "";
    return noted ? { type: "note", text: noted } : { type: "note_next" };
  }
  if (
    /^(?:(?:send|post|share|give|write|do|drop)\b.*\b(?:summary|recap)\b|summari[sz]e\b|recap\b|wrap (?:it |this )?up\b)/i.test(text) &&
    !PAST_MEETING.test(text)
  ) {
    return { type: "summary" };
  }
  const inChat = text.match(IN_CHAT);
  if (inChat && !ASKS_ABOUT_CHAT.test(text)) {
    const question = `${text.slice(0, inChat.index)} ${text.slice(inChat.index! + inChat[0].length)}`.trim();
    if (question.split(/\s+/).length >= 3) return { type: "ask_in_chat", question };
    return { type: "reply_in_chat", repeatLast: /\b(?:that|this|it)\b/i.test(inChat[0]) };
  }
  if (/^(?:speak|talk|(?:answer|reply|respond)\b.{0,30}\b(?:out loud|aloud|voice|speaking))\b/i.test(text)) {
    return { type: "reply_by_voice" };
  }
  if (/^(?:stop|pause|turn off|quit)\b.{0,30}\b(?:notes?|noting)\b/i.test(text)) {
    return { type: "notes_off" };
  }
  if (/^(?:start|turn on|take|keep|begin|resume)\b.{0,30}\b(?:notes?|noting)\b/i.test(text)) {
    return { type: "notes_on" };
  }
  return null;
}

const GOODBYE =
  /\b(?:bye|goodbye|see you (?:all|guys|later|soon|tomorrow|next)|talk (?:to you )?(?:later|soon)|let'?s wrap (?:this |it )?up|that'?s (?:all|it|everything) (?:for|from) (?:today|now|me|us)|thanks,? (?:everyone|everybody|all|guys))\b/i;

export function soundsLikeGoodbye(spoken: string): boolean {
  return GOODBYE.test(spoken);
}
