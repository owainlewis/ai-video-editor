// Bring a clip into a project: a 30 fps working copy, the voice, a light proxy for the editor,
// a word-level transcript and a starter plan. Each step reports progress to status.json, which
// the editor shows while it waits.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";
import type { Word } from "../engine/schema.ts";
import { type Config, safeConfig, transcribeSetting } from "./config.ts";
import { ffmpeg, ffmpegProgress, hasHardwareH264, type Log, probeDuration, probeSize, readJson, ROOT, run, speechEnd, writeJson } from "./tools.ts";

// Default vocabulary hint for Whisper; override per user in studio.yaml under `transcribe.vocab`.
export const DEFAULT_VOCAB = "Claude Code, Codex, Claude, Anthropic, OpenAI, GitHub, MCP, LLM, AI agents, Cursor, Gemini.";

export type Status = { stage: string; done: boolean; error?: string; at: string; pid?: number };

// A running job records its process, so the editor can tell a live job from one that died.
export const setStatus = (dir: string, stage: string, extra: Partial<Status> = {}) =>
  writeJson(join(dir, "status.json"), { stage, done: false, pid: process.pid, ...extra, at: new Date().toISOString() });

const alive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

// The project's job status, with a job whose process is gone shown as interrupted.
export function liveStatus(dir: string): Status | null {
  if (!existsSync(join(dir, "status.json"))) return null;
  try {
    const status = readJson<Status>(join(dir, "status.json"));
    if (!status || typeof status !== "object") return { stage: "Error", done: true, error: "status.json is unreadable", at: new Date().toISOString() };
    if (!status.done && status.pid && !alive(status.pid)) return { ...status, stage: "Interrupted", done: true, error: `${status.stage} stopped before it finished. Start it again.` };
    return status;
  } catch {
    return { stage: "Error", done: true, error: "status.json is unreadable", at: new Date().toISOString() };
  }
}

export const slugFor = (file: string) =>
  basename(file, extname(file)).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "clip";

export type Choices = { graphicsOnly?: boolean; canvas?: "reel" | "youtube"; title?: string };

export async function ingest(projects: string, file: string, slug: string, log: Log = () => {}, choices: Choices = {}) {
  const dir = join(projects, slug);
  for (const d of ["source", "build", "renders", "checks", "history"]) mkdirSync(join(dir, d), { recursive: true });
  try {
    // project.json goes in before the transcript, so the editor can show the import's progress.
    if (choices.graphicsOnly) {
      const [width, height] = probeSize(file);
      if (choices.canvas !== "youtube" || !height || Math.abs(width / height - 16 / 9) > 0.01)
        throw new Error("Choose a finished 16:9 YouTube video.");
    }
    const { size, words } = await prepare(dir, file, log, undefined, (size, duration) => writeJson(join(dir, "project.json"), { slug, original: resolve(file), size, duration, ...(choices.graphicsOnly ? { graphicsOnly: true } : {}) }));
    if (!existsSync(join(dir, "edit.json"))) writeJson(join(dir, "edit.json"), starterPlan(slug, words, size, choices));
    writeJson(join(dir, "status.json"), { stage: "Ready", done: true, at: new Date().toISOString() });
  } catch (e) {
    writeJson(join(dir, "status.json"), { stage: "Failed", done: true, error: String((e as Error).message ?? e), at: new Date().toISOString() });
    throw e;
  }
}

// Another clip for a project's bin (a second take, a screen recording): the same import into
// clips/<id>/, at the project's own frame size so every clip in the cut matches.
export async function addClip(projects: string, slug: string, file: string, id: string, log: Log = () => {}, name = basename(file)) {
  const dir = join(projects, slug, "clips", id);
  mkdirSync(dir, { recursive: true });
  try {
    const { size } = projectMeta(join(projects, slug));
    const { duration } = await prepare(dir, file, log, size);
    writeJson(join(dir, "clip.json"), { name, original: resolve(file), duration });
    writeJson(join(dir, "status.json"), { stage: "Ready", done: true, at: new Date().toISOString() });
  } catch (e) {
    writeJson(join(dir, "status.json"), { stage: "Failed", done: true, error: String((e as Error).message ?? e), at: new Date().toISOString() });
    throw e;
  }
}

