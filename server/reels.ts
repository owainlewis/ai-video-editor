import { z } from "zod";
import { spawn } from "node:child_process";
import { closeSync, createWriteStream, existsSync, mkdirSync, openSync, unlinkSync } from "node:fs";
import { pipeline } from "node:stream/promises";
import { randomUUID } from "node:crypto";
import { join, extname, relative, basename } from "node:path";
import type { IncomingMessage } from "node:http";
import { attachDirections } from "../engine/reel-direction.ts";
import { Brief, ReelInput, scriptBeats, type Draft } from "../engine/reel.ts";
import { splitScripts } from "../engine/reel-art.ts";
import { reelMusic, reelAssets, reelFolders, capturePath, screenSize } from "../media/reel.ts";
import { liveStatus, setStatus, slugFor } from "../media/ingest.ts";
import { probeDuration, readJson, ROOT, writeJson } from "../media/tools.ts";

const VoiceInput = ReelInput.pick({ music: true, musicStart: true, speed: true }).extend({
  brief: Brief,
  step: z.enum(["script", "record", "upload"]).optional(),
  visuals: ReelInput.shape.visuals,
});
const RecordingInput = ReelInput.extend({ script: ReelInput.shape.script.or(z.literal("")) });

const fail = (message: string, code = 400): never => {
  throw Object.assign(new Error(message), { code });
};

function start(dir: string, input?: string, others: string[] = [], voice = false, footage = false) {
  const dirs = [dir, ...others];
  const log = openSync(join(dir, "job.log"), "a");
  try {
    const id = (voice ? "voice-" : input ? "camera-" : "v1-") + randomUUID().slice(0, 8);
    const args = others.length
      ? ["media/reel-batch.ts", ...dirs]
      : [
          "media/reel-worker.ts",
          dir,
          id,
          ...(input ? [input] : []),
          ...(voice ? ["voice"] : footage ? ["footage"] : []),
        ];
    const child = spawn(process.execPath, ["--import", "tsx", ...args], {
      cwd: ROOT,
      detached: true,
      stdio: ["ignore", log, log],
      env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" },
    });
    dirs.forEach((d, i) => setStatus(d, i ? "Queued" : "Starting", { pid: child.pid }));
    child.on("error", (e) => dirs.forEach((d) => setStatus(d, "Failed", { done: true, error: e.message })));
    child.unref();
  } finally {
    closeSync(log);
  }
}

export function startReelFootage(projects: string, slug: string, title: string, input: string, existing: boolean) {
  const dir = join(projects, slug),
    file = join(dir, "reel.json");
  if (existing) {
    if (!existsSync(file)) return fail("Reel not found.", 404);
    if (!liveStatus(dir)?.done) return fail("This reel is still processing.", 409);
  } else {
    mkdirSync(dir);
    writeJson(file, {
      slug,
      title,
      speed: 1.12,
      style: "editorial",
      recordingFirst: true,
      script: "",
    } satisfies Draft);
  }
  try {
    start(dir, input, [], false, true);
  } catch (e) {
    setStatus(dir, "Failed", { done: true, error: "Studio could not start this edit." });
    throw e;
  }
  return { slug };
}

