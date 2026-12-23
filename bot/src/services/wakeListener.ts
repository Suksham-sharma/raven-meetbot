export const WAKE_PHRASE =
  /(?:\b(?:hey|hi|hello|okay|ok)[\s,.!]+(?:raven|ravens|ravin)\b|^\s*raven(?=\s*[,.!?]))[\s,.!?:]*/i;
const MIN_WORDS = 2;
const UNFINISHED =
  /(?:\b(?:a|an|the|my|our|your|his|her|their|this|that's|what's|who's|with|about|of|for|from|to|in|on|at|by|and|or|but|is|are|was|were|did|do|does|can|could|would|should|if|when|which|because|um|uh|like|i|i'm|i'll|we|we'll|you|he|she|they|it|will|has|have|had|be|been|not|than|then|so|per|between)|[,\u2026-])[\s.]*$/i;

export const WAKE_TIMING = {
  GREETING_MS: 150,
  SENTENCE_END_MS: 200,
  MID_SENTENCE_MS: 1_200,
  UNFINISHED_MS: 3_000,
  GIVE_UP_MS: 8_000,
  MAX_QUESTION_MS: 20_000,
};

export interface WakeHandlers {
  onQuestion: (question: string) => void;
  onWake?: () => void;
  onGreeting?: () => void;
  onDraft?: (question: string) => void;
}

export class WakeListener {
  private awake = false;
  private greeted = false;
  private finals: string[] = [];
  private interim = "";
  private wokeAt = 0;
  private timer: ReturnType<typeof setTimeout> | null = null;

  constructor(private readonly handlers: WakeHandlers) {}

  hear(text: string, isFinal: boolean): void {
    if (!this.awake) {
      if (!WAKE_PHRASE.test(text)) return;
      this.awake = true;
      this.wokeAt = Date.now();
      this.handlers.onWake?.();
    }
    const before = this.question();
    if (this.greeted && WAKE_PHRASE.test(text)) {
      this.finals = [];
      this.greeted = !isFinal;
    }
    if (isFinal) this.finals.push(text.trim());
    this.interim = isFinal ? "" : text.trim();

    const question = this.question();
    if (question === null) return this.stop();
    if (question === before && !isFinal && this.timer) return;
    if (isFinal && this.isLongEnough(question) && !UNFINISHED.test(question)) this.handlers.onDraft?.(question);
    this.wait(this.pauseFor(question, isFinal));
  }

  expectReply(): void {
    this.stop();
    this.awake = true;
    this.greeted = true;
    this.wokeAt = Date.now();
    this.wait(WAKE_TIMING.GIVE_UP_MS);
  }

  isListening(): boolean {
    return this.awake;
  }

  stop(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    this.awake = false;
    this.greeted = false;
    this.finals = [];
    this.interim = "";
  }

  private question(): string | null {
    const heard = [...this.finals, this.interim].filter(Boolean).join(" ");
    const wake = [...heard.matchAll(new RegExp(WAKE_PHRASE, "gi"))].at(-1);
    if (wake) return heard.slice(wake.index + wake[0].length).trim();
    return this.greeted || !heard ? heard : null;
  }

  private isLongEnough(question: string): boolean {
    return question.split(/\s+/).filter(Boolean).length >= MIN_WORDS;
  }

  private pauseFor(question: string, isFinal: boolean): number {
    if (!this.isLongEnough(question)) {
      if (this.greeted) return WAKE_TIMING.GIVE_UP_MS;
      return isFinal ? WAKE_TIMING.GREETING_MS : WAKE_TIMING.UNFINISHED_MS;
    }
    let pause = WAKE_TIMING.MID_SENTENCE_MS;
    if (UNFINISHED.test(question)) pause = WAKE_TIMING.UNFINISHED_MS;
    else if (isFinal && /[.?!]$/.test(question)) pause = WAKE_TIMING.SENTENCE_END_MS;
    const left = WAKE_TIMING.MAX_QUESTION_MS - (Date.now() - this.wokeAt);
    return Math.min(pause, Math.max(0, left));
  }

  private wait(ms: number): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => this.finish(), ms);
  }

  private finish(): void {
    const question = this.question() ?? "";
    if (this.isLongEnough(question)) {
      this.stop();
      this.handlers.onQuestion(question);
    } else if (this.greeted) {
      this.stop();
    } else {
      this.greeted = true;
      this.handlers.onGreeting?.();
      this.wait(WAKE_TIMING.GIVE_UP_MS);
    }
  }
}