// The footage and words for one clip in `dir`: a 30 fps working copy, the voice, a light preview
// for the editor, a frame to look at, and a word-level transcript. Progress goes to dir/status.json.
async function prepare(dir: string, file: string, log: Log, fixed?: [number, number], onFootage?: (size: [number, number], duration: number) => void) {
  for (const d of ["source", "build", "checks"]) mkdirSync(join(dir, d), { recursive: true });
  setStatus(dir, "Preparing footage");
  const [sw, sh] = probeSize(file);
  const length = probeDuration(file);
  // Keep 4K resolution for both landscape (3840x2160) and portrait (2160x3840) footage so zooms
  // and split crops never upscale already-downscaled 1080p pixels.
  const size: [number, number] =
    fixed ?? (sw > sh ? (sw >= 3840 ? [3840, 2160] : [1920, 1080]) : sh >= 3840 || sw >= 2160 ? [2160, 3840] : [1080, 1920]);
  // One pass over the footage writes the 30 fps working copy, the editor's preview and the voice.
  // The preview is at most 1920 on its long side with a keyframe every half second, so scrubbing
  // is quick; 4K masters and 24-bit WAV do not play well in a browser.
  const fit = `scale=${size[0]}:${size[1]}:force_original_aspect_ratio=increase:flags=lanczos,crop=${size[0]}:${size[1]},fps=30,setsar=1`;
  const small = size[0] >= size[1] ? "scale=min(1920\\,iw):-2" : "scale=-2:min(1920\\,ih)";
  const hw = hasHardwareH264();
  const rec709 = ["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv"];
  const enc = (mbps: number, isMaster: boolean) =>
    hw
      ? ["-c:v", "h264_videotoolbox", "-profile:v", "high", "-b:v", `${mbps}M`, ...(isMaster ? rec709 : [])]
      : ["-c:v", "libx264", "-profile:v", "high", "-crf", isMaster ? "13" : "22", "-preset", isMaster ? "fast" : "veryfast", ...(isMaster ? rec709 : [])];
  const master = size[0] * size[1] > 1920 * 1080 ? 80 : 35;
  let last = -1;
  await ffmpegProgress([
    "-i", file, "-filter_complex", `[0:v]${fit},split=2[w][p];[p]${small}[pv]`,
    "-map", "[w]", ...enc(master, true), "-pix_fmt", "yuv420p", "-an", join(dir, "source/talking.mp4"),
    "-map", "[pv]", ...enc(8, false), "-g", "15", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", join(dir, "build/preview.mp4"),
    "-map", "0:a:0?", "-ac", "2", "-ar", "48000", "-c:a", "pcm_s24le", join(dir, "source/voice.wav"),
  ], length, (f) => {
    const pct = Math.floor(f * 100);
    if (pct !== last) setStatus(dir, `Preparing footage ${pct}%`), (last = pct);
  }, log);
  // The preview's sound encodes while Whisper works; both only read the voice.
  const previewAudio = ffmpegProgress(["-i", join(dir, "source/voice.wav"), "-c:a", "aac", "-b:a", "192k", join(dir, "build/preview.m4a")], length, () => {}, log);
  previewAudio.catch(() => {}); // A failure is thrown at the await below; this keeps it quiet if Whisper fails first.
  ffmpeg(["-ss", "1", "-i", join(dir, "source/talking.mp4"), "-frames:v", "1", "-q:v", "3", join(dir, "checks/frame.jpg")], log);
  const duration = probeDuration(join(dir, "source/talking.mp4"));
  onFootage?.(size, duration);

  setStatus(dir, "Transcribing");
  const words = transcribe(dir, log);
  await previewAudio;
  return { size, duration, words };
}

export function transcribe(dir: string, log?: Log): Word[] {
  const tmp = join(dir, "build/whisper");
  mkdirSync(tmp, { recursive: true });
  const setting = transcribeSetting();
  const vocab = setting.vocab ?? DEFAULT_VOCAB;
  const provider = setting.provider === "auto" ? (process.platform === "darwin" && process.arch === "arm64" ? "mlx" : "faster-whisper") : setting.provider;
  const wav = join(dir, "source/voice.wav");
  // On long recordings Whisper's default conditioning loops one phrase for minutes and drops
  // whole sections (the 1h51m course take, 2026-11-15); without it the transcript comes out clean.
  const isLong = probeDuration(wav) > 20 * 60;

  let raw: Word[];
  if (provider === "mlx") {
    const long = isLong ? ["--condition-on-previous-text", "False", "--hallucination-silence-threshold", "2"] : [];
    const model = setting.model ?? "mlx-community/whisper-large-v3-turbo";
    run("uvx", ["--from", "mlx-whisper", "mlx_whisper", wav, "--model", model,
      "--language", "en", "--word-timestamps", "True", "--output-format", "json", "--output-dir", tmp, "--initial-prompt", vocab, ...long], { log });
    // Python's json writes NaN for some scores, which JSON.parse rejects; nothing here reads them.
    const data = JSON.parse(readFileSync(join(tmp, "voice.json"), "utf8").replace(/\bNaN\b/g, "null")) as { segments: { words?: { word: string; start: number; end: number }[] }[] };
    raw = data.segments.flatMap((s) => s.words ?? []).filter((w) => w.word.trim())
      .map((w) => ({ text: w.word.trim(), start: +w.start.toFixed(3), end: +w.end.toFixed(3) }));
  } else if (provider === "faster-whisper") {
    const model = setting.model ?? "small.en";
    const py = [
      "import json, sys",
      "from faster_whisper import WhisperModel",
      "m = WhisperModel(sys.argv[2], device='auto', compute_type='int8')",
      "segs, _ = m.transcribe(sys.argv[1], language='en', word_timestamps=True, initial_prompt=sys.argv[3], condition_on_previous_text=(sys.argv[4] != '1'))",
      "out = [{'text': w.word.strip(), 'start': round(w.start, 3), 'end': round(w.end, 3)} for s in segs for w in (s.words or []) if w.word.strip()]",
      "open(sys.argv[5], 'w').write(json.dumps(out))",
    ].join("\n");
    const outFile = join(tmp, "faster-words.json");
    run("uvx", ["--with", "faster-whisper", "python", "-c", py, wav, model, vocab, isLong ? "1" : "0", outFile], { log });
    raw = readJson<Word[]>(outFile);
  } else if (provider === "whisper-cpp") {
    const model = setting.model ?? "ggml-base.en.bin";
    const outPrefix = join(tmp, "whisper-cpp");
    run("whisper-cli", ["-m", model, "-f", wav, "--prompt", vocab, "-ojf", "-of", outPrefix], { log });
    const data = readJson<{ transcription?: { tokens?: { text: string; offsets?: { from: number; to: number } }[] }[] }>(`${outPrefix}.json`);
    raw = (data.transcription ?? []).flatMap((seg) => whisperWords(seg.tokens ?? []));
  } else {
    throw new Error(`Transcribe provider "${provider}" is not yet configured for offline CLI execution; set transcribe.provider to mlx, faster-whisper, or whisper-cpp in studio.yaml.`);
  }

  const words = cleanWords(raw, speechEnd(wav));
  writeJson(join(dir, "transcript.json"), words);
  writeFileSync(join(dir, "transcript.txt"), words.map((w, i) => `${String(i).padStart(4)}  ${w.start.toFixed(2).padStart(7)}-${w.end.toFixed(2).padEnd(7)} ${w.text}`).join("\n") + "\n");
  return words;
}

