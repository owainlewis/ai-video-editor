import { z } from "zod";
import { spawn } from "node:child_process";
import { closeSync, createWriteStream, existsSync, mkdirSync, openSync, unlinkSync } from "node:fs";
import { pipeline } from "node:stream/promises";
import { randomUUID } from "node:crypto";
import { join, extname, relative } from "node:path";
import type { IncomingMessage } from "node:http";
import { attachDirections } from "../engine/reel-direction.ts";
import { ReelInput, scriptBeats, type Draft } from "../engine/reel.ts";
import { splitScripts } from "../engine/reel-art.ts";
import { reelMusic, reelAssets, reelFolders, capturePath, screenSize } from "../media/reel.ts";
import { liveStatus, setStatus, slugFor } from "../media/ingest.ts";
import { probeDuration, readJson, ROOT, writeJson } from "../media/tools.ts";

const RecordingInput = ReelInput.extend({ script: ReelInput.shape.script.or(z.literal("")) });

const fail = (message: string, code = 400): never => {
  throw Object.assign(new Error(message), { code });
};

function start(dir: string, camera?: string, others: string[] = []) {
  const dirs = [dir, ...others];
  const log = openSync(join(dir, "job.log"), "a");
  try {
    const id = (camera ? "camera-" : "v1-") + randomUUID().slice(0, 8);
    const args = others.length
      ? ["media/reel-batch.ts", ...dirs]
      : ["media/reel-worker.ts", dir, id, ...(camera ? [camera] : [])];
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

export async function reelRequest(
  projects: string,
  parts: string[],
  req: IncomingMessage,
  url: URL,
  body: () => Promise<unknown>,
) {
  const [, slug, action] = parts;
  if (!slug && req.method === "POST") {
    const data = await body();
    const recordingFirst = url.searchParams.get("input") === "camera";
    const scripts =
      data && typeof data === "object" && "script" in data && typeof data.script === "string"
        ? splitScripts(data.script)
        : [];
    if (recordingFirst && data && typeof data === "object" && "script" in data &&
        typeof data.script === "string" && !data.script.trim()) scripts.push("");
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
  if (req.method === "GET" && !action) return { ...draft, status };
  if (req.method !== "POST" || action !== "camera") return fail("Unknown action", 404);
  if ((!draft.faceless && !draft.recordingFirst) || (status && !status.done)) return fail("Wait for the current cut to finish.", 409);
  const ext = extname(url.searchParams.get("name") ?? "").toLowerCase();
  if (![".mp4", ".mov", ".webm", ".m4v", ".mkv"].includes(ext)) return fail("Choose a video file.");
  mkdirSync(join(dir, "workspace"), { recursive: true });
  const path = join(dir, "workspace", randomUUID() + ext);
  setStatus(dir, "Importing A-roll");
  try {
    await pipeline(req, createWriteStream(path, { flags: "wx" }));
    start(dir, path);
  } catch (e) {
    setStatus(dir, "Failed", { done: true, error: "The upload did not finish." });
    if (existsSync(path)) unlinkSync(path);
    throw e;
  }
  return { slug };
}
