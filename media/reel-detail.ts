import { join } from "node:path";
import type { Cue } from "../engine/reel-art.ts";
import { details } from "../engine/reel-detail.ts";
import { ffmpeg, probeSize } from "./tools.ts";
import { spawnSync } from "node:child_process";
import type { WordBox } from "../engine/reel-detail.ts";

// Only read local, already selected stills. A missing English model or binary
// should produce the ordinary wide view without affecting speech or timing.
export function readWords(file: string): WordBox[] {
  const result = spawnSync("tesseract", [file, "stdout", "--psm", "11", "tsv"], {
    timeout: 4000,
    maxBuffer: 1024 * 1024,
    encoding: "utf8",
  });
  if (result.status !== 0 || !result.stdout) return [];
  return result.stdout.split("\n").flatMap((row) => {
    const v = row.split("\t");
    if (v[0] !== "5" || v.length !== 12) return [];
    const [x, y, w, h, confidence] = v.slice(6, 11).map(Number);
    if (![x, y, w, h, confidence].every(Number.isFinite) || x < 0 || y < 0 || w < 1 || h < 1) return [];
    return [{ text: v[11], line: v.slice(1, 5).join("."), confidence, x, y, w, h }];
  });
}

// Keep a separate high resolution plate. The master and ordinary screen remain
// available for old renderers and for a future take with different timings.
export function scanScreen(original: string, media: string, index: number, captions: Cue[], length: number) {
  const file = "detail" + index + ".png";
  const path = join(media, file);
  try {
    ffmpeg([
      "-i",
      original,
      "-frames:v",
      "1",
      "-vf",
      "scale='min(2560,iw)':'min(1800,ih)':force_original_aspect_ratio=decrease:flags=lanczos,setsar=1",
      path,
    ]);
    const marks = details(readWords(path), captions, length);
    if (marks.length) return { file, size: probeSize(path), details: marks };
  } catch {
    console.warn("Unable to inspect screenshot for shot", index + 1);
  }
}
