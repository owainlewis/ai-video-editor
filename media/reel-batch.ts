// Each batch has one detached process. Individual workers keep their own logs and status.
import { spawnSync } from "node:child_process";
import { openSync, closeSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { setStatus, liveStatus } from "./ingest.ts";
for (const dir of process.argv.slice(2)) {
  try {
    const log = openSync(join(dir, "job.log"), "a");
    try {
      const job = spawnSync(
        process.execPath,
        ["--import", "tsx", "media/reel-worker.ts", dir, "v1-" + randomUUID().slice(0, 8)],
        { stdio: ["ignore", log, log] },
      );
      if (job.error) throw job.error;
      if (job.status !== 0 && !liveStatus(dir)?.error) throw new Error("The reel worker stopped. Check job.log.");
    } finally {
      closeSync(log);
    }
  } catch (error) {
    setStatus(dir, "Failed", { done: true, error: (error as Error).message });
  }
}
