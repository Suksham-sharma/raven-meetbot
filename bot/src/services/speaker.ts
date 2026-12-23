import { setTimeout as sleep } from "timers/promises";
import { Page } from "playwright";
import botConfig from "../config";
import { MEET_SELECTORS } from "../config/constants";

const SAMPLE_RATE = 24_000;
const VOICE_PATH = `api.deepgram.com/v1/speak?model=${botConfig.VOICE_MODEL}&encoding=linear16&sample_rate=${SAMPLE_RATE}`;
const CONNECT_TIMEOUT_MS = 5_000;
const SPEECH_TIMEOUT_MS = 20_000;
const DRAIN_POLL_MS = 60;

interface Utterance {
  interrupted: boolean;
  generated: () => void;
}

class Speaker {
  private prepared = new Map<string, string>();
  private socket: Promise<WebSocket> | null = null;
  private current: Utterance | null = null;
  private queue: Promise<void> = Promise.resolve();
  private interruptions = 0;

  constructor(private readonly page: Page) {}

  isTalking(): boolean {
    return this.current !== null;
  }

  connect(): Promise<WebSocket> {
    this.socket ??= this.openSocket();
    return this.socket;
  }

  async prepare(text: string): Promise<void> {
    if (this.prepared.has(text)) return;
    this.prepared.set(text, "");
    const res = await fetch(`https://${VOICE_PATH}&container=none`, {
      method: "POST",
      headers: {
        Authorization: `Token ${botConfig.DEEPGRAM_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text }),
      signal: AbortSignal.timeout(SPEECH_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`voice request returned ${res.status}`);
    this.prepared.set(text, Buffer.from(await res.arrayBuffer()).toString("base64"));
  }

  say(text: string): Promise<void> {
    const queuedAt = this.interruptions;
    const spoken = this.queue.then(() =>
      this.interruptions === queuedAt ? this.speak(text) : undefined
    );
    this.queue = spoken.catch(() => {});
    return spoken;
  }

  async interrupt(): Promise<void> {
    this.interruptions++;
    if (!this.current) return;
    this.current.interrupted = true;
    this.current.generated();
    const socket = this.socket;
    this.socket = null;
    await this.page.evaluate(() => window.__stopSpeaking());
    (await socket)?.close();
    void this.connect().catch(() => {});
  }

  openMicrophone(): Promise<void> {
    return this.setMicrophone("on");
  }

  async close(): Promise<void> {
    const socket = this.socket;
    this.socket = null;
    await this.setMicrophone("off").catch(() => {});
    (await socket?.catch(() => null))?.close();
  }

  private async speak(text: string): Promise<void> {
    const ready = this.prepared.get(text);
    const socket = ready ? null : await this.connect();
    await this.openMicrophone();
    let generated = () => {};
    const done = new Promise<void>((resolve) => (generated = resolve));
    const utterance: Utterance = { interrupted: false, generated };
    this.current = utterance;
    try {
      if (ready) {
        await this.playPcm(ready);
      } else {
        socket?.send(JSON.stringify({ type: "Speak", text }));
        socket?.send(JSON.stringify({ type: "Flush" }));
        await Promise.race([done, sleep(SPEECH_TIMEOUT_MS)]);
      }
      while (!utterance.interrupted && (await this.page.evaluate(() => window.__isSpeaking()))) {
        await sleep(DRAIN_POLL_MS);
      }
    } finally {
      this.current = null;
    }
  }

  private playPcm(audio: string): Promise<void> {
    return this.page.evaluate(({ pcm, rate }) => window.__playPcm(pcm, rate), {
      pcm: audio,
      rate: SAMPLE_RATE,
    });
  }

  private openSocket(): Promise<WebSocket> {
    const socket = new WebSocket(`wss://${VOICE_PATH}`, ["token", botConfig.DEEPGRAM_API_KEY]);
    socket.binaryType = "arraybuffer";
    let live = false;
    socket.onmessage = ({ data }) => {
      if (!live || this.socket !== opened || !this.current || this.current.interrupted) return;
      if (typeof data === "string") {
        if ((JSON.parse(data) as { type: string }).type === "Flushed") this.current.generated();
        return;
      }
      this.playPcm(Buffer.from(data as ArrayBuffer).toString("base64")).catch(() => {});
    };
    const opened = new Promise<WebSocket>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("voice connection timed out")), CONNECT_TIMEOUT_MS);
      socket.onopen = () => {
        clearTimeout(timer);
        live = true;
        resolve(socket);
      };
      socket.onerror = () => {
        clearTimeout(timer);
        reject(new Error("voice connection failed"));
      };
      socket.onclose = () => {
        live = false;
        if (this.socket !== opened) return;
        this.socket = null;
        this.current?.generated();
      };
    });
    opened.catch(() => {
      if (this.socket === opened) this.socket = null;
    });
    return opened;
  }

  private async setMicrophone(state: "on" | "off"): Promise<void> {
    const button = this.page.locator(MEET_SELECTORS.MIC_TOGGLE[state]).first();
    if ((await button.count()) === 0) return;
    await button.dispatchEvent("click");
  }
}

export default Speaker;
