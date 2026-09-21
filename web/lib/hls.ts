"use client";

import * as React from "react";
import type Hls from "hls.js";
import type { Recording } from "./types";

export interface QualityLevel {
  index: number;
  height: number;
  label: string;
}

export interface HlsPlayback {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  levels: QualityLevel[];
  activeHeight: number | null;
  selected: number;
  setLevel: (index: number) => void;
}

export const AUTO_LEVEL = -1;

// hls.js needs Media Source Extensions. iOS Safari has none but plays HLS
// natively off a plain src, so both paths give adaptive playback; only the
// manual level menu is exclusive to the hls.js path.
export function useHlsPlayback(
  recording: Recording
): HlsPlayback {
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const [levels, setLevels] = React.useState<QualityLevel[]>([]);
  const [activeHeight, setActiveHeight] = React.useState<number | null>(null);
  const [selected, setSelected] = React.useState(AUTO_LEVEL);
  const hlsRef = React.useRef<Hls | null>(null);

  const hlsUrl = recording.hls_url;
  const mp4Url = recording.url;

  React.useEffect(() => {
    const el = videoRef.current;
    if (!el) return;

    let cancelled = false;
    let instance: Hls | null = null;

    async function attach() {
      if (!el) return;
      if (!hlsUrl) {
        el.src = mp4Url;
        return;
      }

      const { default: HlsCtor } = await import("hls.js");
      if (cancelled) return;

      if (!HlsCtor.isSupported()) {
        // Safari and iOS: hand it the playlist and let the platform adapt.
        el.src = el.canPlayType("application/vnd.apple.mpegurl") ? hlsUrl : mp4Url;
        return;
      }

      instance = new HlsCtor({ enableWorker: true });
      hlsRef.current = instance;
      instance.loadSource(hlsUrl);
      instance.attachMedia(el);

      instance.on(HlsCtor.Events.MANIFEST_PARSED, () => {
        if (cancelled || !instance) return;
        setLevels(
          instance.levels.map((l, index) => ({
            index,
            height: l.height,
            label: `${l.height}p`,
          }))
        );
      });

      instance.on(HlsCtor.Events.LEVEL_SWITCHED, (_e, data) => {
        if (cancelled || !instance) return;
        setActiveHeight(instance.levels[data.level]?.height ?? null);
      });

      // A ladder that 404s or a segment that will not parse should not leave a
      // black player: drop to the mp4, which is always present.
      instance.on(HlsCtor.Events.ERROR, (_e, data) => {
        if (!data.fatal || cancelled || !el) return;
        instance?.destroy();
        hlsRef.current = null;
        setLevels([]);
        el.src = mp4Url;
      });
    }

    void attach();

    return () => {
      cancelled = true;
      instance?.destroy();
      hlsRef.current = null;
    };
  }, [hlsUrl, mp4Url]);

  const setLevel = React.useCallback((index: number) => {
    setSelected(index);
    const hls = hlsRef.current;
    if (!hls) return;
    hls.nextLevel = index;
    if (index !== AUTO_LEVEL) setActiveHeight(hls.levels[index]?.height ?? null);
  }, []);

  return { videoRef, levels, activeHeight, selected, setLevel };
}
