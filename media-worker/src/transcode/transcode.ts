import ffmpeg from "fluent-ffmpeg";
import { mkdir } from "fs/promises";

// MediaRecorder writes a live WebM with no duration and no cues, so the raw
// capture probes as duration=N/A and a browser cannot seek it. Every citation
// is a #t= link, so the recording has to be remuxed before it is playable.

export function toMp4(
  webmPath: string,
  outMp4Path: string,
  onProgress?: (percent: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    ffmpeg(webmPath)
      .videoCodec("libx264")
      .audioCodec("aac")
      .audioBitrate("128k")
      .audioChannels(1)
      .outputOptions([
        "-preset veryfast",
        "-crf 26",
        "-pix_fmt yuv420p", // Safari refuses anything else
        "-movflags +faststart", // moov to the front, else unseekable until fully buffered
      ])
      .on("progress", (p) => onProgress?.(Math.round(p.percent ?? 0)))
      .on("error", reject)
      .on("end", () => resolve())
      .save(outMp4Path);
  });
}

// The first seconds of every recording are the Meet lobby ("waiting until a
// host brings you into the call"), so a frame from there is the same useless
// picture for every meeting. Land a fifth of the way in, past the join.
export function posterSeekS(durationS: number): number {
  const target = Math.min(Math.max(durationS * 0.2, 10), 180);
  return Math.min(target, durationS * 0.9);
}

export function posterFrame(
  mp4Path: string,
  outJpgPath: string,
  atS: number
): Promise<void> {
  return new Promise((resolve, reject) => {
    ffmpeg(mp4Path)
      .seekInput(atS)
      // thumbnail= scores a window of frames and keeps the most representative,
      // which skips the blank and mid-transition frames a fixed seek lands on.
      .outputOptions(["-vf", "thumbnail=100,scale=640:-2", "-frames:v 1", "-q:v 4"])
      .on("error", reject)
      .on("end", () => resolve())
      .save(outJpgPath);
  });
}

export interface HlsRendition {
  name: string;
  height: number;
  crf: number;
  maxrateK: number;
}

// Ordered worst-first so the player opens on the cheap rendition and climbs,
// rather than stalling a slow connection on 720p before it can measure it.
//
// CRF with a maxrate ceiling, not a target bitrate: a call is mostly static
// faces and shared slides, so a fixed ladder spends 8x the source size
// re-encoding compression artifacts. Quality-targeted, the same ladder is 2.3x.
export const HLS_LADDER: HlsRendition[] = [
  { name: "360p", height: 360, crf: 30, maxrateK: 500 },
  { name: "480p", height: 480, crf: 28, maxrateK: 900 },
  { name: "720p", height: 720, crf: 26, maxrateK: 1800 },
];

export const HLS_MASTER = "master.m3u8";

export function hlsPrefixFor(meetingId: string): string {
  return `${meetingId}/hls`;
}

export function hlsKeyFor(meetingId: string): string {
  return `${hlsPrefixFor(meetingId)}/${HLS_MASTER}`;
}

// One pass, three outputs: split decodes the source once and feeds all three
// scalers. Running ffmpeg three times would decode it three times.
export async function toHls(
  mp4Path: string,
  outDir: string,
  onProgress?: (percent: number) => void
): Promise<void> {
  await mkdir(outDir, { recursive: true });
  const split = `[0:v]split=${HLS_LADDER.length}${HLS_LADDER.map((_, i) => `[s${i}]`).join("")}`;
  // min(h,ih) so a source smaller than the rung is never upscaled into a
  // bigger file than the original.
  const scales = HLS_LADDER.map(
    (r, i) => `[s${i}]scale=-2:'min(${r.height},ih)'[v${i}]`
  );
  const videoMaps = HLS_LADDER.flatMap((r, i) => [
    "-map",
    `[v${i}]`,
    `-c:v:${i}`,
    "libx264",
    `-crf:v:${i}`,
    String(r.crf),
    `-maxrate:v:${i}`,
    `${r.maxrateK}k`,
    `-bufsize:v:${i}`,
    `${r.maxrateK * 2}k`,
  ]);
  const audioMaps = HLS_LADDER.flatMap(() => ["-map", "a:0"]);
  const varStreamMap = HLS_LADDER.map((r, i) => `v:${i},a:${i},name:${r.name}`).join(" ");

  return new Promise((resolve, reject) => {
    ffmpeg(mp4Path)
      .outputOptions([
        "-filter_complex",
        [split, ...scales].join(";"),
        ...videoMaps,
        ...audioMaps,
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        "-ac",
        "1",
        "-preset",
        "veryfast",
        "-pix_fmt",
        "yuv420p",
        "-g",
        "48",
        "-keyint_min",
        "48",
        "-sc_threshold",
        "0",
        "-f",
        "hls",
        "-hls_time",
        "6",
        "-hls_playlist_type",
        "vod",
        // Without this a player cannot start on any segment but the first,
        // which breaks seeking straight into the middle of a meeting.
        "-hls_flags",
        "independent_segments",
        "-hls_segment_filename",
        `${outDir}/%v/seg%04d.ts`,
        "-master_pl_name",
        HLS_MASTER,
        "-var_stream_map",
        varStreamMap,
      ])
      .on("progress", (p) => onProgress?.(Math.round(p.percent ?? 0)))
      .on("error", reject)
      .on("end", () => resolve())
      .save(`${outDir}/%v/playlist.m3u8`);
  });
}

export function probeDuration(path: string): Promise<number | null> {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(path, (err, data) => {
      if (err) return reject(err);
      const n = Number(data.format?.duration);
      resolve(Number.isFinite(n) && n > 0 ? n : null);
    });
  });
}