export async function reelRequest(
  projects: string,
  parts: string[],
  req: IncomingMessage,
  url: URL,
  body: () => Promise<unknown>,
) {
  const [, slug, action] = parts;
  if (req.method === "POST" && ((!slug && url.searchParams.get("input") === "voice") || action === "prepare")) {
    const input = VoiceInput.safeParse(await body());
    if (!input.success) return fail("Check the article link, notes and script.");
    const { brief, music, musicStart } = input.data;
    if (music || musicStart) {
      const track = reelMusic(reelFolders().music, music);
      if (track && (musicStart ?? 0) >= probeDuration(track))
        return fail("Music cue starts after the end of the track.");
    }
    const title = (
      brief.prompt.trim() ||
      brief.notes.trim() ||
      brief.article.trim() ||
      brief.url ||
      "Voice recording"
    )
      .split("\n")[0]
      .slice(0, 90);
    const target = slug || slugFor(title + ".txt").replace(/-+$/, "") + "-" + randomUUID().slice(0, 8);
    if (!/^[a-z0-9-]+$/.test(target)) return fail("Invalid reel name.");
    const dir = join(projects, target),
      file = join(dir, "reel.json");
    let voiceFile: string | undefined;
    let stagedTake: Draft["stagedTake"];
    if (slug) {
      if (!existsSync(file)) return fail("Unknown reel", 404);
      const existing = readJson<Draft>(file);
      voiceFile = existing.voiceFile;
      stagedTake = existing.stagedTake;
      if (!existing.voiceFirst || existing.faceless || existing.camera || !liveStatus(dir)?.done)
        return fail("Start a new take to preserve this edit.", 409);
    } else mkdirSync(dir);
    writeJson(file, {
      ...input.data,
      slug: target,
      script: "",
      title,
      style: "editorial",
      voiceFirst: true,
      voiceFile,
      stagedTake,
    });
    const stage = stagedTake
      ? "Ready to edit"
      : input.data.step === "upload"
        ? "Upload footage"
        : input.data.step === "script"
          ? "Script"
          : "Ready to record";
    setStatus(dir, stage, { done: true });
    return { slug: target };
  }
  if (!slug && req.method === "POST") {
    const data = await body();
    const recordingFirst = url.searchParams.get("input") === "camera";
    const scripts =
      data && typeof data === "object" && "script" in data && typeof data.script === "string"
        ? splitScripts(data.script)
        : [];
    if (
      recordingFirst &&
      data &&
      typeof data === "object" &&
      "script" in data &&
      typeof data.script === "string" &&
      !data.script.trim()
    )
      scripts.push("");
    if (recordingFirst && scripts.length !== 1) return fail("Use one script per recording.");
    if (!scripts.length || scripts.length > 10) return fail("Enter between one and ten scripts.");
    let checkedMusic = false;
    const drafts = scripts.map((script) => {
      const parsed = (recordingFirst ? RecordingInput : ReelInput).safeParse({ ...(data as object), script });
      if (!parsed.success) return fail(parsed.error.issues[0].message);
      try {
        if (!checkedMusic && (parsed.data.music || parsed.data.musicStart)) {
          const track = reelMusic(reelFolders().music, parsed.data.music);
          if (track && (parsed.data.musicStart ?? 0) >= probeDuration(track))
            throw new Error("Music cue starts after the end of the track.");
          checkedMusic = true;
        }
        if (!script && parsed.data.visuals?.length) return fail("Include a script to place visuals.");
        const beats = script ? scriptBeats(script) : [];
        attachDirections(beats, parsed.data.visuals);
        for (const beat of beats) if (beat.capture) screenSize(capturePath(reelFolders().broll, beat.capture));
        const title = beats[0]?.text.slice(0, 90) || "New recording";
        const slug = slugFor(title + ".txt").replace(/-+$/, "") + "-" + randomUUID().slice(0, 8);
        return { ...parsed.data, ...(recordingFirst ? { recordingFirst } : {}), style: "editorial", title, slug };
      } catch (e) {
        return fail((e as Error).message);
      }
    });
    const dirs = drafts.map((d) => {
      const dir = join(projects, d.slug);
      mkdirSync(dir);
      writeJson(join(dir, "reel.json"), d);
      return dir;
    });
    if (recordingFirst) setStatus(dirs[0], "Awaiting A-roll", { done: true });
    else start(dirs[0], undefined, dirs.slice(1));
    return drafts.length === 1 ? { slug: drafts[0].slug } : { slugs: drafts.map((d) => d.slug) };
  }
  if (slug === "music" && req.method === "GET") {
    const { music } = reelFolders();
    return reelAssets(music).map((path) => relative(music, path));
  }
  if (slug === "folder" && req.method === "POST") {
    if (!["music", "broll", "sfx"].includes(action)) return fail("Unknown folder");
    const folders = reelFolders();
    const folder = folders[action as keyof typeof folders];
    await new Promise<void>((resolve, reject) => {
      const child = spawn(process.platform === "darwin" ? "open" : "xdg-open", [folder]);
      child.on("error", reject);
      child.on("close", (code) => (code === 0 ? resolve() : reject(new Error("Could not open " + folder))));
    });
    return { ok: true };
  }
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) return fail("Unknown reel", 404);
  const dir = join(projects, slug);
  const file = join(dir, "reel.json");
  if (!existsSync(file)) return fail("Unknown reel", 404);
  const draft = readJson<Draft>(file);
  const status = liveStatus(dir);
  if (req.method === "GET" && !action) {
    let sourceUrl: string | undefined;
    if (draft.faceless && /^[-a-z0-9_]+\.mp4$/i.test(draft.faceless)) {
      try {
        const plan = readJson<{ shots: { sequence?: { source?: { url?: string } } }[] }>(
          join(dir, "renders", draft.faceless.replace(/\.mp4$/, ".json")),
        );
        sourceUrl = plan.shots
          .map((s) => s.sequence?.source?.url)
          .find((link) => link && /^https:\/\//.test(link));
      } catch {
        /* Older drafts may not have an archived plan. */
      }
    }
    return { ...draft, status, sourceUrl };
  }
  if (action === "retry-voice" && req.method === "POST") {
    if (
      !draft.voiceFirst ||
      !draft.voiceFile ||
      !/^[0-9a-f-]+\.(webm|ogg|mp3|mp4|wav|m4a)$/.test(draft.voiceFile) ||
      draft.faceless ||
      draft.camera ||
      !status?.done
    )
      return fail("No saved voice take to retry.", 409);
    const source = join(dir, "workspace", draft.voiceFile);
    if (!existsSync(source)) return fail("The original take is missing.", 404);
    start(dir, source, [], true);
    return { slug };
  }
  // Uploading a take and starting a cut are separate actions in the UI.
  // Match the reviewed filename so a stale tab cannot edit a newer upload.
  if (action === "edit" && req.method === "POST") {
    const take = draft.stagedTake;
    if (
      !status?.done ||
      !take ||
      !/^[a-f0-9-]+\.(mov|mp4|m4v|webm|mkv|m4a|wav|mp3|ogg)$/.test(take.file) ||
      take.file !== url.searchParams.get("file")
    )
      return fail("This take has changed. Reopen the reel before editing.", 409);
    const source = join(dir, "workspace", take.file);
    if (!existsSync(source)) return fail("Upload your take again. The file is missing.", 404);
    start(dir, source, [], take.kind === "voice");
    return { slug };
  }
  const stage = url.searchParams.get("stage") === "1";
  const voice = action === "voice";
  if (req.method !== "POST" || (!voice && action !== "camera")) return fail("Unknown action", 404);
  if (
    (voice
      ? !draft.voiceFirst || draft.faceless || draft.camera
      : !draft.faceless && !draft.recordingFirst && !draft.camera && !(stage && draft.voiceFirst)) ||
    (status && !status.done)
  )
    return fail("Wait for the current cut to finish.", 409);
  const ext = extname(url.searchParams.get("name") ?? "").toLowerCase();
  if (voice && ![".webm", ".m4a", ".mp4", ".wav", ".ogg", ".mp3"].includes(ext))
    return fail("Choose an audio file.");
  if (!voice && ![".mp4", ".mov", ".webm", ".m4v", ".mkv"].includes(ext)) return fail("Choose a video file.");
  mkdirSync(join(dir, "workspace"), { recursive: true });
  const path = join(dir, "workspace", randomUUID() + ext);
  setStatus(dir, voice ? "Importing voice" : "Importing A-roll");
  try {
    await pipeline(req, createWriteStream(path, { flags: "wx" }));
    if (stage) {
      const stagedTake = {
        kind: voice ? "voice" : "camera",
        file: basename(path),
        name: basename(url.searchParams.get("name")!).slice(0, 255),
      };
      writeJson(file, { ...draft, step: "upload", stagedTake });
      setStatus(dir, "Ready to edit", { done: true });
      return { slug, path: stagedTake.file };
    }
    if (voice) writeJson(file, { ...draft, voiceFile: basename(path) });
  } catch (e) {
    setStatus(dir, "Failed", { done: true, error: "The upload did not finish." });
    if (existsSync(path)) unlinkSync(path);
    throw e;
  }
  try {
    start(dir, path, [], voice);
  } catch (error) {
    setStatus(dir, "Failed", { done: true, error: "Studio could not start the edit. Your recording is saved." });
    throw error;
  }
  return { slug };
}
