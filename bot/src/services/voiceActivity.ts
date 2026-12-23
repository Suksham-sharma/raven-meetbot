const LOUD = 0.012;
const FRAMES_REMEMBERED = 8;
const LOUD_FRAMES_NEEDED = 5;

export class VoiceActivity {
  private recent: boolean[] = [];

  constructor(private readonly onTalking: () => void) {}

  hear(pcm: Buffer): void {
    this.recent.push(loudness(pcm) >= LOUD);
    if (this.recent.length > FRAMES_REMEMBERED) this.recent.shift();
    if (this.recent.filter(Boolean).length >= LOUD_FRAMES_NEEDED) this.onTalking();
  }
}

function loudness(pcm: Buffer): number {
  const samples = pcm.length >> 1;
  if (!samples) return 0;
  let total = 0;
  for (let i = 0; i < samples; i++) total += (pcm.readInt16LE(i * 2) / 0x8000) ** 2;
  return Math.sqrt(total / samples);
}
