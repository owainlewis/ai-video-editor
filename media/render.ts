// Audio mix, stills and the final render. Rendering happens once, at the end: while editing, the
// player draws the plan live from the preview copy, so nothing here runs on each change.
import { spawn } from "node:child_process";
import { mkdirSync, readdirSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { compositionFor } from "../effects/canvas.ts";
import { frameWindow, type Preview, type Range } from "../engine/parts.ts";
import { resolveProject } from "./project.ts";
import { type FlatCut, hasCut, renderCut } from "./cutrender.ts";
import { holdEnd, renderNoCta } from "./nocta.ts";
import { END_HOLD } from "../engine/cta.ts";
import type { Issue } from "../engine/resolve.ts";
import { reelExportScale } from "./config.ts";
import { packFingerprint } from "./packs.ts";
import { FPS, type Log, loudness, probeAudioDuration, probeDuration, probeSize, probeVideoDuration, ROOT, run, tempSibling, writeJson } from "./tools.ts";

// `flat`: mix the flattened cut's voice, with the settings its export wrote.
export function mixAudio(projects: string, slug: string, log?: Log, flat?: FlatCut) {
  run("uv", ["run", "--quiet", "--with", "numpy", "--with", "scipy", "--with", "soundfile", "python", "-m", "audio.mix", join(projects, slug), ...(flat ? ["build/audio.export.json"] : [])], { log });
}

const ensureResolved = (projects: string, slug: string, flat?: FlatCut) => {
  const { resolved, issues } = resolveProject(projects, slug, flat);
  const errors = issues.filter((i) => i.level === "error");
  if (!resolved || errors.length) throw new Error(errors.map((i) => i.message).join("\n") || "the plan does not resolve");
  return resolved;
};

// One still per moment, for checking a change without a render. Writes checks/stills/<t>.jpg.
// `feed` draws a reel in its 4:5 feed version (the "Feed" composition) to checks/stills-feed/ instead.
export function stills(projects: string, slug: string, times: number[], log?: Log, opts: { feed?: boolean } = {}): string[] {
  const resolved = ensureResolved(projects, slug);
  const feed = !!opts.feed && resolved.canvas !== "youtube";
  const out = join(projects, slug, feed ? "checks/stills-feed" : "checks/stills");
  mkdirSync(out, { recursive: true });
  for (const f of readdirSync(out)) rmSync(join(out, f));
  const comp = feed ? "Feed" : compositionFor(resolved.canvas).id;
  return times.map((t) => {
    const file = join(out, `${t.toFixed(2)}.jpg`);
    run("npx", ["remotion", "still", "effects/index.ts", comp, file, `--props=${join(projects, slug, "build/edit.resolved.json")}`,
      `--frame=${Math.min(Math.round(resolved.duration * FPS) - 1, Math.round(t * FPS))}`, "--scale=0.5", "--log=error"], { log });
    return file;
  });
}

// The frame a note was written on, with Owain's marks over it (server/review.ts): a still of the
// plan at `t`, the marks scaled onto it, written as `out` (a .jpg). Async, so the server stays
// responsive while Remotion bundles and draws it.
export async function noteFrame(projects: string, slug: string, t: number, marks: string, out: string, log?: Log): Promise<void> {
  const resolved = ensureResolved(projects, slug);
  const still = tempSibling(out.replace(/\.jpg$/, ".still.jpg"));
  // The plan as it is now, in a file of its own: an edit while this renders rewrites the shared one.
  const props = tempSibling(out.replace(/\.jpg$/, ".props.json"));
  writeJson(props, resolved);
  const frame = Math.max(0, Math.min(Math.round(resolved.duration * FPS) - 1, Math.round(t * FPS)));
  const argv = ["remotion", "still", "effects/index.ts", compositionFor(resolved.canvas).id, still, `--props=${props}`, `--frame=${frame}`, "--scale=0.5", "--image-format=jpeg", "--log=error"];
  log?.(`$ npx ${argv.join(" ")}`.slice(0, 200));
  try {
    await new Promise<void>((ok, fail) => {
      const p = spawn("npx", argv, { cwd: ROOT });
      let tail = "";
      const read = (c: Buffer) => (tail = (tail + c.toString()).slice(-2000));
      p.stdout.on("data", read);
      p.stderr.on("data", read);
      p.on("error", fail);
      p.on("close", (code) => (code === 0 ? ok() : fail(new Error(`the note's still failed:\n${tail}`))));
    });
    run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", still, "-i", marks, "-filter_complex", "[1:v][0:v]scale2ref[m][f];[f][m]overlay", "-q:v", "2", out], { log });
  } finally {
    rmSync(still, { force: true });
    rmSync(props, { force: true });
  }
}

// The plain cover card as an image (a .jpg), drawn from the plan's `cover`: the stand-in when a reel
// has no cover.png from Higgsfield. It is not part of the reel. Async, so the server stays
// responsive while Remotion bundles and draws it.
// `layout` draws it in that layout whatever the plan says (`cover <slug>` draws both to choose from).
export function coverStill(projects: string, slug: string, file: string, log?: Log, layout?: "portrait" | "photo"): Promise<void> {
  const resolved = ensureResolved(projects, slug);
  const props = join(projects, slug, `build/cover${layout ? `-${layout}` : ""}.props.json`);
  const cover = resolved.cover && layout ? { ...resolved.cover, layout } : resolved.cover;
  writeJson(props, { ...resolved, cover, asCover: true });
  const argv = ["remotion", "still", "effects/index.ts", compositionFor(resolved.canvas).id, file, `--props=${props}`,
    "--frame=0", "--scale=1", "--image-format=jpeg", "--jpeg-quality=95", "--log=error"];
  log?.(`$ npx ${argv.join(" ")}`.slice(0, 200));
  return new Promise((ok, fail) => {
    const p = spawn("npx", argv, { cwd: ROOT });
    let tail = "";
    const read = (c: Buffer) => (tail = (tail + c.toString()).slice(-2000));
    p.stdout.on("data", read);
    p.stderr.on("data", read);
    p.on("error", fail);
    p.on("close", (code, signal) => (code === 0 ? ok() : fail(new Error(`the cover still failed:\n${tail || (signal ? `signal ${signal}` : `exit ${code}`)}`))));
  });
}

// After a reel's export: the length the plan says, the reel's size, sound that runs the whole way,
// and the loudness. Written to checks/export-check.json, which approving a reel reads (2026-11-13).
export function verifyReel(out: string, length: number, size: [number, number]) {
  const issues: Issue[] = [];
  const got = probeDuration(out);
  if (!Number.isFinite(got)) issues.push({ level: "error", message: "could not measure the export duration" });
  else if (Math.abs(got - length) > 0.15) issues.push({ level: "error", message: `the export is ${got.toFixed(2)}s; the plan is ${length.toFixed(2)}s` });
  const [w, h] = probeSize(out);
  if (w !== size[0] || h !== size[1]) issues.push({ level: "error", message: `the export is ${w}x${h}; a reel is ${size[0]}x${size[1]}` });
  // The picture can stop short of the file too: a held last frame that never came (2026-11-14).
  const picture = probeVideoDuration(out);
  if (!Number.isFinite(picture)) issues.push({ level: "error", message: "could not measure the export video duration" });
  else if (Number.isFinite(got) && Math.abs(picture - got) > 0.15) issues.push({ level: "error", message: `the picture runs ${picture.toFixed(2)}s of the ${got.toFixed(2)}s file` });
  const sound = probeAudioDuration(out);
  if (!Number.isFinite(sound)) issues.push({ level: "error", message: "the export has no sound" });
  else if (Number.isFinite(got) && Math.abs(sound - got) > 0.15) issues.push({ level: "error", message: `the sound runs ${sound.toFixed(2)}s of the ${got.toFixed(2)}s picture` });
  const lufs = loudness(out);
  if (!Number.isFinite(lufs)) issues.push({ level: "error", message: "could not measure the export loudness" });
  else if (lufs > -10 || lufs < -18) issues.push({ level: "warn", message: `loudness is ${lufs} LUFS; Instagram plays around -14` });
  return { issues, lufs, length: got, size: `${w}x${h}` };
}

// What every export does before its picture. A cut is flattened from the originals first, and the
// export draws the picture from that file. The order matters: resolving with the flat files writes
// the settings the mix reads, and resolving after the mix picks it up.
// `range`: a YouTube part flattens only that stretch of the picture. The audio is still mixed whole
// and the render takes its stretch of it, so a part sounds exactly as it will in the finished video.
export async function prepareExport(projects: string, slug: string, onStage: (stage: string) => void, log?: Log, range?: Range) {
  const resolved = ensureResolved(projects, slug);
  if (resolved.graphicsOnly) return { flat: undefined, resolved };
  const flat = hasCut(projects, slug) ? await renderCut(projects, slug, onStage, log, range) : undefined;
  if (flat) ensureResolved(projects, slug, flat);
  onStage("Mixing audio");
  mixAudio(projects, slug, log, flat);
  return { flat, resolved: ensureResolved(projects, slug, flat) };
}

// The finished video: mix the audio, then render every frame. Full reel exports render to a
// near-lossless ProRes 422 HQ master from lossless PNG frames (`build/render.mov`), then encode
// final.mp4 and final-no-cta.mp4 ONCE to Rec.709 High Profile H.264 so there is zero double-lossy
// compression. `scale` 1 = 1080x1920 (Instagram native), 2 = 2160x3840 (4K).
export async function renderFinal(
  projects: string,
  slug: string,
  onProgress: (done: number, total: number) => void,
  log?: Log,
  onStage: (stage: string) => void = () => {},
  preview?: Preview,
  scaleOverride?: 1 | 2,
): Promise<string> {
  const { flat, resolved } = await prepareExport(projects, slug, onStage, log);
  const scale: 1 | 2 = scaleOverride ?? reelExportScale();
  const is4k = scale === 2;
  const out = join(projects, slug, "renders", preview?.file ?? "final.mp4");
  mkdirSync(join(projects, slug, "renders"), { recursive: true });
  const win = preview && frameWindow(preview.range, resolved.fps);
  // Full reels render to a ProRes HQ master first so holdEnd and renderNoCta encode H.264 only once.
  const drawn = preview ? tempSibling(out) : join(projects, slug, "build/render.mov");
  const renderArgs = preview
    ? ["--image-format=png", "--color-space=bt709", "--pixel-format=yuv420p", "--codec=h264", "--crf=14"]
    : ["--image-format=png", "--color-space=bt709", "--codec=prores", "--prores-profile=hq"];
  try {
    await new Promise<void>((ok, fail) => {
      const p = spawn(
        "npx",
        [
          "remotion",
          "render",
          "effects/index.ts",
          compositionFor(resolved.canvas).id,
          drawn,
          `--props=${join(projects, slug, flat ? "build/edit.export.json" : "build/edit.resolved.json")}`,
          ...(scale > 1 ? [`--scale=${scale}`] : []),
          ...renderArgs,
          ...(win ? [`--frames=${win.a}-${win.b - 1}`] : []),
        ],
        { cwd: ROOT, env: preview ? process.env : { ...process.env, REEL_PRORES: "1" } },
      );
      let tail = "";
      const read = (chunk: Buffer) => {
        const s = chunk.toString();
        tail = (tail + s).slice(-4000);
        const m = [...s.matchAll(/Rendered (\d+)\/(\d+)/g)].pop();
        if (m) onProgress(+m[1], +m[2]);
      };
      p.stdout.on("data", read);
      p.stderr.on("data", read);
      p.on("error", fail);
      p.on("close", (code, signal) => (code === 0 ? ok() : fail(new Error(`render failed:\n${tail || (signal ? `signal ${signal}` : `exit ${code}`)}`))));
    });
    if (preview) renameSync(drawn, out);
    else holdEnd(drawn, out, resolved.duration, END_HOLD, log, is4k, join(projects, slug, "build/mix.wav"));
  } catch (e) {
    rmSync(drawn, { force: true });
    throw e;
  }
  const file = out;
  onStage("Checking the export");
  const comp = compositionFor(resolved.canvas);
  const size: [number, number] = [comp.width * scale, comp.height * scale];
  const check = verifyReel(file, win ? (win.b - win.a) / resolved.fps : resolved.duration + END_HOLD, size);
  // A whole export also makes the version without the call to action from the ProRes HQ master,
  // avoiding a second H.264 generation loss on final-no-cta.mp4.
  let noCta: { length: number; lufs: number } | undefined;
  try {
    if (!preview) {
      if (resolved.cta) onStage("Making the version without the call to action");
      const made = renderNoCta(join(projects, slug), resolved, drawn, flat ? "build/audio.export.json" : "build/audio.json", size, log);
      if (made) {
        check.issues.push(...made.check.issues.map((i) => ({ ...i, message: `without the call to action: ${i.message}` })));
        noCta = { length: made.check.length, lufs: made.check.lufs };
      }
    }
  } finally {
    if (!preview) rmSync(drawn, { force: true });
  }
  let packHash: string | undefined;
  if (resolved.pack?.id) {
    try {
      packHash = packFingerprint(resolved.pack.id);
    } catch {}
  }
  writeJson(join(projects, slug, preview ? `checks/${preview.file.replace(/\.mp4$/, "")}-check.json` : "checks/export-check.json"), {
    at: new Date().toISOString(),
    ...check,
    ...(packHash ? { packHash } : {}),
    ...(noCta ? { noCta } : {}),
  });
  for (const i of check.issues) log?.(`${i.level === "error" ? "ERROR" : "warn "}  ${i.message}`);
  return file;
}
