import { paceRecording } from "../engine/reel-pacing.ts";
// A detached Studio job. Only switch the active version after a complete, playable render.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, realpathSync, cpSync, existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { extname, basename, join, relative } from "node:path";
import { homedir } from "node:os";
import { recordingScript, narrationText, scriptBeats, spokenScript, reelCaption, type Draft } from "../engine/reel.ts";
import { pictures, captionCues, screenTiming, transitions } from "../engine/reel-art.ts";
import { screenSize, capturePath, reelMusic, reelAssets, reelFolders, reelRuntime } from "./reel.ts";
import { ffmpeg, probeDuration, probeSize, readJson, ROOT, run, writeJson } from "./tools.ts";
import { improves, repairs, restoreRegressions, regressions, type Review } from "../engine/reel-qa.ts";
import { inspectReel } from "./reel-qa.ts";
import { storyboard, highlights } from "../engine/reel-storyboard.ts";
import { structure, examples, timeExample, type Example, type Choice } from "../engine/reel-examples.ts";
import { direct, type Insert } from "../engine/reel-director.ts";
import { timeSequence, isReversal, openingTitle, mountScreens, sequencePlan, type Sequence } from "../engine/reel-sequences.ts";
import { matchTake, timedWords, type Segment } from "../engine/reel-timing.ts";
import { scanScreen } from "./reel-detail.ts";
import { Source, sourcePlan } from "../engine/reel-sources.ts";
import { readFeedback } from "./reel-feedback.ts";
import { history, library, prepareInsert, readMotifs, readSources } from "./reel-director.ts";
import { attachDirections, Visual, type Direction } from "../engine/reel-direction.ts";
import { transcribeSetting } from "./config.ts";
import { DEFAULT_VOCAB, setStatus } from "./ingest.ts";

const [, , dir, id, input, mode] = process.argv;
const recording = mode === "voice" ? undefined : input;
const scratch = join(dir, "build", id);
const media = join(scratch, "media");
const binary = join(reelRuntime, "studio-reel");
const progress = (stage: string) => setStatus(dir, stage);
const videoArgs = [
  "-an",
  "-vf",
  "fps=30,crop='min(iw,ih*5/4)':'min(ih,iw*4/5)':(iw-ow)/2:(ih-oh)*0.25,scale=1080:864:flags=lanczos,setsar=1",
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
  const args = ["-m", model, "-f", wav, "--prompt", transcribeSetting().vocab ?? DEFAULT_VOCAB, "-ml", "1", "-sow"];
  const read = (path: string) => readJson<{ transcription: Segment[] }>(path + ".json").transcription;
  // The default model supports token alignment. Older CLIs and custom
  // installations keep their normal word segmentation.
  if (basename(model) === "ggml-small.en.bin") {
    try {
      run("whisper-cli", [...args, "-ojf", "-nfa", "-dtw", "small.en", "-of", out + "-aligned"]);
      return read(out + "-aligned");
    } catch {
      console.warn("Token alignment unavailable. Using word segments.");
    }
  }
  run("whisper-cli", [...args, "-oj", "-of", out]);
  return read(out);
}

// Sample the actual voice at 30 Hz. Keep the waveform independent of scene boundaries.
function levels(voice: string, frames: number) {
  const wav = join(scratch, "envelope.raw");
  ffmpeg(["-i", voice, "-ac", "1", "-ar", "6000", "-f", "s16le", wav]);
  const samples = readFileSync(wav);
  return Array.from({ length: frames }, (_, i) => {
    let sum = 0;
    for (let j = i * 400; j < Math.min(samples.length - 1, i * 400 + 400); j += 2)
      sum += (samples.readInt16LE(j) / 32768) ** 2;
    return Math.min(1, Math.sqrt(Math.sqrt(sum / 200) * 4));
  });
}