// whisper.cpp returns tokens. A leading space starts a word. Keep suffixes,
// punctuation and filenames such as REVIEW.md attached to the word they belong to.
export function whisperWords(tokens: { text: string; offsets?: { from: number; to: number } }[]): Word[] {
  const words: Word[] = [];
  for (const { text, offsets } of tokens) {
    if (!text.trim() || text.trimStart().startsWith("[")) continue;
    const previous = words.at(-1);
    const start = (offsets?.from ?? 0) / 1000;
    const end = (offsets?.to ?? 0) / 1000;
    if (previous && !/^\s/.test(text)) {
      previous.text += text;
      previous.end = Math.max(previous.end, end);
    } else words.push({ text: text.trim(), start, end });
  }
  return words;
}

// Whisper invents words in trailing silence (often the last sentence again, at zero length) and
// splits numbers ("2" ",500"). Drop anything after the measured end of speech, cut from the first
// near-zero-length word close to it, and join split numbers back.
export function cleanWords(raw: Word[], end: number): Word[] {
  const phantom = raw.findIndex((w) => w.start >= end - 0.2 && w.end - w.start < 0.05);
  return raw
    .slice(0, phantom < 0 ? raw.length : phantom)
    .filter((w) => w.start < end + 0.05)
    .reduce<Word[]>((out, w) => {
      const prev = out[out.length - 1];
      if (prev && /^,\d/.test(w.text) && /\d$/.test(prev.text)) (prev.text += w.text), (prev.end = w.end);
      else out.push({ ...w });
      return out;
    }, []);
}

// The bed a new reel starts with: `music` in studio.yaml (Owain's is B2B from 60 s, 11 LU under the
// voice). Its track is pinned only when the library has it; otherwise, and with no setting, the plan
// names the mood alone, so the mix picks from the tracks there are (or plays none).
export function reelMusic(music: Config["music"] | null = safeConfig().music, has = (track: string) => existsSync(join(ROOT, "library", "music", track))) {
  const mood = music?.mood ?? "focus";
  const under = music?.under ?? 11;
  if (music?.track && has(music.track)) return { mood, track: music.track, ...(music.start !== undefined ? { start: music.start } : {}), under };
  return { mood, under };
}

// The plan a new clip starts from: the speaker full frame, nothing added yet. Landscape footage is
// a YouTube video (16:9, no word captions); portrait is a reel (Owain, 2026-10-24).
export function starterPlan(slug: string, words: Word[], size: [number, number], choices: Choices = {}, music = reelMusic()) {
  const opening = words.slice(0, 3).map((w) => w.text).join(" ");
  const youtube = choices.canvas ? choices.canvas === "youtube" : size[0] > size[1];
  return {
    title: choices.title?.trim() || slug.replace(/-/g, " "),
    canvas: youtube ? "youtube" : "reel",
    ...(youtube ? {} : { style: "clean" }),
    split: "half",
    // A first guess at where the face is; refine it from checks/frame.jpg.
    face: size[0] > size[1] ? { x: 0.5, y: 0.3, h: 0.36 } : { x: 0.5, y: 0.3, h: 0.2 },
    accents: [],
    music: youtube ? false : music,
    ...(choices.graphicsOnly ? { mixed: true, captions: false, grade: { brightness: 1, contrast: 1, saturate: 1 } } : {}),
    shots: [{ at: opening || "start", layout: "full" }],
  };
}

export const projectMeta = (dir: string) => readJson<{ slug: string; original: string; size: [number, number]; duration: number; script?: boolean }>(join(dir, "project.json"));
