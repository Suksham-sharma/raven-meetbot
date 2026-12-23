import { randomUUID } from "crypto";
import { mkdirSync } from "fs";
import { readFile, unlink } from "fs/promises";
import path from "path";
import { setTimeout as sleep } from "timers/promises";
import { Page } from "playwright";
import botConfig from "../config";
import CallChat from "./callChat";
import { Command, parseCommand, soundsLikeGoodbye } from "./commands";
import Speaker from "./speaker";
import { WAKE_PHRASE, WakeListener } from "./wakeListener";

const UNAVAILABLE = "Sorry, I couldn't look that up just now.";
const GREETINGS = ["I'm listening.", "Go ahead.", "What do you need?"];
const LOOKING = [
  "One second, I'm going back through your meetings.",
  "Bear with me, this one's further back.",
  "Still looking, give me a moment.",
];
const QUESTIONS_OFF = "Questions are turned off for this call.";
const REPLY_POLL_MS = 150;
const REPLY_TIMEOUT_MS = 50_000;
const SLOW_LOOKUP_MS = 3_000;
const MAX_LOOKUPS = 80;
const MOVE_TO_CHAT_MS = 4_000;
const TRANSCRIPT_CHARS = 12_000;
const SUMMARY_CHARS = 60_000;
const MAX_REQUESTS = 40;
const NOTES_INTERVAL_MS = 15_000;
const NOTES_MIN_NEW_CHARS = 40;
const SUMMARY_MIN_CHARS = 60;

type RequestKind = "ask" | "notes" | "summary";

function plain(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}' ]/gu, "").replace(/\s+/g, " ").trim();
}

class CallAssistant {
  private readonly chat: CallChat;
  private readonly speaker: Speaker;
  private readonly listener: WakeListener;
  private readonly questionsAllowed = botConfig.REPLY_MODE !== "off";
  private replyBy: "voice" | "chat" = botConfig.REPLY_MODE === "voice" ? "voice" : "chat";
  private notesTimer: ReturnType<typeof setInterval> | null = null;
  private notes: string[] = [];
  private notesReadUpTo = 0;
  private notesBusy = false;
  private saidBefore = "";
  private early: { question: string; reply: Promise<string | null> } | null = null;
  private lookups = 0;
  private spokenToRaven: string[] = [];
  private lastReply = "";
  private turn = 0;
  private requests = 0;
  private greetings = 0;
  private slowLookups = 0;
  private noteComesNext = false;
  private answering: { inChat: boolean; reply: string | null } | null = null;
  private summaryPosted = false;

  constructor(
    page: Page,
    private readonly transcript: () => string,
    private readonly currentSpeaker: () => string | null
  ) {
    this.chat = new CallChat(page);
    this.speaker = new Speaker(page);
    this.listener = new WakeListener({
      onQuestion: (question) => void this.handle(question),
      onWake: () => {
        console.log("[Assistant] Heard the wake phrase");
        this.turn++;
        this.noteComesNext = false;
        this.saidBefore = this.conversation();
        void this.attempt("stop talking", () => this.speaker.interrupt());
        if (this.replyBy === "voice") void this.speaker.connect().catch(() => {});
      },
      onGreeting: () => void this.attempt("greet", () => this.greet()),
      onDraft: (question) => this.lookUpEarly(question),
    });
    mkdirSync(botConfig.ANSWERS_DIR, { recursive: true });
    if (this.replyBy === "voice") {
      void this.attempt("open the microphone", async () => {
        await this.speaker.openMicrophone();
        await this.speaker.connect();
      });
    }
    this.prepareGreeting();
    if (botConfig.LIVE_NOTES) this.startNotes();
    void this.attempt("introduce", () => this.introduce());
    console.log(`[Assistant] Listening for "Hey Raven", replies=${botConfig.REPLY_MODE}, notes=${botConfig.LIVE_NOTES}`);
  }

  hear(text: string, isFinal: boolean): void {
    this.prepareGreeting();
    if (isFinal && this.notesTimer && !this.summaryPosted && soundsLikeGoodbye(text)) {
      void this.attempt("post the closing summary", () => this.postSummary({ asked: false }));
    }
    if (isFinal && this.movesAnswerToChat(text)) return;
    this.listener.hear(text, isFinal);
  }

