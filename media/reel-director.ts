import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync } from "node:fs";
import { basename, dirname, extname, join, relative } from "node:path";
import { Source } from "../engine/reel-sources.ts";
import { Motif } from "../engine/reel-sequences.ts";
import type { History, Insert } from "../engine/reel-director.ts";
import { ffmpeg, probeDuration, probeSize, readJson } from "./tools.ts";
import { reelAssets, screenSize } from "./reel.ts";

// A bad optional cue never prevents rendering a plain script.
export function readMotifs(root: string) {
  const captures = join(root, "captures");
  const auto = join(captures, "auto");
  const path = join(auto, "cues.json");
  if (![captures, auto].every((p) => lstatSync(p, { throwIfNoEntry: false })?.isDirectory())) return [];
  const file = lstatSync(path, { throwIfNoEntry: false });
  if (!file?.isFile() || file.size > 512_000) return [];
  try {
    const input = readJson<unknown>(path);
    if (!Array.isArray(input)) return [];
    return input.slice(0, 500).flatMap((row, i) => {
      const m = Motif.safeParse(row);
      if (!m.success) console.warn("Skipping invalid visual cue", i + 1);
      return m.success ? [m.data] : [];
    });
  } catch {
    console.warn("Unable to read visual cues");
    return [];
  }
}

// Source files are never eligible for generic filename matching.
export function readSources(root: string): Source[] {
  const captures = join(root, "captures"),
    dir = join(captures, "sources");
  if (![captures, dir].every((d) => lstatSync(d, { throwIfNoEntry: false })?.isDirectory())) return [];
  const files = readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isFile())
    .map((e) => e.name);
  return files
    .filter((f) => f.endsWith(".json") && !f.startsWith("."))
    .slice(0, 1000)
    .flatMap((file) => {
      const path = join(dir, file);
      try {
        if (lstatSync(path).size > 16384) return [];
        const s = Source.safeParse(readJson(path));
        return s.success && file === s.data.file + ".json" && files.includes(s.data.file) ? [s.data] : [];
      } catch {
        return [];
      }
    });
}

// Only opt-in screens are eligible. Unpublished captures remain manual.
export function library(root: string) {
  const evidence: string[] = [],
    footage: string[] = [];
  for (const file of reelAssets(root, true)) {
    const name = relative(root, file);
    if (!name.startsWith("captures/")) footage.push(name);
    else if (name.startsWith("captures/auto/")) evidence.push(name);
  }
  const auto = join(root, "captures", "auto");
  if (
    lstatSync(join(root, "captures"), { throwIfNoEntry: false })?.isDirectory() &&
    lstatSync(auto, { throwIfNoEntry: false })?.isDirectory()
  ) {
    for (const f of readdirSync(auto, { withFileTypes: true })) {
      if (f.isFile() && !f.name.startsWith(".") && /\.(png|jpe?g|webp)$/i.test(f.name))
        evidence.push(relative(root, join(auto, f.name)));
    }
  }
  return { evidence, footage };
}

export function history(dir: string) {
  const root = dirname(dir);
  const entries = readdirSync(root, { withFileTypes: true }).flatMap((d) => {
    if (!d.isDirectory() || d.name === basename(dir) || d.name.startsWith(".")) return [];
    const path = join(root, d.name, "reel.json");
    const time = lstatSync(path, { throwIfNoEntry: false });
    return time?.isFile() ? [{ path, at: time.mtimeMs }] : [];
  });
  const recent: History[] = [];
  for (const { path } of entries.sort((a, b) => b.at - a.at).slice(0, 24)) {
    try {
      const h = readJson<{ edit?: History }>(path).edit;
      if (h && typeof h.opening === "string" && Array.isArray(h.assets)) recent.push(h);
      if (recent.length === 5) break;
    } catch {
      /* Other workers can be writing their drafts. */
    }
  }
  return recent;
}

// A recording reuses the project copy, even if the library has since changed.
export function prepareInsert(
  dir: string,
  media: string,
  root: string,
  pick: Insert,
  index: number,
  length: number,
  camera: boolean,
  reuse: boolean,
  previous?: number,
  backdrop = false,
) {
  const proof = pick.kind === "proof";
  const ext = extname(pick.asset).toLowerCase();
  const still = /\.(png|jpe?g|webp)$/.test(ext);
  const original = join(dir, "workspace", "insert-" + index + ext);
  if (reuse && !existsSync(original)) throw new Error("Missing archived insert for shot " + (index + 1));
  if (!reuse) {
    const files = library(root);
    const registered =
      proof &&
      pick.asset.startsWith("captures/sources/") &&
      readSources(root).some((s) => "captures/sources/" + s.file === pick.asset);
    if (!registered && !(proof ? files.evidence : files.footage).includes(pick.asset))
      throw new Error("Missing insert");
    const source = join(root, pick.asset);
    if (proof) {
      const [w, h] = screenSize(source);
      // A wide technical figure may be legible at its source resolution
      // even though its fitted height is smaller than a standard panel.
      const wide = registered && still && w >= 1000 && h >= 300 && probeSize(source)[1] >= 540;
      if (w < 900 || (h < 540 && !wide)) throw new Error("Capture too small for automatic use");
    } else if (Math.min(...probeSize(source)) < 1080) throw new Error("Footage too small");
    mkdirSync(dirname(original), { recursive: true });
    copyFileSync(source, original);
  }
  const full = !camera || pick.kind === "cutaway";
  const h = full ? 1920 : 1032;
  const size = proof ? screenSize(original) : [1080, h];
  const file = "insert" + index + (still ? ".png" : ".mp4");
  // Keep real pixels for the in-frame camera move. Logical dimensions
  // still describe the fitted stage, including on subsequent takes.
  const native = proof && pick.asset.startsWith("captures/sources/");
  const fit = native
    ? "scale='min(1920,iw)':-2:flags=lanczos"
    : proof
      ? "scale=" + size.join(":") + ":flags=lanczos"
      : "scale=1080:" + h + ":force_original_aspect_ratio=increase:flags=lanczos,crop=1080:" + h;
  if (still) {
    ffmpeg(["-i", original, "-frames:v", "1", "-vf", fit, join(media, file)]);
    return { ...pick, size, file };
  }
  const duration = probeDuration(original);
  if (!(duration > 0)) throw new Error("Empty clip");
  const visible = Math.min(duration, previous ?? (proof ? length * 1.7 : length));
  const ratio = Math.min(1.5, length / visible);
  ffmpeg([
    "-i",
    original,
    "-an",
    "-t",
    String(length + 0.18),
    "-vf",
    "trim=duration=" +
      visible +
      ",setpts=(PTS-STARTPTS)*" +
      ratio +
      ",fps=30," +
      fit +
      (backdrop ? ",gblur=sigma=6" : "") +
      ",setsar=1,tpad=stop_mode=clone:stop_duration=" +
      (length + 0.2),
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "15",
    "-pix_fmt",
    "yuv420p",
    join(media, file),
  ]);
  return { ...pick, size, file, visible };
}
