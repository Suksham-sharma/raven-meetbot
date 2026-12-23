import { BrowserContext } from "playwright";

export function replaceMicrophone(): void {
  let audio: { ctx: AudioContext; out: MediaStreamAudioDestinationNode } | null = null;
  const voice = () => {
    if (!audio) {
      const ctx = new AudioContext();
      audio = { ctx, out: ctx.createMediaStreamDestination() };
    }
    return audio;
  };

  const getUserMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
  navigator.mediaDevices.getUserMedia = async (constraints) => {
    const stream = await getUserMedia(constraints);
    for (const track of stream.getAudioTracks()) {
      stream.removeTrack(track);
      track.stop();
      stream.addTrack(voice().out.stream.getAudioTracks()[0].clone());
    }
    return stream;
  };

  const LEAD_S = 0.06;
  const playing = new Set<AudioBufferSourceNode>();
  let playedUpTo = 0;

  window.__playPcm = (base64, sampleRate) => {
    const { ctx, out } = voice();
    void ctx.resume();
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const samples = new Int16Array(bytes.buffer, 0, bytes.length >> 1);
    if (!samples.length) return;
    const buffer = ctx.createBuffer(1, samples.length, sampleRate);
    buffer.copyToChannel(Float32Array.from(samples, (s) => s / 0x8000), 0);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(out);
    source.onended = () => playing.delete(source);
    playing.add(source);
    playedUpTo = Math.max(playedUpTo, ctx.currentTime + LEAD_S);
    source.start(playedUpTo);
    playedUpTo += buffer.duration;
  };
  window.__isSpeaking = () => playing.size > 0;
  window.__stopSpeaking = () => {
    playing.forEach((source) => source.stop());
    playing.clear();
    playedUpTo = 0;
  };
}

export async function installVoiceOut(context: BrowserContext): Promise<void> {
  await context.addInitScript(replaceMicrophone);
}