  stop(): void {
    this.listener.stop();
    this.stopNotes();
    void this.speaker.close();
  }

  private async introduce(): Promise<void> {
    if (!botConfig.LIVE_NOTES) return;
    await this.chat.post(
      'Raven is taking notes. Decisions and to-dos will show up here as you make them. Say "Hey Raven, send the summary" for a recap.'
    );
  }

  private movesAnswerToChat(text: string): boolean {
    const answering = this.answering;
    if (!answering || answering.inChat || parseCommand(text)?.type !== "reply_in_chat") return false;
    console.log("[Assistant] Moving this answer to the chat");
    answering.inChat = true;
    this.spokenToRaven.push(plain(text));
    const { reply } = answering;
    if (reply) void this.attempt("post the answer", () => this.chat.post(reply));
    return true;
  }

  someoneIsTalking(): void {
    if (!this.speaker.isTalking()) return;
    console.log("[Assistant] Someone started talking, stopping");
    void this.attempt("stop talking", () => this.speaker.interrupt());
  }

  private async greet(): Promise<void> {
    const greeting = this.nextGreeting();
    this.greetings++;
    this.prepareGreeting();
    await this.reply(greeting);
  }

  private nextGreeting(): string {
    if (this.greetings > 0) return GREETINGS[(this.greetings - 1) % GREETINGS.length];
    const name = this.currentSpeaker()?.split(/\s+/)[0];
    return `Hi${name ? ` ${name}` : ""}, what can I help with?`;
  }

  private prepareGreeting(): void {
    if (this.replyBy !== "voice") return;
    void this.speaker.prepare(this.nextGreeting()).catch(() => {});
  }

  private conversation(): string {
    return this.transcript()
      .split("\n")
      .filter((line) => {
        const said = line.replace(/^[^:]{1,60}: /, "");
        return !WAKE_PHRASE.test(said) && !this.spokenToRaven.some((s) => s.includes(plain(said)));
      })
      .join("\n");
  }

  private async handle(spoken: string): Promise<void> {
    if (this.requests >= MAX_REQUESTS) return;
    this.requests++;
    this.spokenToRaven.push(plain(spoken));
    await this.attempt("answer", async () => {
      if (this.noteComesNext) {
        this.noteComesNext = false;
        return this.saveNote(spoken);
      }
      const command = parseCommand(spoken);
      if (command) await this.run(command);
      else if (this.questionsAllowed) await this.answer(spoken);
      else await this.reply(QUESTIONS_OFF);
    });
  }

  private async run(command: Command): Promise<void> {
    console.log(`[Assistant] Command: ${command.type}`);
    switch (command.type) {
      case "summary":
        return this.postSummary({ asked: true });
      case "ask_in_chat":
        return this.questionsAllowed
          ? this.answer(command.question, "chat")
          : this.reply(QUESTIONS_OFF);
      case "reply_in_chat":
        this.replyBy = "chat";
        await this.speaker.close();
        return this.chat.post(
          command.repeatLast && this.lastReply ? this.lastReply : "Okay, I'll answer here in the chat."
        );
      case "reply_by_voice":
        this.replyBy = "voice";
        return this.reply("Okay, I'll answer out loud.");
      case "notes_on":
        this.startNotes();
        return this.reply("Okay, I'll post notes in the chat.");
      case "notes_off":
        this.stopNotes();
        return this.reply("Okay, I've stopped posting notes.");
      case "note":
        return this.saveNote(command.text);
      case "note_next":
        this.noteComesNext = true;
        this.listener.expectReply();
        return this.reply("Sure, what should I write?");
      case "stop":
        return;
    }
  }

  private async saveNote(text: string): Promise<void> {
    const name = this.currentSpeaker();
    const note = `Note${name ? ` from ${name}` : ""}: ${text}`;
    this.notes.push(note);
    await this.chat.post(note);
    if (this.replyBy === "voice") await this.speaker.say("Noted, it's in the chat.");
  }

  private lookUpEarly(question: string): void {
    if (this.noteComesNext || !this.questionsAllowed || this.lookups >= MAX_LOOKUPS) return;
    const command = parseCommand(question);
    if (command && command.type !== "ask_in_chat") return;
    const toLookUp = command?.question ?? question;
    if (this.early?.question === toLookUp) return;
    this.early = { question: toLookUp, reply: this.lookUp(toLookUp) };
  }

