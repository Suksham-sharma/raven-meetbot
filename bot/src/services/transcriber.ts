import { DeepgramClient, type Deepgram } from "@deepgram/sdk";
import botConfig from "../config";
import { createStorageSink, StorageSink } from "./storageSink";

export interface TranscriptSegment {
  speaker: number;
  text: string;
  start: number;
  end: number;
  confidence: number;
  isFinal: boolean;
}

type V1Socket = Awaited<
  ReturnType<InstanceType<typeof DeepgramClient>["listen"]["v1"]["connect"]>
>;

export const SPEECH_SAMPLE_RATE = 16_000;

class Transcriber {
  private client: DeepgramClient;
  private connection: V1Socket | null = null;
  private transcriptSink: StorageSink | null = null;
  private segments: TranscriptSegment[] = [];
  private jsonlBuffer: string[] = [];
  private flushTimer: ReturnType<typeof setInterval> | null = null;
  private connected = false;
  private audioStartedAt = 0;
  private meetingId: string;

  constructor(
    meetingId: string,
    private readonly onSpeech?: (text: string, isFinal: boolean) => void
  ) {
    this.client = new DeepgramClient({ apiKey: botConfig.DEEPGRAM_API_KEY });
    this.meetingId = meetingId;
  }

  async start(): Promise<void> {
    this.transcriptSink = createStorageSink(`${this.meetingId}.transcript.jsonl`);
    await this.transcriptSink.init();

    this.connection = await this.client.listen.v1.connect({
      Authorization: `Token ${botConfig.DEEPGRAM_API_KEY}`,
      model: "nova-3",
      encoding: "linear16",
      sample_rate: SPEECH_SAMPLE_RATE,
      language: "en",
      punctuate: "true",
      diarize: "true",
      interim_results: this.onSpeech ? "true" : "false",
      ...(this.onSpeech ? { keyterm: ["Raven", ...botConfig.KNOWN_NAMES], endpointing: 200 } : {}),
    });

    this.connection.on("open", () => {
      this.connected = true;
      console.log("[Transcriber] Deepgram connection opened");
    });

    this.connection.on("message", (data) => {
      if (data.type === "Results") {
        this.handleResult(data);
      }
    });

    this.connection.on("error", (err) => {
      console.error("[Transcriber] Deepgram error:", err.message);
    });

    this.connection.on("close", () => {
      this.connected = false;
      console.log("[Transcriber] Deepgram connection closed");
    });

    this.connection.connect();
    await this.connection.waitForOpen();

    this.flushTimer = setInterval(() => this.flushToSink(), 30_000);

    console.log("[Transcriber] Started");
  }

  sendAudio(chunk: Buffer): void {
    if (!this.connected || !this.connection) return;

    this.audioStartedAt ||= Date.now();
    try {
      this.connection.sendMedia(chunk);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.warn(`[Transcriber] Failed to send audio: ${message}`);
    }
  }

  private handleResult(data: Deepgram.listen.ListenV1Results): void {
    const alt = data.channel?.alternatives?.[0];
    if (!alt?.transcript) return;

    const isFinal = Boolean(data.is_final);
    this.onSpeech?.(alt.transcript, isFinal);
    if (!isFinal) return;

    const words = alt.words ?? [];

    if (words.length > 0) {
      let currentSpeaker = words[0].speaker ?? 0;
      let segmentWords: typeof words = [];

      for (const word of words) {
        const speaker = word.speaker ?? 0;
        if (speaker !== currentSpeaker && segmentWords.length > 0) {
          this.addSegment(currentSpeaker, segmentWords, isFinal);
          segmentWords = [];
          currentSpeaker = speaker;
        }
        segmentWords.push(word);
      }

      if (segmentWords.length > 0) {
        this.addSegment(currentSpeaker, segmentWords, isFinal);
      }
    } else if (alt.transcript.trim()) {
      const segment: TranscriptSegment = {
        speaker: 0,
        text: alt.transcript.trim(),
        start: data.start ?? 0,
        end: (data.start ?? 0) + (data.duration ?? 0),
        confidence: alt.confidence ?? 0,
        isFinal,
      };
      this.segments.push(segment);
      this.jsonlBuffer.push(JSON.stringify(segment));
    }
  }

  private addSegment(
    speaker: number,
    words: Array<{
      word: string;
      start: number;
      end: number;
      confidence: number;
    }>,
    isFinal: boolean
  ): void {
    const segment: TranscriptSegment = {
      speaker,
      text: words.map((w) => w.word).join(" "),
      start: words[0].start,
      end: words[words.length - 1].end,
      confidence:
        words.reduce((sum, w) => sum + w.confidence, 0) / words.length,
      isFinal,
    };
    this.segments.push(segment);
    this.jsonlBuffer.push(JSON.stringify(segment));
  }

  private async flushToSink(): Promise<void> {
    if (this.jsonlBuffer.length === 0 || !this.transcriptSink) return;

    const data = this.jsonlBuffer.join("\n") + "\n";
    this.jsonlBuffer = [];

    try {
      await this.transcriptSink.addChunk(Buffer.from(data, "utf-8"));
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.error(`[Transcriber] Failed to flush transcript: ${message}`);
    }
  }

  async stop(): Promise<TranscriptSegment[]> {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }

    if (this.connection && this.connected) {
      try {
        this.connection.sendFinalize({ type: "Finalize" });
        await new Promise((r) => setTimeout(r, 2000));
        this.connection.close();
      } catch {
      }
    }

    await this.flushToSink();

    if (this.transcriptSink) {
      await this.transcriptSink
        .complete()
        .catch((err) => console.warn("[Transcriber] Transcript not stored:", err.message));
    }

    console.log(
      `[Transcriber] Stopped. ${this.segments.length} segments captured.`
    );
    return this.segments;
  }

  getSegments(): TranscriptSegment[] {
    return this.segments;
  }

  spokenAt(segment: TranscriptSegment): { startMs: number; endMs: number } {
    return {
      startMs: Math.round(this.audioStartedAt + segment.start * 1000),
      endMs: Math.round(this.audioStartedAt + segment.end * 1000),
    };
  }

  getProcessedSeconds(): number {
    return Math.round(this.segments.reduce((max, s) => Math.max(max, s.end), 0));
  }
}

export default Transcriber;
