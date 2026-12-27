import { existsSync, lstatSync, mkdirSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fitCapture } from "../engine/reel-art.ts";
import { run, ROOT, envValue, expandHome } from "./tools.ts";

export const reelRuntime = join(ROOT, ".cache/reel");
export function reelFolders() {
  const root = expandHome(envValue("STUDIO_REEL_LIBRARY") || "~/YouTube/Studio");
  const dirs = { sfx: join(root, "sfx"), broll: join(root, "b-roll"), music: join(root, "music") };
  for (const folder of Object.values(dirs)) mkdirSync(folder, { recursive: true });
  mkdirSync(join(dirs.broll, "captures"), { recursive: true });
  const captures = join(dirs.broll, "captures");
  if (lstatSync(captures).isDirectory()) mkdirSync(join(captures, "auto"), { recursive: true });
  return dirs;
}

// Files dropped directly in a folder take priority over collections in subfolders.
export function reelAssets(dir: string, video = false, depth = 0): string[] {
  if (!existsSync(dir)) return [];
  const files = readdirSync(dir, { withFileTypes: true })
    .filter((f) => !f.name.startsWith("."))
    .sort((a, b) => a.name.localeCompare(b.name));
  const pattern = video ? /\.(mp4|mov|m4v|webm)$/i : /\.(wav|mp3|m4a|flac|aiff?)$/i;
  const top = files.filter((f) => f.isFile() && pattern.test(f.name)).map((f) => join(dir, f.name));
  if (depth < 3)
    for (const f of files) if (f.isDirectory()) top.push(...reelAssets(join(dir, f.name), video, depth + 1));
  return top;
}

export function reelMusic(dir: string, choice?: string) {
  const tracks = reelAssets(dir);
  if (!choice) return tracks.find((file) => /Salt Lamp - Jobii/i.test(file)) ??
    tracks.find((file) => /You Took My Breath Away - Magnus Ludvigsson/i.test(file)) ?? tracks[0];
  const track = tracks.find((file) => relative(dir, file) === choice);
  if (!track) throw new Error("Choose an existing file from the reel music folder.");
  return track;
}
export function capturePath(root: string, name: string) {
  // Walk only entries in the selected library. Never follow a symlink or accept an arbitrary path.
  const parts = name.split("/");
  if (parts[0] !== "captures") parts.unshift("captures");
  let dir = root;
  for (const [i, part] of parts.entries()) {
    const entry = readdirSync(dir, { withFileTypes: true }).find((e) => e.name === part && !e.name.startsWith("."));
    if (!entry || !(i === parts.length - 1 ? entry.isFile() : entry.isDirectory()))
      throw new Error("Capture missing from B-roll: " + name);
    dir = join(dir, part);
  }
  return dir;
}
export function screenSize(path: string, allowPortrait = false) {
  const result = run("ffprobe", [
    "-v",
    "error",
    "-select_streams",
    "v:0",
    "-show_entries",
    "stream=width,height:stream_side_data=rotation",
    "-of",
    "json",
    path,
  ]);
  const video = JSON.parse(result.stdout).streams[0];
  if (!video) throw new Error("Choose a screenshot or screen recording.");
  const portrait =
    Math.abs(video.side_data_list?.find((v: { rotation?: number }) => v.rotation)?.rotation ?? 0) % 180 === 90;
  const size = portrait
    ? fitCapture(video.height, video.width, allowPortrait)
    : fitCapture(video.width, video.height, allowPortrait);
  if (size[0] < 480 || size[1] < 144)
    throw new Error(
      "Capture is too small to read. Record the detail at a larger browser zoom or use a bigger source (ideally 1080 × 864 or larger).",
    );
  return size;
}
