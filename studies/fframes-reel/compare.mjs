import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import assert from "node:assert/strict";

const results = JSON.parse(readFileSync("out/timings.json", "utf8"));
for (const engine of ["fframes", "remotion"])
  assert.equal(results.runs.filter((r) => r.engine === engine).length, 3);
const inputs = ["-i", "out/fframes.mp4", "-i", "out/remotion.mp4"];
// One stream gives both panels the same presentation timestamp even while seeking.
// The separate MP4s remain the original exports and are the files to inspect at 100%.
execFileSync(
  "ffmpeg",
  [
    "-y",
    "-v",
    "error",
    ...inputs,
    "-filter_complex",
    "[0:v][1:v]hstack=inputs=2[v]",
    "-map",
    "[v]",
    "-an",
    "-c:v",
    "libx264",
    "-crf",
    "14",
    "-preset",
    "veryfast",
    "-g",
    "30",
    "-pix_fmt",
    "yuv420p",
    "-colorspace",
    "bt709",
    "-movflags",
    "+faststart",
    "out/comparison.mp4",
  ],
  { stdio: "inherit" },
);
const [video] = JSON.parse(
  execFileSync("ffprobe", ["-v", "error", "-show_streams", "-of", "json", "out/comparison.mp4"]),
).streams;
assert.deepEqual(
  [video.width, video.height, video.nb_frames, video.avg_frame_rate, Number(video.duration)],
  [2160, 1920, "450", "30/1", 15],
);
writeFileSync(
  "out/index.html",
  readFileSync("viewer.html", "utf8").replace('"__STUDY_TIMINGS__"', () =>
    JSON.stringify(results).replaceAll("<", "\\u003c"),
  ),
);
execFileSync(
  "ffmpeg",
  [
    "-y",
    "-v",
    "error",
    ...inputs,
    "-filter_complex",
    "[0:v][1:v]ssim=stats_file=.cache/similarity.log",
    "-f",
    "null",
    "-",
  ],
  { stdio: "inherit" },
);
const data = readFileSync(".cache/similarity.log", "utf8")
  .trim()
  .split("\n")
  .map((line) => Number(line.match(/All:([0-9.]+)/)[1]));
assert.equal(data.length, 450);
const sections = [0, 30, 72, 168, 270, 372, 450];
for (let i = 0; i < sections.length - 1; i++) {
  const values = data.slice(sections[i], sections[i + 1]);
  console.log(
    "Frames",
    sections[i],
    "-",
    sections[i + 1] - 1,
    "mean SSIM",
    values.reduce((a, b) => a + b, 0) / values.length,
    "min",
    Math.min(...values),
  );
}