  private lookUp(question: string): Promise<string | null> {
    this.lookups++;
    return this.request("ask", {
      text: question,
      transcript: this.saidBefore.slice(-TRANSCRIPT_CHARS),
    });
  }

  private async answer(question: string, replyBy = this.replyBy): Promise<void> {
    const startedAt = Date.now();
    const turn = this.turn;
    const pending = this.early?.question === question ? this.early.reply : this.lookUp(question);
    this.early = null;
    const answering = { inChat: replyBy === "chat", reply: null as string | null };
    this.answering = answering;
    const slow = await Promise.race([pending.then(() => false), sleep(SLOW_LOOKUP_MS, true)]);
    if (slow && !answering.inChat && turn === this.turn) {
      void this.speaker.say(LOOKING[this.slowLookups++ % LOOKING.length]).catch(() => {});
    }
    const reply = (await pending) ?? UNAVAILABLE;
    console.log(`[Assistant] Answer ready after ${Date.now() - startedAt} ms`);
    if (turn !== this.turn) return;
    this.lastReply = reply;
    answering.reply = reply;
    await this.reply(reply, answering.inChat ? "chat" : "voice");
    setTimeout(() => {
      if (this.answering === answering) this.answering = null;
    }, MOVE_TO_CHAT_MS).unref();
  }

  private reply(text: string, replyBy = this.replyBy): Promise<void> {
    return replyBy === "voice" ? this.speaker.say(text) : this.chat.post(text);
  }

  private startNotes(): void {
    if (this.notesTimer) return;
    this.notesTimer = setInterval(() => void this.takeNotes(), NOTES_INTERVAL_MS);
  }

  private stopNotes(): void {
    if (this.notesTimer) clearInterval(this.notesTimer);
    this.notesTimer = null;
  }

  private async takeNotes(): Promise<void> {
    if (this.listener.isListening()) return;
    const said = this.conversation();
    if (this.notesBusy || said.length - this.notesReadUpTo < NOTES_MIN_NEW_CHARS) return;
    this.notesBusy = true;
    await this.attempt("take notes", async () => {
      const found = await this.request("notes", {
        text: "",
        transcript: said.slice(-TRANSCRIPT_CHARS),
        notes: this.notes,
      });
      if (found === null) return;
      this.notesReadUpTo = said.length;
      if (!found.trim() || !this.notesTimer) return;
      this.notes.push(...found.split("\n"));
      await this.chat.post(found);
      console.log(`[Assistant] Posted ${found.split("\n").length} note(s)`);
    });
    this.notesBusy = false;
  }

  private async postSummary({ asked }: { asked: boolean }): Promise<void> {
    const said = this.conversation();
    if (said.length < SUMMARY_MIN_CHARS) {
      if (asked) await this.reply("There isn't enough to summarize yet.");
      return;
    }
    this.summaryPosted = true;
    const summary = await this.request("summary", {
      text: "",
      transcript: said.slice(-SUMMARY_CHARS),
      notes: this.notes,
    });
    if (!summary) {
      this.summaryPosted = false;
      if (asked) await this.reply(UNAVAILABLE);
      return;
    }
    await this.chat.post(summary);
    console.log("[Assistant] Posted the summary");
    if (asked && this.replyBy === "voice") await this.speaker.say("The summary is in the chat.");
  }

  private async request(
    kind: RequestKind,
    body: { text: string; transcript: string; notes?: string[] }
  ): Promise<string | null> {
    const id = randomUUID();
    console.log(`[BOT_QUESTION] ${JSON.stringify({ id, kind, notes: [], ...body })}`);
    const file = path.join(botConfig.ANSWERS_DIR, id);
    const deadline = Date.now() + REPLY_TIMEOUT_MS;
    while (Date.now() < deadline) {
      const raw = await readFile(file, "utf8").catch(() => null);
      if (raw !== null) {
        await unlink(file).catch(() => {});
        return (JSON.parse(raw) as { reply: string | null }).reply;
      }
      await sleep(REPLY_POLL_MS);
    }
    return null;
  }

  private async attempt(what: string, action: () => Promise<void>): Promise<void> {
    try {
      await action();
    } catch (err) {
      console.error(`[Assistant] Could not ${what}:`, err instanceof Error ? err.message : err);
    }
  }
}

export default CallAssistant;
