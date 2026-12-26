import { execFileSync, spawnSync } from "node:child_process";
import { closeSync, mkdirSync, openSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import assert from "node:assert/strict";
import { cpus, totalmem } from "node:os";

const commands = {
  fframes: "target/release/parallel render --renderer gpu -o out/fframes.mp4",
  remotion:
    "../../node_modules/.bin/remotion render Reel.jsx Parallel out/remotion.mp4 --public-dir=media --codec=h264 --crf=18 --x264-preset=veryfast --color-space=bt709 --pixel-format=yuv420p --muted --is-production=false --overwrite",
};
const order = ["fframes", "remotion", "remotion", "fframes", "fframes", "remotion"];
const runs = [];
const meta = { machine: cpus()[0].model, cores: cpus().length, ramGiB: totalmem() / 2 ** 30, commands, runs };
mkdirSync("out", { recursive: true });
mkdirSync(".cache", { recursive: true });

function trial(engine, tag) {
  const log = ".cache/" + tag + "-" + engine + ".log";
  const file = "out/" + engine + ".mp4";
  const fd = openSync(log, "w");
  const [bin, ...args] = commands[engine].split(" ");
  console.log("Starting", tag, engine);
  const start = performance.now();
  const result = spawnSync(bin, args, { stdio: ["ignore", fd, fd] });
  const seconds = (performance.now() - start) / 1000;
  closeSync(fd);
  if (result.status !== 0) throw result.error ?? new Error(readFileSync(log, "utf8").slice(-1200));
  const info = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-show_streams", "-of", "json", file]));
  assert.equal(info.streams.length, 1);
  const stream = info.streams[0];
  const expected = {
    width: 1080,
    height: 1920,
    nb_frames: "450",
    codec_name: "h264",
    pix_fmt: "yuv420p",
    avg_frame_rate: "30/1",
    color_space: "bt709",
  };
  for (const [k, v] of Object.entries(expected)) assert.equal(stream[k], v, k + " in " + file);
  assert.equal(Number(stream.duration), 15);
  const row = { engine, seconds: +seconds.toFixed(3), bytes: statSync(file).size };
  console.log(row);
  return row;
}

if (!process.argv.includes("--warm")) {
  for (const engine of Object.keys(commands)) trial(engine, "warmup");
}
for (const engine of order) {
  runs.push(trial(engine, runs.length + 1));
  writeFileSync("out/timings.json", JSON.stringify(meta, null, 2) + "\n");
}
function median(name) {
  return runs
    .filter((r) => r.engine === name)
    .map((r) => r.seconds)
    .sort((a, b) => a - b)[1];
}
console.log("Remotion time / Fframes time", median("remotion") / median("fframes"));
