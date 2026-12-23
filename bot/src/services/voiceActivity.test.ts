import { describe, expect, it, vi } from "vitest";
import { VoiceActivity } from "./voiceActivity";

const frame = (level: number) => {
  const pcm = Buffer.alloc(2048);
  for (let i = 0; i < 1024; i++) pcm.writeInt16LE(Math.round(Math.sin(i / 5) * level * 0x7fff), i * 2);
  return pcm;
};

describe("VoiceActivity", () => {
  it("notices speech within a third of a second", () => {
    const onTalking = vi.fn();
    const activity = new VoiceActivity(onTalking);
    for (let i = 0; i < 6; i++) activity.hear(frame(0.1));
    expect(onTalking).toHaveBeenCalled();
  });

  it("ignores silence, hum and a single click", () => {
    const onTalking = vi.fn();
    const activity = new VoiceActivity(onTalking);
    for (let i = 0; i < 20; i++) activity.hear(frame(i === 10 ? 0.5 : 0.005));
    expect(onTalking).not.toHaveBeenCalled();
  });
});