function prepareScreen(
  root: string, name: string, i: number, length: number, previous?: number,
  follow?: ReturnType<typeof captionCues>, control?: Direction,
) {
  // Save the unscaled original with V1 so a later take uses exactly the same picture.
  const ext = extname(name).toLowerCase();
  const original = join(dir, "workspace", "capture-" + i + ext);
  if (!existsSync(original)) {
    const path = capturePath(root, name);
    mkdirSync(join(dir, "workspace"), { recursive: true });
    cpSync(path, original);
  }
  const still = /^\.(?:png|jpe?g|webp)$/.test(ext);
  const file = "screen" + i + (still ? ".png" : ".mp4");
  const allowPortrait = !still && (!!follow || !!control?.lift) && existsSync(join(reelRuntime, "detail-v2"));
  const size = screenSize(original, allowPortrait);
  const [w, h] = size;
  // Downsample once. Retain the full frame, including the page edges and attribution.
  const scale = "scale=" + w + ":" + h + ":flags=lanczos,setsar=1";
  const timing = still ? undefined : screenTiming(length, probeDuration(original), previous, control?.playThrough);
  const options = !timing
    ? ["-frames:v", "1", "-vf", scale]
    : [
        "-t",
        String(length + 0.16),
        "-vf",
        `trim=duration=${timing.visible},setpts=(PTS-STARTPTS)*${timing.ratio},${scale},fps=30,tpad=stop_mode=clone:stop_duration=${length + 0.2}`,
        "-c:v",
        "libx264",
        "-crf",
        "14",
        "-preset",
        "veryfast",
        "-pix_fmt",
        "yuv420p",
      ];
  ffmpeg(["-i", original, "-an", ...options, join(media, file)]);
  const scan = still && follow && existsSync(join(reelRuntime, "detail-v1"))
    ? scanScreen(original, media, i, follow, length)
    : undefined;
  return { file, size, timing, scan, full: h > 864 };
}

function soundPattern(graphic: string, focus: string) {
  switch (graphic) {
    case "file":
    case "terminal":
      return /key/i;
    case "compare":
    case "route":
    case "bars":
    case "branches":
    case "sequence":
    case "action":
    case "flow":
    case "comment":
    case "cta":
      return /click|tap/i;
    case "stat":
      return /accent|chime/i;
    case "chapter":
      return Number(focus) % 2 === 1 ? /whoosh|thud/i : null;
    default:
      return null;
  }
}

// No tools or network. A missing, slow or unsupported model leaves the deterministic plan intact.
function selectPhrases(beats: ReturnType<typeof scriptBeats>) {
  const model = join(reelRuntime, "highlights");
  if (!existsSync(model)) return "";
  const input = beats.map((b, i) => i + ". " + b.text).join("\n");
  const result = spawnSync(model, [], { input, encoding: "utf8", timeout: 18000, killSignal: "SIGKILL" });
  return result.status === 0 ? result.stdout : "";
}

function syntaxFor(beats: ReturnType<typeof scriptBeats>) {
  const helper = join(reelRuntime,"parse");
  if(!existsSync(helper))return [];
  const input = JSON.stringify(beats.map(b=>b.text));
  const result = spawnSync(helper, [], {input,encoding:"utf8",timeout:4500,killSignal:"SIGKILL"});
  return result.status===0 ? structure(beats,result.stdout):[];
}

