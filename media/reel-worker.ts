// A detached Studio job. Only switch the active version after a complete, playable render.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { basename, join, relative } from "node:path";
import { homedir } from "node:os";
import { alignTake, cameraBeats, scriptBeats, phrases, type Draft } from "../engine/reel.ts";
import { reelMusic, reelAssets, reelFolders, reelRuntime } from "./reel.ts";
import { ffmpeg, probeDuration, probeSize, readJson, ROOT, run, writeJson } from "./tools.ts";
import { setStatus } from "./ingest.ts";

const [, , dir, id, recording] = process.argv;
const scratch = join(dir, "build", id);
const media = join(scratch, "media");
const binary = join(reelRuntime, "studio-reel");
const progress = (stage: string) => setStatus(dir, stage);
const videoArgs = [
  "-an",
  "-vf",
  "fps=30,crop='min(iw,ih*9/16)':'min(ih,iw*16/9)',scale=1080:1920,setsar=1",
  "-c:v",
  "libx264",
  "-crf",
  "17",
  "-preset",
  "veryfast",
  "-pix_fmt",
  "yuv420p",
];

function transcribe(voice: string) {
  const model = process.env.STUDIO_WHISPER_MODEL || join(homedir(), ".cache/whisper-cpp/ggml-small.en.bin");
  const wav = join(scratch, "speech.wav");
  ffmpeg(["-i", voice, "-ar", "16000", wav]);
  const out = join(scratch, "spoken");
  run("whisper-cli", ["-m", model, "-f", wav, "-oj", "-ml", "1", "-sow", "-of", out]);
  return readJson<{ transcription: { text: string; offsets: { from: number } }[] }>(out + ".json").transcription.map((w) => ({
    text: w.text,
    start: w.offsets.from / 1000,
  }));
}

