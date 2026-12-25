import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { ROOT, envValue, expandHome } from "./tools.ts";

export const reelRuntime = join(ROOT, ".cache/reel");
export function reelFolders() {
  const root = expandHome(envValue("STUDIO_REEL_LIBRARY") || "~/YouTube/Studio");
  const dirs = { sfx: join(root, "sfx"), broll: join(root, "b-roll"), music: join(root, "music") };
  for (const folder of Object.values(dirs)) mkdirSync(folder, { recursive: true });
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
  if (depth < 3) for (const f of files) if (f.isDirectory()) top.push(...reelAssets(join(dir, f.name), video, depth + 1));
  return top;
}

export function reelMusic(dir: string, choice?: string) {
  const tracks = reelAssets(dir);
  if (!choice) return tracks[0];
  const track = tracks.find((file) => relative(dir, file) === choice);
  if (!track) throw new Error("Choose an existing file from the reel music folder.");
  return track;
}
