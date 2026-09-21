import { rmSync } from "fs";
import os from "os";
import path from "path";
import { getArtifactStore } from "../artifacts";
import { pool, setTranscodeOutputs } from "../db";
import { hlsKeyFor, hlsPrefixFor, toHls } from "../transcode/transcode";

async function main(): Promise<void> {
  const only = process.argv.slice(2).filter((a) => !a.startsWith("-"));
  const { rows } = await pool.query<{ id: string; mp4_key: string; poster_key: string }>(
    `SELECT id, mp4_key, poster_key FROM meetings
      WHERE mp4_key IS NOT NULL AND hls_key IS NULL
      ${only.length ? "AND id = ANY($1)" : ""}
      ORDER BY started_at DESC`,
    only.length ? [only] : []
  );

  if (!rows.length) {
    console.log("nothing to backfill");
    await pool.end();
    return;
  }
  console.log(`${rows.length} meeting(s) to backfill`);

  const store = getArtifactStore();
  let done = 0;
  for (const row of rows) {
    const hlsDir = path.join(os.tmpdir(), `${row.id}-hls-backfill`);
    let src: Awaited<ReturnType<typeof store.resolve>> | null = null;
    try {
      src = await store.resolve(row.mp4_key);
      let last = -1;
      await toHls(src.path, hlsDir, (pct) => {
        if (pct >= last + 25) {
          last = pct;
          process.stdout.write(`  ${row.id} ${pct}%\n`);
        }
      });
      const written = await store.writeDir(hlsPrefixFor(row.id), hlsDir);
      await setTranscodeOutputs(row.id, row.mp4_key, row.poster_key, hlsKeyFor(row.id));
      console.log(`  ${row.id}: ${written.length} objects`);
      done += 1;
    } catch (err) {
      console.error(`  ${row.id} failed:`, err instanceof Error ? err.message : err);
    } finally {
      if (src) await src.cleanup();
      rmSync(hlsDir, { force: true, recursive: true });
    }
  }

  console.log(`backfilled ${done}/${rows.length}`);
  await pool.end();
}

main().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});
