import { Worker } from "bullmq";
import { rmSync } from "fs";
import os from "os";
import path from "path";
import { getArtifactStore } from "../artifacts";
import config from "../config";
import { beginProcessing, markFailed, pool, setTranscodeOutputs } from "../db";
import { connection, transcodeQueue, type TranscodeJob } from "../queues";
import {
  hlsKeyFor,
  hlsPrefixFor,
  posterFrame,
  posterSeekS,
  probeDuration,
  toHls,
  toMp4,
} from "./transcode";

// Its own queue, not a diarize stage: an encode is CPU-bound minutes and would
// park every later meeting's transcript behind it.

export function mp4KeyFor(meetingId: string): string {
  return `${meetingId}.mp4`;
}
export function posterKeyFor(meetingId: string): string {
  return `${meetingId}.poster.jpg`;
}
const worker = new Worker<TranscodeJob>(
  "transcode",
  async (job) => {
    const { meetingId, recordingKey, ownerId, title, scheduledStartMs } = job.data;
    const log = (m: string) => console.log(`[transcode] ${meetingId}: ${m}`);
    log(`start (job ${job.id})`);

    await beginProcessing(meetingId, "transcoding", {
      ownerId,
      title,
      recordingKey,
      scheduledStartMs,
    });

    const store = getArtifactStore();
    const mp4Path = path.join(os.tmpdir(), `${meetingId}.mp4`);
    const jpgPath = path.join(os.tmpdir(), `${meetingId}.poster.jpg`);
    const hlsDir = path.join(os.tmpdir(), `${meetingId}-hls`);
    let src: Awaited<ReturnType<typeof store.resolve>> | null = null;

    try {
      src = await store.resolve(recordingKey);
      let last = -1;
      await toMp4(src.path, mp4Path, (pct) => {
        if (pct >= last + 25) {
          last = pct;
          log(`${pct}%`);
        }
      });

      const duration = await probeDuration(mp4Path);
      if (duration == null) {
        throw new Error("transcoded mp4 has no duration — it would not be seekable");
      }
      await posterFrame(mp4Path, jpgPath, posterSeekS(duration));

      const mp4Key = mp4KeyFor(meetingId);
      const posterKey = posterKeyFor(meetingId);
      await store.writeFile(mp4Key, mp4Path);
      await store.writeFile(posterKey, jpgPath);
      log(`wrote ${mp4Key} (${duration.toFixed(0)}s) + ${posterKey}`);

      // The ladder is an optimisation on top of a recording that already plays.
      // Failing the job here would strand a good mp4 and re-run the whole encode
      // on retry, so a broken ladder degrades to mp4-only instead.
      let hlsKey: string | null = null;
      try {
        let lastHls = -1;
        await toHls(mp4Path, hlsDir, (pct) => {
          if (pct >= lastHls + 25) {
            lastHls = pct;
            log(`hls ${pct}%`);
          }
        });
        const written = await store.writeDir(hlsPrefixFor(meetingId), hlsDir);
        hlsKey = hlsKeyFor(meetingId);
        log(`wrote ${written.length} hls objects under ${hlsPrefixFor(meetingId)}`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        log(`hls ladder failed, serving mp4 only: ${msg}`);
      }

      const updated = await setTranscodeOutputs(meetingId, mp4Key, posterKey, hlsKey);
      if (!updated) log("meeting row vanished — ingest will re-create it");

      return { meetingId, mp4Key, posterKey, hlsKey, durationS: duration };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      await markFailed(meetingId, `transcode: ${msg}`);
      throw err;
    } finally {
      if (src) await src.cleanup();
      rmSync(mp4Path, { force: true });
      rmSync(jpgPath, { force: true });
      rmSync(hlsDir, { force: true, recursive: true });
    }
  },
  {
    connection,
    concurrency: config.TRANSCODE_WORKER_CONCURRENCY,
    // An encode outlives the default 30s lock, and a lock that expires mid-job
    // gets the work marked stalled and run again.
    lockDuration: config.TRANSCODE_LOCK_MS,
  }
);

worker.on("failed", (job, err) => {
  console.error(`[transcode] job ${job?.id} (${job?.data.meetingId}) failed:`, err.message);
});

console.log(
  `[transcode] worker up, concurrency=${config.TRANSCODE_WORKER_CONCURRENCY}, draining "transcode" queue`
);

let shuttingDown = false;
async function shutdown(signal: string): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`[transcode] received ${signal}, closing worker...`);
  await worker.close();
  await transcodeQueue.close();
  await pool.end();
  console.log("[transcode] worker closed.");
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
