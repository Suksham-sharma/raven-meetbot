interface MeetBotWindow {
  __saveChunk: (data: string) => void;
  __sendAudioChunk: (data: string) => void;
  __finishRecording: () => Promise<void>;
  _mediaRecorder?: MediaRecorder;
  _speechCtx?: AudioContext;
  _speechTap?: ScriptProcessorNode;
  _recordingStream?: MediaStream;
  _audioScanTimer?: number;
  _audioCtx?: AudioContext;

  __pcs?: RTCPeerConnection[];
  __speakerEvent: (line: string) => void;
  __speakerStop?: () => void;
  __playPcm: (base64: string, sampleRate: number) => void;
  __isSpeaking: () => boolean;
  __stopSpeaking: () => void;
}

interface DisplayMediaOptions extends DisplayMediaStreamOptions {
  preferCurrentTab?: boolean;
}

declare global {
  interface Window extends MeetBotWindow {}
  interface MediaDevices {
    getDisplayMedia(options?: DisplayMediaOptions): Promise<MediaStream>;
  }
}

export {};
