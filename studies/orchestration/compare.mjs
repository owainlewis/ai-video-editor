import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import score from "./score.json" with { type: "json" };

const engines = ["remotion", "hyperframes", "three", "blender"];
const count = score.fps * score.seconds;
for (const engine of engines) {
  for (let i = 0; i < count; i++) {
    const frame = `.cache/${engine}/${String(i).padStart(4, "0")}.png`;
    if (!existsSync(frame)) throw Error("Missing " + frame);
  }
}
// A single decoder prevents dropped frames in one pane from skewing the comparison.
const inputs = engines.flatMap((name) => ["-framerate", String(score.fps), "-i", `.cache/${name}/%04d.png`]);
const file = ".cache/grid.mp4";
execFileSync(
  "ffmpeg",
  [
    "-v",
    "error",
    "-y",
    ...inputs,
    "-filter_complex",
    "xstack=inputs=4:layout=0_0|w0_0|0_h0|w0_h0,format=yuv420p",
    "-frames:v",
    String(count),
    "-c:v",
    "libx264",
    "-preset",
    "fast",
    "-crf",
    "15",
    "-g",
    "15",
    "-bf",
    "0",
    "-movflags",
    "+faststart",
    file,
  ],
  { stdio: "inherit" },
);
const info = JSON.parse(
  execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_streams", "-of", "json", file]),
).streams[0];
if (
  info.width !== 2560 ||
  info.height !== 1440 ||
  Number(info.nb_frames) !== count ||
  Number(info.duration) !== score.seconds
)
  throw Error("Unexpected comparison dimensions or duration");
const html = readFileSync("viewer.html", "utf8").replace("__PREVIEW__", readFileSync(file).toString("base64"));
mkdirSync("preview", { recursive: true });
writeFileSync("preview/index.html", html);
console.log("Open preview/index.html in a browser.");
