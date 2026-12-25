import { spawn } from "node:child_process";
import { closeSync, createWriteStream, existsSync, mkdirSync, openSync, unlinkSync } from "node:fs";
import { pipeline } from "node:stream/promises";
import { randomUUID } from "node:crypto";
import { join, extname } from "node:path";
import type { IncomingMessage } from "node:http";
import { ReelInput, scriptBeats, type Draft } from "../engine/reel.ts";
import { reelFolders } from "../media/reel.ts";
import { liveStatus, setStatus, slugFor } from "../media/ingest.ts";
import { readJson, ROOT, writeJson } from "../media/tools.ts";

const fail = (message: string, code = 400): never => {
  throw Object.assign(new Error(message), { code });
};

function start(dir: string, camera?: string) {
  const log = openSync(join(dir, "job.log"), "a");
  try {
    const id = (camera ? "camera-" : "v1-") + randomUUID().slice(0, 8);
    const child = spawn(process.execPath, ["--import", "tsx", "media/reel-worker.ts", dir, id, ...(camera ? [camera] : [])], {
      cwd: ROOT,
      detached: true,
      stdio: ["ignore", log, log],
      env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" },
    });
    setStatus(dir, "Starting", { pid: child.pid });
    child.on("error", (e) => setStatus(dir, "Failed", { done: true, error: e.message }));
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
    const parsed = ReelInput.safeParse(await body());
    if (!parsed.success) return fail(parsed.error.issues[0].message);
    try {
      scriptBeats(parsed.data.script);
    } catch (e) {
      return fail((e as Error).message);
    }
    const title = parsed.data.script.replaceAll("**", "").split(/\n/)[0].slice(0, 90).trim();
    const name = slugFor(title + ".txt").replace(/-+$/, "") + "-" + randomUUID().slice(0, 8);
    const dir = join(projects, name);
    mkdirSync(dir);
    writeJson(join(dir, "reel.json"), { ...parsed.data, title, slug: name });
    start(dir);
    return { slug: name };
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
  if (!draft.faceless || (status && !status.done)) return fail("Wait for the current cut to finish.", 409);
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