function produce() {
  const draft = readJson<Draft>(join(dir, "reel.json"));
  if (mode === "footage") {
    draft.original = input;
    draft.stagedTake = undefined;
    // An existing faceless cut has word-anchored graphics to match.
    // A fresh or replacement camera edit always follows the new audio.
    if (!draft.faceless) {
      draft.script = "";
      draft.visuals = undefined;
      draft.recordingFirst = true;
    }
  }
  draft.script = recordingScript(draft);
  if (!draft.script && draft.stagedTake) draft.visuals = undefined;
  let beats = draft.script ? scriptBeats(draft.script) : [];
  const editorial = draft.style === "editorial";
  const paths = reelFolders();
  if (!existsSync(binary))
    throw new Error("Run npm run reel:setup in Studio to install the local narrator and Fframes.");
  if (editorial && !existsSync(join(reelRuntime, "editorial-v5")))
    throw new Error("Run npm run reel:setup to install the editorial renderer.");
  // A linked stage must never turn the job media directory into a shared symlink.
  cpSync(realpathSync(join(reelRuntime, "stage")), media, { recursive: true });
  const voice = join(media, "voice.wav");
  let starts: number[];
  let words: { text: string; start: number }[] = [];
  if (input) {
    progress(recording ? "Matching your take" : "Transcribing your voice");
    // Browser WebM streams may have no duration header. Measure the decoded take.
    if (recording && !probeSize(recording)[0]) throw new Error("Choose a video file.");
    ffmpeg(["-protocol_whitelist","file","-i",input,"-t","601","-vn","-ac","1","-ar","48000",voice]);
    const time=probeDuration(voice);
    if(!Number.isFinite(time)||time>600||time<0.5)throw new Error("Use a take between half a second and ten minutes.");
    const segments = transcribe(voice);
    if (!draft.script) {
      draft.script = spokenScript(segments);
      beats = scriptBeats(draft.script);
      if (mode !== "footage") draft.title = beats[0].text.slice(0, 90);
    }
    ({ starts, words } = matchTake(beats, segments, probeDuration(voice)));
    if (recording && mode === "footage" && !draft.faceless && editorial) {
      const matches = sourcePlan(beats, readSources(paths.broll), new Map(), readFeedback(paths.broll), true);
      ({ beats, starts } = paceRecording(beats, starts, words, time, matches));
    }
    if (recording) {
      progress("Preparing A-roll");
      // Leave headroom on portrait recordings. Landscape takes stay centred.
      const framing = editorial
        ? "fps=30,scale=1080:696:force_original_aspect_ratio=increase:flags=lanczos,crop=1080:696:(iw-ow)/2:(ih-oh)*0.25,setsar=1"
        : videoArgs[2];
      ffmpeg([
        "-i",
        recording,
        ...videoArgs.map((v, index) => index === 2 ? framing + ",tpad=stop_mode=clone:stop_duration=1" : v),
        join(media, "camera.mp4"),
      ]);
    }
  } else {
    progress("Recording the voiceover");
    const lines = beats.map(b => narrationText(b.text));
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
      words = timedWords(transcribe(voice), probeDuration(voice));
    } catch {
      console.warn("Using line timing for captions. Install whisper-cpp for phrase alignment.");
    }
  }
  const duration = probeDuration(voice);
  if (!Number.isFinite(duration) || starts.length !== beats.length) throw new Error("Empty narration");
  progress("Cutting the pictures");
  const prior =
    recording && (editorial || beats.some((b) => b.capture)) && draft.faceless
      ? readJson<{
          track?: string;
          music?: boolean;
          picks?: Record<number, string>;
          frames: number;
          shots: { at: number; example?: Example; sequence?: Sequence & { panels?: { label: string; visible?: number }[] }; background?: Insert; insert?: Insert & { visible?: number } }[];
        }>(join(dir, "renders", draft.faceless.replace(/\.mp4$/, ".json")))
      : undefined;
  const clips = reelAssets(paths.broll, true).filter((f) => !relative(paths.broll, f).startsWith("captures/"));
  const track = prior?.music === false ? undefined : reelMusic(paths.music, draft.music ?? prior?.track);
  const sfx = reelAssets(paths.sfx);
  const durations = new Map<string, number>();
  const used = new Map<string, number>();
  const effects = new Map<string, string>();
  // Keep cuts repeatable on a reread, with a different starting angle for different scripts.
  let shotIndex = Array.from(draft.script).reduce((a, c) => a + c.charCodeAt(0), 0) % Math.max(clips.length, 1);
  function prepareFootage(i: number, length: number, prefix: string) {
    // Prefer enough real motion for the whole shot. Never rewind halfway through a gesture.
    let source = clips[shotIndex % clips.length];
    for (let n = 0; n < clips.length; n++) {
      const candidate = clips[shotIndex++ % clips.length];
      if (!durations.has(candidate)) durations.set(candidate, probeDuration(candidate));
      if (durations.get(candidate)! >= length || durations.get(candidate)! > durations.get(source)!) source = candidate;
      if (durations.get(source)! >= length) break;
    }
    const clip = prefix + "b" + i + ".mp4";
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
    return { clip, source };
  }
  const cues = beats.map((beat, i) => {
    const at = starts[i];
    const length = (starts[i + 1] ?? duration) - at;
    const spoken = words
      .filter((w) => w.start >= at && w.start < at + length)
      .map((w) => ({ ...w, start: w.start - at }));
    return captionCues(beat.text, spoken, length);
  });
  const director = editorial && existsSync(join(reelRuntime, "detail-v6"));
  const syntax = director && !prior ? syntaxFor(beats) : [];
  const picks = editorial ? prior?.picks ?? (syntax.length ? {} : highlights(beats,selectPhrases(beats))) : undefined;
  const visuals = attachDirections(beats, draft.visuals?.map(v => Visual.parse(v)));
  const panels = editorial ? storyboard(beats, cues, visuals, picks) : undefined;
  const stories = editorial && existsSync(join(reelRuntime, "detail-v5"));
  function decisions() {
    if (!panels) return [];
    if (prior) return prior.shots;
    const ratings = director ? readFeedback(paths.broll) : {};
    const assets = library(paths.broll);
    const detailV2 = existsSync(join(reelRuntime, "detail-v2"));
    const motifs = readMotifs(paths.broll).filter(m => director
      ? m.layout === "print" && !m.lines.length
      : detailV2 || !["sheet", "ports"].includes(m.layout));
    let local = director ? readSources(paths.broll) : [];
    if (director && process.env.STUDIO_REEL_WEB === "1") {
      // Only recipes shipped with Studio can be requested automatically.
      // Neither the script nor URLs from library sidecars leave the worker.
      try {
        const catalog = join(ROOT, "fframes/reel/sources.json");
        const known = new Set(local.map(s => s.file));
        const missing = Source.array().parse(readJson(catalog)).filter(s => !known.has(s.file));
        const files = sourcePlan(beats, [...local, ...missing], visuals, ratings, !!recording).flatMap(s => {
          const file = s.sequence?.source?.file;
          return file && !known.has(file) ? [file] : [];
        });
        if (files.length) {
          const capture = spawnSync(process.execPath,
            ["--import", "tsx", join(ROOT, "media/reel-sources.ts"), catalog, ...files],
            { cwd: ROOT, timeout: 100000, encoding: "utf8" });
          if (capture.status !== 0) console.warn("Some public captures unavailable", capture.error ?? capture.stderr);
          local = readSources(paths.broll);
        }
      } catch (error) {
        console.warn("Keeping local sources", error);
      }
    }
    const sources = director ? sourcePlan(beats, local, visuals, ratings, !!recording) : [];
    const reservedSources = new Map<number, unknown>(visuals);
    sources.forEach((s, i) => { if (s.insert) reservedSources.set(i, true); });
    const plan = sequencePlan(beats, panels, reservedSources, assets.evidence, motifs)
      .map((p, i) => sources[i]?.insert ? sources[i] : p);
    const locks = new Map<number, unknown>(visuals);
    const used = new Set(plan.map((p) => p.insert?.asset));
    plan.forEach((p, i) => {
      if (p.sequence) locks.set(i, p.sequence);
    });
    const backdrops = new Set(plan.map((p) => p.sequence?.backdrop));
    const fallback = direct(
      beats,
      panels,
      locks,
      assets.evidence.filter((f) => !used.has(f)),
      assets.footage.filter((f) => !backdrops.has(f)),
      history(dir),
    );
    const mounted = mountScreens(
      plan.map((p, i) => ({ sequence: p.sequence, insert: p.insert ?? fallback[i] })),
      beats,
    );
    return director ? examples(beats, panels, mounted, visuals, assets.footage, syntax, ratings) : mounted;
  }
  if (prior?.shots.some(s => s.example && (!stories || (!director && ["steps","collection","excerpt","branches","relation","range","focus","selection"].includes(s.example.view)))))
    throw new Error("Run npm run reel:setup to match this draft’s examples to your recording.");
  const choices: Choice[] = decisions();
  const reserved = new Set(choices.flatMap(c => [c.insert?.asset, c.sequence?.backdrop]));
  const plates = clips.map(path => relative(paths.broll, path))
    .filter(name => name.startsWith("atmosphere/") && !reserved.has(name));
  let plateIndex = 0;
  const titles = editorial && existsSync(join(reelRuntime, "detail-v4"));
  let interrupted = false;
  const shots = beats.map((beat, i) => {
    const at = starts[i];
    const length = (starts[i + 1] ?? duration) - at;
    const captions = cues[i];
    const art = pictures(beat, captions, i);
    // Pre-v6 caches have neither the new mark nor the missing-image guard.
    if (!director) for (const subject of art.subjects)
      if (subject.mark === "nvidia.png") subject.mark = "";
    const direction = panels?.[i];
    const previous = prior?.shots[i] ? (prior.shots[i + 1]?.at ?? prior.frames / 30) - prior.shots[i].at : undefined;
    const follow = editorial && !visuals.has(i) && !beat.change && !beat.population && length >= 1;
    const control = visuals.get(i);
    if (control?.lift && !existsSync(join(reelRuntime, "detail-v3")))
      throw new Error("Run npm run reel:setup to install screen excerpts.");
    const screen = beat.capture
      ? prepareScreen(paths.broll, beat.capture, i, length, previous, follow ? captions : undefined, control)
      : undefined;
    const pick = choices[i]?.insert;
    const illustration = choices[i]?.example;
    const example = illustration && timeExample(illustration, captions);
    const motif = choices[i]?.sequence;
    let sequence = motif && timeSequence(motif, captions);
    let insert;
    const companions: ReturnType<typeof prepareInsert>[] = [];
    if (pick) {
      try {
        insert = prepareInsert(dir, media, paths.broll, pick, i, length, !!recording, !!prior, prior?.shots[i]?.insert?.visible);
      } catch (error) {
        if (prior) throw error;
        sequence = undefined;
        console.warn("Skipping unusable automatic insert", pick.asset, error);
      }
    }
    if (sequence?.source?.kind === "take" && insert) {
      const source = sequence.source;
      for (const [slot, file] of [source.result, recording ? undefined : source.angle].entries()) {
        if (!file) continue;
        const label = slot ? "angle" : "result";
        const companion: Insert = { kind: "proof", label, asset: "captures/sources/" + file, match: [] };
        const visible = prior?.shots[i]?.sequence?.panels?.find((panel) => panel.label === label)?.visible;
        try {
          companions.push(prepareInsert(
            dir, media, paths.broll, companion, (4 + slot) * beats.length + i, length, !!recording, !!prior, visible,
          ));
        } catch (error) {
          console.warn("Skipping unavailable companion", file, error);
          if (slot) delete source.angle;
          else delete source.result;
        }
      }
    }
    const lead = !i && sequence && titles
      ? openingTitle(sequence, captions, length, !!insert?.file.endsWith(".png"))
      : undefined;
    let background;
    if (sequence?.backdrop) {
      try {
        const plate: Insert = { kind: "location", label: "", asset: sequence.backdrop, match: [] };
        background = prepareInsert(
          dir,
          media,
          paths.broll,
          plate,
          beats.length + i,
          length,
          !!recording,
          !!prior,
          undefined,
          !lead,
        );
      } catch (error) {
        // Optional depth must never displace a usable, legible foreground.
        console.warn("Skipping unavailable backdrop", sequence.backdrop, error);
        sequence = { ...sequence, backdrop: undefined };
      }
    }
    // A complex middle step can use the full frame. Never cover the hook,
    // the result or a shot with manual direction. Retakes use the archived plate.
    if (screen?.scan && screen.scan.details.length > 1 && i > 0 && i < beats.length - 1) {
      const asset = prior ? prior.shots[i]?.background?.asset : plates[plateIndex++];
      if (asset) {
        try {
          const plate: Insert = { kind: "location", label: "", asset, match: [] };
          background = prepareInsert(dir, media, paths.broll, plate, beats.length + i, length,
            false, !!prior, undefined, true);
        } catch (error) {
          console.warn("Keeping screen in place. Background unavailable", error);
        }
      }
    }
    const kind = beat.kind;
    let clip: string | undefined, source: string | undefined;
    if (recording) clip = "camera.mp4";
    else if (!editorial && clips.length && art.support === "footage") {
      ({ clip, source } = prepareFootage(i, length, ""));
    }
    const legacy = ["chapter", "stat", "flow", "cta"].includes(kind) ? kind : art.graphic;
    // Sound follows the visible change, never a displaced storyboard panel.
    const directedCapture = direction?.kind === "capture" && visuals.has(i) &&
      (control?.lift || direction.target || (i === 0 && direction.reveal > 0) || (screen?.timing && visuals.get(i)?.dropMusic));
    const intro = background && sequence ? lead : undefined;
    const interruption = titles && !interrupted && i > 0 && i < beats.length - 1 &&
      direction?.kind === "passage" && !control && !beat.capture && !beat.change && !beat.population &&
      !sequence && !example && (!insert || insert.kind === "location") && isReversal(beat, length);
    if (interruption) interrupted = true;
    const pattern = example
      ? ["pause", "cover", "bridge"].includes(example.view) ? null
        : ["thread", "brief", "excerpt"].includes(example.view) ? /key/i
        : ["send", "sort"].includes(example.view) ? /whoosh/i
        : /click|tap/i
      : interruption ? null : intro ? /click|tap/i : screen?.scan && screen.scan.details.length > 1 ? /key/i
      : screen?.scan || directedCapture ? /click|tap/i : sequence
      ? sequence.layout === "terminal" || sequence.layout === "prompt"
        ? /key/i
        : sequence.layout === "print"
          ? null
          : /click|tap/i
      : insert
        ? null
        : soundPattern(direction?.kind ?? legacy, beat.focus);
    const effect = (i || intro || directedCapture || sequence?.layout === "ports") && pattern ? sfx.find((x) => pattern.test(basename(x))) : undefined;
    if (effect && !effects.has(effect)) {
      const name = "effect" + effects.size + ".wav";
      ffmpeg(["-i", effect, "-t", "2", "-ar", "48000", join(media, name)]);
      effects.set(effect, name);
    }
    return {
      ...beat,
      ...art,
      ...(direction && {
        scene: direction,
        population: direction.kind === "stat" || direction.kind === "capture" ? beat.population : undefined,
        support: "canvas",
        ...(direction.kind === "stat" ? { lines: direction.lines } : {}),
        example,
        graphic: example?.view === "pause" || example?.view === "bridge" ? "cutaway" : example?.view ?? (interruption || screen?.full ? "cutaway" : sequence?.layout ?? insert?.kind ?? direction.kind),
        sequence: sequence?.source?.kind === "take" ? { ...sequence, panels: companions } : sequence,
        intro,
        ...(interruption && { interruption }),
        background,
        insert,
        wide: !!recording,
        reveal: direction.reveal,
      }),
      screen,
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
    // Keep voice and foley continuous. Ease the score down just before the
    // selected phrase and bring the same recording back in time underneath.
    const breaks = shots.flatMap((s, i) => {
      if (s.interruption) {
        const resume = shots[i + 1].at - 0.08;
        return [",volume='clip(max((" + s.at + "-t)/0.11,(t-" + resume + ")/0.3),0,1)':eval=frame"];
      }
      const turn = s.example && ["pause", "route", "average"].includes(s.example.view);
      if (!turn && (!s.scene || !visuals.get(i)?.dropMusic)) return [];
      const at = s.at + (turn ? s.example!.cue : s.reveal);
      return [",volume='clip(max((" + at + "-t)/0.11,(t-" + at + "-0.46)/0.38),0,1)':eval=frame"];
    }).join("");
    const mix =
      "highpass=f=39,equalizer=f=2200:t=q:w=0.8:g=-2.5,acompressor=threshold=0.16:ratio=2.8:attack=16:release=240" +
      breaks + ",afade=t=out:st=" +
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
      "-af", mix,
      "-ar",
      "48000",
      join(media, "music.wav"),
    ]);
  }
  const frames = Math.ceil(duration * 30);
  const changes = editorial ? shots.map(() => "cut") : transitions(shots);
  const demo = editorial && (director || shots.some(s => s.example) || !!shots[0].intro || beats.filter(b => b.capture).length >= Math.max(3, beats.length / 2));
  const hero = visuals.get(0);
  const opener = demo && hero?.kind === "capture" && !hero.target && (!hero.lift || hero.lift[3] <= 0.5) && !beats[0].change &&
    !beats[0].population && shots[0].screen && shots[0].screen.size[1] <= 600 &&
    existsSync(join(reelRuntime, "detail-v1")) ? hero.title : undefined;
  if (opener && shots[0].scene) shots[0].scene = { ...shots[0].scene, title: "" };
  const plan = {
    demo,
    opener,
    style: draft.style ?? "split",
    picks,
    levels: editorial ? [] : levels(voice, frames),
    shots: shots.map((s, i) => ({ ...s, transition: changes[i], sustained: false })),
    frames,
    music: !!track,
    track: track && relative(paths.music, track),
    musicStart: draft.musicStart,
    take: input && basename(input),
  };
  const folder = join(dir, "renders");
  mkdirSync(folder, { recursive: true });
  function render(cut: typeof plan, name: string) {
    writeJson(join(scratch, "cut.json"), cut);
    const path = join(scratch, name + ".mp4");
    run(binary, ["render", "--renderer", "gpu", "-o", path], { cwd: scratch });
    progress("Checking the pictures and sound");
    let report = inspectReel(path, duration, cut.shots);
    // AAC reconstruction can push brief peaks over the ceiling. Correct only
    // the sound, then check the actual encode before replacing the first mix.
    if (report.peak > -1 && report.lufs - (report.peak + 2.2) >= -18) {
      const safer = join(scratch, name + "-level.mp4");
      ffmpeg([
        "-i",
        path,
        "-map",
        "0:v",
        "-map",
        "0:a",
        "-c:v",
        "copy",
        "-af",
        "volume=" + (-2.2 - report.peak) + "dB",
        "-c:a",
        "aac",
        "-b:a",
        "256k",
        safer,
      ]);
      const candidate = inspectReel(safer, duration, cut.shots);
      if (improves(report, candidate)) {
        renameSync(safer, path);
        report = candidate;
      }
    }
    return { path, report };
  }
  progress(recording ? "Rendering A-roll" : "Rendering first cut");
  const first = render(plan, "reel");
  let output = first.path,
    selected = plan;
  const review: Review = { selected: first.report };
  if (!recording) {
    try {
      const edits = repairs(plan.shots, first.report.issues, clips.length > 0);
      const holds = plan.shots.map(
        (s, i) =>
          (s.graphic === "stat" || !!s.scene) &&
          first.report.issues.some(
            (f) => f.code === "hold" && f.at >= s.at - 0.25 && f.at + 3 <= (plan.shots[i + 1]?.at ?? duration) + 0.25,
          ),
      );
      if (edits.some(Boolean) || holds.some(Boolean)) {
        progress("Revising weak panels");
        const shots = plan.shots.map((s, i) => {
          const support = edits[i];
          if (holds[i]) s = { ...s, sustained: true };
          if (!support) return s;
          if (support === "sample")
            return { ...s, support, population: [0, plan.shots[i + 1].population![1]] as [number, number] };
          if (support !== "footage") return { ...s, support };
          const { clip, source } = prepareFootage(i, (plan.shots[i + 1]?.at ?? duration) - s.at, "qa");
          return { ...s, support, clip, source: basename(source) };
        });
        let candidate = { ...plan, shots };
        let revision = render(candidate, "revision");
        if (!improves(first.report, revision.report)) {
          review.rejected = [revision.report];
          // Restore only shots with a new local fault. Never retry a mix fault or an identical plan.
          const rescued = restoreRegressions(plan.shots, shots, first.report, revision.report);
          if (rescued) {
            progress("Restoring the weaker shots");
            candidate = { ...plan, shots: rescued };
            revision = render(candidate, "retry");
            if (!improves(first.report, revision.report)) review.rejected.push(revision.report);
          }
        }
        if (improves(first.report, revision.report)) {
          const original = id + "-first";
          writeJson(join(folder, original + ".json"), plan);
          renameSync(first.path, join(folder, original + ".mp4"));
          review.first = original + ".mp4";
          review.original = first.report;
          review.selected = revision.report;
          selected = candidate;
          output = revision.path;
        } else {
          const reason = regressions(first.report, revision.report)[0];
          review.fallback =
            "Kept first cut. " +
            (reason
              ? "At " +
                reason.at.toFixed(1) +
                "s in the revision, " +
                reason.message[0].toLowerCase() +
                reason.message.slice(1)
              : "The revision resolved no additional flags.");
        }
      }
    } catch (error) {
      console.warn("Reel revision failed", error);
      review.fallback = "Kept first cut. Studio could not finish the revision.";
    }
  }
  const covers = { ...draft.covers };
  const coverTime = shots[0].intro ? Math.min(0.8, shots[0].intro.at * 0.6) : Math.min(1, duration / 2);
  const saveCover = (name: string, path: string) => {
    const cover = name.replace(/\.mp4$/, ".jpg");
    ffmpeg(["-ss", String(coverTime), "-i", path, "-frames:v", "1", "-q:v", "2", join(folder, cover)]);
    covers[name] = cover;
  };
  saveCover(id + ".mp4", output);
  if (review.first) saveCover(review.first, join(folder, review.first));
  if (!recording || !draft.faceless) {
    mkdirSync(join(dir, "checks"), { recursive: true });
    ffmpeg([
      "-ss",
      String(coverTime),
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
  const caption = reelCaption(beats);
  const captionPath = join(dir, "caption.txt");
  const freshEdit = !recording || (mode === "footage" && !draft.faceless);
  if (!existsSync(captionPath) || (freshEdit && readFileSync(captionPath, "utf8") === draft.caption))
    writeFileSync(captionPath, caption);
  renameSync(output, join(folder, file));
  writeJson(join(folder, id + ".json"), selected);
  writeJson(join(dir, "reel.json"), {
    ...draft,
    ...(editorial && { edit: {
      opening: selected.shots[0].graphic,
      assets: selected.shots.flatMap(s => [s.insert, s.background].flatMap(item => item ? [item.asset] : [])),
    } }),
    stagedTake: undefined,
    step: undefined,
    ...(mode === "voice" && { voiceFile: basename(input) }),
    music: plan.track,
    covers,
    caption: readFileSync(captionPath, "utf8"),
    [recording ? "takeReview" : "review"]: review,
    [recording ? "camera" : "faceless"]: file,
    duration: frames / 30,
  });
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
