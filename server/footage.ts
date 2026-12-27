import { spawn } from "node:child_process";
import {
  createWriteStream,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  renameSync,
  unlinkSync,
  rmdirSync,
} from "node:fs";
import { homedir } from "node:os";
import { basename, extname, join, resolve } from "node:path";
import { pipeline } from "node:stream/promises";
import type { IncomingMessage } from "node:http";
import { slugFor, setStatus } from "../media/ingest.ts";
import { startReelFootage } from "./reels.ts";

export const footageRoot = () => resolve(process.env.STUDIO_VIDEO_DIR || join(homedir(), "Video"));
const fail = (message: string, code = 400): never => {
  throw Object.assign(new Error(message), { code });
};
const video = (name: string) => /\.(mp4|mov|m4v|mkv|webm)$/i.test(name);
const safe = (part: string) => !!part && !part.startsWith(".") && !/[\\/\x00-\x1f]/.test(part);
const stat = (file: string) => lstatSync(file, { throwIfNoEntry: false });

export function channelFolder(root: string, channel: string) {
  if (channel !== "youtube" && channel !== "instagram") return fail("Unknown format.");
  const dir = join(root, channel);
  mkdirSync(dir, { recursive: true });
  if (!stat(dir)?.isDirectory()) return fail("Choose a local footage folder.");
  return dir;
}
// Only regular videos directly in the format folder or one project folder below it.
export function footagePath(dir: string, id: string) {
  const parts = id.split("/");
  if (parts.length > 2 || !parts.every(safe) || !video(id)) return fail("Choose a video from this folder.");
  if (parts.length === 2 && !stat(join(dir, parts[0]))?.isDirectory()) return fail("Missing footage folder.", 404);
  const file = join(dir, ...parts);
  if (!stat(file)?.isFile()) return fail("Video no longer available. Refresh the folder.", 404);
  return file;
}
export function footageList(dir: string) {
  const files: { path: string; size: number; modified: number }[] = [];
  function scan(folder: string, prefix: string) {
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      if (!safe(entry.name)) continue;
      const file = join(folder, entry.name);
      if (entry.isDirectory() && !prefix) {
        scan(file, entry.name + "/");
        continue;
      }
      if (!entry.isFile() || !video(entry.name)) continue;
      const info = stat(file);
      if (info?.isFile()) files.push({ path: prefix + entry.name, size: info.size, modified: info.mtimeMs });
    }
  }
  scan(dir, "");
  return files.sort((a, b) => b.modified - a.modified);
}
export async function saveFootage(dir: string, name: string, req: IncomingMessage) {
  if (!safe(name) || !video(name)) return fail("Choose an MP4, MOV, M4V, MKV or WebM video.");
  const base = slugFor(name);
  let folder = base;
  for (let n = 2; ; n++) {
    try {
      mkdirSync(join(dir, folder));
      break;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== "EEXIST") throw e;
      folder = base + "-" + n;
    }
  }
  const dest = join(dir, folder);
  const temp = join(dest, ".upload");
  try {
    await pipeline(req, createWriteStream(temp, { flags: "wx" }));
    if (!stat(temp)?.size) return fail("The selected video is empty.");
    renameSync(temp, join(dest, name));
    return { path: folder + "/" + name };
  } catch (error) {
    try {
      unlinkSync(temp);
      rmdirSync(dest);
    } catch {
      /* Keep any other files added during upload. */
    }
    throw error;
  }
}
export async function openFootage(dir: string) {
  await new Promise<void>((ok, reject) => {
    const child = spawn(
      process.platform === "darwin" ? "open" : process.platform === "win32" ? "explorer" : "xdg-open",
      [dir],
    );
    child.on("error", reject);
    child.on("close", (code) => (code === 0 ? ok() : reject(new Error("Unable to open the footage folder."))));
  });
  return { ok: true };
}

export function editFootage(
  projects: string,
  dir: string,
  channel: string,
  data: Record<string, unknown>,
  job: (slug: string, args: string[]) => void,
) {
  if (typeof data.path !== "string") return fail("Choose a video.");
  const file = footagePath(dir, data.path);
  const title = ((typeof data.title === "string" && data.title.trim()) || basename(file, extname(file))).slice(
    0,
    150,
  );
  const label = slugFor(title);
  const base = ["music", "folder", "gallery"].includes(label) ? label + "-video" : label;
  if (data.slug !== undefined) {
    if (channel !== "instagram" || typeof data.slug !== "string" || !/^[a-z0-9-]+$/.test(data.slug))
      return fail("Invalid project.");
    return startReelFootage(projects, data.slug, title, file, true);
  }
  let slug = base;
  for (let i = 2; existsSync(join(projects, slug)); i++) slug = base + "-" + i;
  if (channel === "instagram") return startReelFootage(projects, slug, title, file, false);
  const project = join(projects, slug);
  mkdirSync(project);
  setStatus(project, "Importing video");
  job(slug, ["ingest", file, "--slug", slug, "--canvas", "youtube", "--graphics-only", "--title", title]);
  return { slug };
}
