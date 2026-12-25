import { execFileSync } from "node:child_process";
import { audit, inspectFrames, fps, width, height, type Shot } from "../engine/reel-qa.ts";
import { run } from "./tools.ts";

export function inspectReel(path: string, duration: number, shots: Shot[]) {
  const probe = JSON.parse(
    run("ffprobe", [
      "-v",
      "error",
      "-show_entries",
      "stream=codec_type,width,height,duration,avg_frame_rate",
      "-of",
      "json",
      path,
    ]).stdout,
  );
  for (const type of ["video", "audio"]) {
    const s = probe.streams.find((x: { codec_type: string }) => x.codec_type === type);
    if (!s || !(Math.abs(Number(s.duration) - duration) < 0.12))
      throw new Error("Missing or mistimed " + type + " track.");
    if (type === "video" && (s.width !== 1080 || s.height !== 1920 || s.avg_frame_rate !== "30/1"))
      throw new Error("Expected 1080 × 1920 at 30 fps.");
  }
  const raw = execFileSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-xerror",
      "-i",
      path,
      "-an",
      "-vf",
      "fps=" + fps + ",scale=" + width + ":" + height + ",format=gray",
      "-f",
      "rawvideo",
      "pipe:1",
    ],
    { maxBuffer: 128 * 1024 * 1024 },
  );
  const frames = inspectFrames(raw, duration, shots[0]?.support === "canvas" && !shots[0].clip);
  const report = run("ffmpeg", [
    "-hide_banner",
    "-nostats",
    "-xerror",
    "-i",
    path,
    "-vn",
    "-af",
    "ebur128=peak=true",
    "-f",
    "null",
    "-",
  ])
    .stderr.split("Summary:")
    .at(-1)!;
  return audit(
    shots,
    frames,
    Number(/I:\s+(-?[\d.]+) LUFS/.exec(report)?.[1]),
    Number(/Peak:\s+(-?[\d.]+) dBFS/.exec(report)?.[1]),
  );
}