function produce() {
  const draft = readJson<Draft>(join(dir, "reel.json"));
  const beats = scriptBeats(draft.script);
  const paths = reelFolders();
  if (!existsSync(binary)) throw new Error("Run npm run reel:setup in Studio to install the local narrator and Fframes.");
  cpSync(join(reelRuntime, "stage"), media, { recursive: true });
  const voice = join(media, "voice.wav");
  let starts: number[];
  let words: { text: string; start: number }[] = [];
  if (recording) {
    progress("Matching your take");
    const time = probeDuration(recording);
    if (!Number.isFinite(time) || time > 600 || time < 0.5 || !probeSize(recording)[0])
      throw new Error("Choose a video of a single take under ten minutes.");
    ffmpeg(["-i", recording, "-vn", "-ac", "1", "-ar", "48000", voice]);
    words = transcribe(voice);
    starts = alignTake(beats, words, probeDuration(voice));
    progress("Preparing A-roll");
    ffmpeg([
      "-i",
      recording,
      ...videoArgs.map((v) => (v === videoArgs[2] ? v + ",tpad=stop_mode=clone:stop_duration=1" : v)),
      join(media, "camera.mp4"),
    ]);
  } else {
    progress("Recording the voiceover");
    const lines = beats.map((b) => b.text.replaceAll("\x60", "").replace(/→|->/g, " to "));
    const result = spawnSync(join(reelRuntime, "voice/bin/python"), [join(ROOT, "fframes/reel/voice.py")], {
      cwd: scratch,
      input: JSON.stringify([lines, draft.speed]),
      encoding: "utf8",
    });
    if (result.error || result.status !== 0)
      throw new Error(result.error?.message || result.stderr.slice(-450) || "Narration failed");
    starts = JSON.parse(result.stdout);
    starts[0] = 0;
    try {
      words = transcribe(voice);
    } catch {
      console.warn("Using line timing for captions. Install whisper-cpp for phrase alignment.");
    }
  }
  const duration = probeDuration(voice);
  if (!Number.isFinite(duration) || starts.length !== beats.length) throw new Error("Empty narration");
  progress("Cutting the pictures");
  const clips = reelAssets(paths.broll, true);
  const track = reelMusic(paths.music, draft.music);
  const sfx = reelAssets(paths.sfx);
  const durations = new Map<string, number>();
  const used = new Map<string, number>();
  const effects = new Map<string, string>();
  const presenter = recording ? cameraBeats(beats, clips.length > 0) : [];
  // Keep cuts repeatable on a reread, with a different starting angle for different scripts.
  let shotIndex = Array.from(draft.script).reduce((a, c) => a + c.charCodeAt(0), 0) % Math.max(clips.length, 1);
  const shots = beats.map((beat, i) => {
    const at = starts[i];
    const length = (starts[i + 1] ?? duration) - at;
    const camera = presenter[i];
    const kind = camera && ["terminal", "flow", "quote", "stat"].includes(beat.kind) ? "caption" : beat.kind;
    let clip: string | undefined, source: string | undefined;
    if (camera) clip = "camera.mp4";
    else if (clips.length && ["title", "chapter", "terminal", "cta", "caption"].includes(kind)) {
      // Prefer enough real motion for the whole shot. Never rewind halfway through a gesture.
      source = clips[shotIndex % clips.length];
      for (let n = 0; n < clips.length; n++) {
        const candidate = clips[shotIndex++ % clips.length];
        if (!durations.has(candidate)) durations.set(candidate, probeDuration(candidate));
        if (durations.get(candidate)! >= length || durations.get(candidate)! > durations.get(source)!) source = candidate;
        if (durations.get(source)! >= length) break;
      }
      clip = "b" + i + ".mp4";
      const room = Math.max(0, durations.get(source)! - length - 0.15);
      const start = Math.min(used.get(source) ?? 0, room);
      used.set(source, start === room ? 0 : start + length);
      const pad = ",tpad=stop_mode=clone:stop_duration=" + (length + 0.2).toFixed(2);
      ffmpeg([
        "-ss",
        String(start),
        "-i",
        source,
        "-t",
        String(length + 0.12),
        ...videoArgs.map((v) => (v === videoArgs[2] ? v + pad : v)),
        join(media, clip),
      ]);
    }
    const groups = phrases(beat.text);
    const spoken = words.filter((w) => w.start >= at && w.start < at + length).map((w) => ({ ...w, start: w.start - at }));
    let cues: number[];
    try {
      cues = alignTake(groups, spoken, length);
    } catch {
      cues = groups.map((_, j) => (length * j) / groups.length);
    }
    const captions = groups.map((g, j) => ({ text: g.text, at: cues[j] }));
    const pattern =
      kind === "chapter" && Number(beat.focus) % 2 === 1
        ? /whoosh|thud/i
        : kind === "terminal"
          ? /key/i
          : kind === "stat"
            ? /accent|chime/i
            : kind === "flow" || kind === "cta"
              ? /click|tap/i
              : null;
    const effect = i && pattern ? sfx.find((x) => pattern.test(basename(x))) : undefined;
    if (effect && !effects.has(effect)) {
      const name = "effect" + effects.size + ".wav";
      ffmpeg(["-i", effect, "-t", "2", "-ar", "48000", join(media, name)]);
      effects.set(effect, name);
    }
    return {
      ...beat,
      at,
      kind,
      captions,
      source: source && basename(source),
      effect: effect && basename(effect),
      clip,
      sound: effect && effects.get(effect),
    };
  });
  if (track) {
    const cue = draft.musicStart ?? 0;
    if (cue >= probeDuration(track)) throw new Error("Music cue starts after the end of the track.");
    const mix =
      "highpass=f=39,equalizer=f=2200:t=q:w=0.8:g=-2.5,acompressor=threshold=0.16:ratio=2.8:attack=16:release=240,afade=t=out:st=" +
      Math.max(0, duration - 3.7) +
      ":d=" +
      Math.min(duration, 3.7);
    ffmpeg([
      "-stream_loop",
      "-1",
      "-ss",
      String(cue),
      "-i",
      track,
      "-vn",
      "-t",
      String(duration),
      ...(draft.music ? ["-af", mix] : []),
      "-ar",
      "48000",
      join(media, "music.wav"),
    ]);
  }
  const frames = Math.ceil(duration * 30);
  const plan = {
    shots,
    frames,
    music: !!track,
    track: track && relative(paths.music, track),
    musicStart: draft.musicStart,
    take: recording && basename(recording),
  };
  writeJson(join(scratch, "cut.json"), plan);
  progress(recording ? "Rendering A-roll" : "Rendering faceless V1");
  const output = join(scratch, "reel.mp4");
  run(binary, ["render", "--renderer", "gpu", "-o", output], { cwd: scratch });
  if (!(Math.abs(probeDuration(output) - duration) < 0.12)) throw new Error("Export duration mismatch");
  const folder = join(dir, "renders");
  mkdirSync(folder, { recursive: true });
  if (!recording) {
    mkdirSync(join(dir, "checks"), { recursive: true });
    ffmpeg([
      "-ss",
      String(Math.min(1, duration / 2)),
      "-i",
      output,
      "-frames:v",
      "1",
      "-vf",
      "scale=360:640",
      join(dir, "checks/frame.jpg"),
    ]);
  }
  const file = id + ".mp4";
  renameSync(output, join(folder, file));
  writeJson(join(folder, id + ".json"), plan);
  writeJson(join(dir, "reel.json"), { ...draft, [recording ? "camera" : "faceless"]: file, duration: frames / 30 });
}

try {
  produce();
  setStatus(dir, "Ready", { done: true });
} catch (e) {
  const error = (e as Error).message;
  console.error(error);
  setStatus(dir, "Failed", { done: true, error: error.slice(-650) });
  process.exitCode = 1;
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
