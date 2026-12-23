import { Worker } from "bullmq";
import systemConfig from "../platform/config/index";
import { IN_CALL_QUEUE, type InCallRequest } from "../platform/queues";
import { handleInCall } from "../domain/agent/inCall";

const MAX_WAIT_MS = 45_000;

export function startInCallWorker(): Worker<InCallRequest, string> {
  const worker = new Worker<InCallRequest, string>(
    IN_CALL_QUEUE,
    async (job) => {
      if (Date.now() - job.timestamp > MAX_WAIT_MS) throw new Error("request is too old to answer");
      const startedAt = Date.now();
      const reply = await handleInCall(job.data);
      console.log(`[in-call] ${job.data.kind} job ${job.id} done in ${Date.now() - startedAt} ms`);
      return reply;
    },
    { connection: { url: systemConfig.REDIS_URL }, concurrency: 4 }
  );
  worker.on("failed", (job, err) => {
    console.error(`[in-call] job ${job?.id} failed:`, err.message);
  });
  return worker;
}
