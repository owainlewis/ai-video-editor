// The version of a reel without its call to action (engine/cta.ts), made from the finished export
// so its picture is exactly the approved one: the picture up to the pause before the call to action,
// its last frame held for CTA_TAIL while the music fades, and its own mix, where the voice stops
// there and the music bed fades out at the new end. Writes renders/final-no-cta.mp4.
import { existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { CTA_TAIL, noCtaLength } from "../engine/cta.ts";
import type { Resolved } from "../engine/schema.ts";
import { verifyReel } from "./render.ts";
import { ffmpeg, type Log, readJson, run, tempSibling, writeJson } from "./tools.ts";

// High-quality Rec.709 H.264 delivery settings for Instagram Reels and Shorts.
// Encoded once from the ProRes HQ master: High Profile, CRF 14, slow preset, strict bt709 tags.
export const REEL_H264_FLAGS = (is4k = false): string[] => [
  "-c:v", "libx264",
  "-profile:v", "high",
  "-level:v", is4k ? "5.1" : "4.2",
  "-crf", "14",
  "-preset", "slow",
  "-pix_fmt", "yuv420p",
  "-colorspace", "bt709",
  "-color_primaries", "bt709",
  "-color_trc", "bt709",
  "-color_range", "tv",
  "-x264-params",
  `colorprim=bt709:transfer=bt709:colormatrix=bt709:vbv-maxrate=${is4k ? 45000 : 20000}:vbv-bufsize=${is4k ? 90000 : 40000}`,
];

// Hold a video's last frame `seconds` longer: how every reel ends (END_HOLD). `mix`: the reel's mix,
// which runs through the hold, so the music fades out over it and a last sound rings out; without
// it the hold is silent (until 2026-12-04 it always was, and the music faded under the last words).
export function holdEnd(from: string, out: string, length: number, seconds: number, log?: Log, is4k = false, mix?: string) {
  mkdirSync(dirname(out), { recursive: true });
  const tmp = tempSibling(out);
  try {
    ffmpeg([
      "-i", from, ...(mix ? ["-i", mix] : []), "-filter_complex", `[0:v]tpad=stop_mode=clone:stop_duration=${seconds}[v];[${mix ? 1 : 0}:a]apad[a]`,
      "-map", "[v]", "-map", "[a]", ...REEL_H264_FLAGS(is4k),
      "-c:a", "aac", "-b:a", "320k", "-t", (length + seconds).toFixed(4), "-movflags", "+faststart", tmp,
    ], log);
    renameSync(tmp, out);
  } catch (e) {
    rmSync(tmp, { force: true });
    throw e;
  }
}

export const NO_CTA = "renders/final-no-cta.mp4";

type AudioConfig = { duration: number; sfx: { t: number; kind?: string }[]; voiceEnd?: number };

// What the version without the call to action keeps of the full reel's sounds and picture. A sound
// from the pause on belongs to the call to action's graphics, and so does the whoosh or riser that
// leads into its shot from just before the pause. The picture stops a frame before that shot when
// the pause is too short to hold the cut (words back to back), so the held frame is never its card.
export const noCtaCut = (end: number, shots: { start: number }[], fps: number, sfx: AudioConfig["sfx"]) => {
  const next = shots.find((s) => s.start > 0 && s.start >= end - 0.15);
  const leads = (s: AudioConfig["sfx"][number]) => !!next && ((s.kind === "whoosh" && s.t >= next.start - 0.25) || (s.kind === "riser" && s.t >= next.start - 1.05));
  return { picture: next ? Math.min(end, next.start - 1 / fps) : end, sfx: sfx.filter((s) => s.t < end && !leads(s)) };
};

// `config`: the audio settings the full export was mixed with (build/audio.json, or
// build/audio.export.json for a cut).
export function renderNoCta(dir: string, r: Resolved, final: string, config: string, size: [number, number], log?: Log) {
  const out = join(dir, NO_CTA);
  if (!r.cta) {
    rmSync(out, { force: true });
    return undefined;
  }
  const end = r.cta.end;
  const length = noCtaLength(r.cta);
  const cfg = readJson<AudioConfig>(join(dir, config));
  const kept = noCtaCut(end, r.shots ?? [], r.fps ?? 30, cfg.sfx);
  writeJson(join(dir, "build/audio.nocta.json"), { ...cfg, duration: length, voiceEnd: end, sfx: kept.sfx });
  run("uv", ["run", "--quiet", "--with", "numpy", "--with", "scipy", "--with", "soundfile", "python", "-m", "audio.mix", dir, "build/audio.nocta.json", "build/mix-nocta.wav"], { log });
  mkdirSync(join(dir, "renders"), { recursive: true });
  const tmp = tempSibling(out);
  try {
    const is4k = size[0] * size[1] > 1920 * 1080;
    ffmpeg([
      // Cut on the input, not with trim: tpad after trim never sees the end, so no frame was held.
      "-t", kept.picture.toFixed(4), "-i", final, "-i", join(dir, "build/mix-nocta.wav"),
      "-filter_complex", `[0:v]tpad=stop_mode=clone:stop_duration=${(length - kept.picture).toFixed(4)}[v]`,
      "-map", "[v]", "-map", "1:a", ...REEL_H264_FLAGS(is4k),
      "-c:a", "aac", "-b:a", "320k", "-t", length.toFixed(4), "-movflags", "+faststart", tmp,
    ], log);
    if (!existsSync(tmp)) throw new Error("the version without the call to action was not written");
    renameSync(tmp, out);
  } catch (e) {
    rmSync(tmp, { force: true });
    throw e;
  }
  return { file: out, check: verifyReel(out, length, size) };
}
