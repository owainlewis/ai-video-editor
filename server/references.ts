import { randomUUID } from "node:crypto";
import { createWriteStream, existsSync, lstatSync, mkdirSync, rmSync } from "node:fs";
import type { IncomingMessage } from "node:http";
import { extname, join } from "node:path";
import { pipeline } from "node:stream/promises";
import { z } from "zod";
import { referenceInput, type Reference, type ReferenceInput } from "../engine/references.ts";
import { envValue, expandHome, run, readJson, writeJson } from "../media/tools.ts";
import { effectList } from "../effects/preview.ts";

export function referenceRoot() {
  return join(expandHome(envValue("STUDIO_REEL_LIBRARY") || "~/YouTube/Studio"), "references");
}

function fail(message: string, code = 400): never {
  throw Object.assign(new Error(message), { code });
}
const record = z.object({ id: z.string().uuid(), entry: referenceInput });
type Board = { id: string; entry: ReferenceInput }[];
function list(root: string): Board {
  const path = join(root, "index.json");
  if (!existsSync(path)) return [];
  return z.array(record).parse(readJson(path));
}
export function references(root: string): Reference[] {
  return list(root).map(({ id, entry }) => ({ ...entry, id }));
}

export function referenceFile(root: string, file: string) {
  if (!references(root).some((r) => (r.kind === "video" || r.kind === "image") && r.file === file)) return false;
  return !!lstatSync(join(root, file), { throwIfNoEntry: false })?.isFile();
}

function validate(entry: ReferenceInput, board: Board) {
  if (entry.kind === "component" && !effectList(entry.canvas, { cards: [entry.card], removed: [] }).length)
    fail("Unknown component.");
  if (entry.kind === "split") {
    const speaker = board.find((r) => r.id === entry.speaker)?.entry;
    if (speaker?.kind !== "video" || entry.end > speaker.duration) fail("Select a range inside the source video.");
    const art = entry.graphic;
    const image = art.kind === "capture" ? art.image : art.then?.image;
    if (image && !board.some((r) => r.id === image && r.entry.kind === "image")) fail("Choose a saved screenshot.");
  }
}

function save(root: string, input: unknown, id?: string, upload = false) {
  const parsed = referenceInput.safeParse(input);
  if (!parsed.success) fail(parsed.error.issues[0].message);
  const entry = parsed.data;
  const board = list(root);
  const old = board.find((r) => r.id === id);
  if (id && !old) fail("Reference missing.", 404);
  if (old && old.entry.kind !== entry.kind) fail("The reference type cannot change.");
  if (!upload && (entry.kind === "video" || entry.kind === "image")) {
    if (
      !old ||
      !(old.entry.kind === "video" || old.entry.kind === "image") ||
      old.entry.file !== entry.file ||
      old.entry.duration !== entry.duration
    )
      fail("Upload a file to add media.");
  }
  validate(entry, board);
  if (old) old.entry = entry;
  else board.unshift({ id: randomUUID(), entry });
  writeJson(join(root, "index.json"), board);
  return references(root);
}

async function uploadMedia(root: string, req: IncomingMessage, url: URL) {
  const ext = extname(url.searchParams.get("name") ?? "").toLowerCase();
  if (!/^\.(mp4|webm|mov|jpg|jpeg|png|webp)$/.test(ext)) fail("Choose a video or still image.");
  const kind = /^\.(mp4|webm|mov)$/.test(ext) ? "video" : "image";
  const file = randomUUID() + ext;
  mkdirSync(root, { recursive: true });
  const path = join(root, file);
  try {
    await pipeline(req, createWriteStream(path, { flags: "wx" }));
    let duration = 0,
      wide = false;
    try {
      const meta = JSON.parse(
        run("ffprobe", [
          "-v",
          "error",
          "-protocol_whitelist",
          "file",
          "-select_streams",
          "v:0",
          "-show_entries",
          "stream=width,height:stream_side_data=rotation:format=duration",
          "-of",
          "json",
          path,
        ]).stdout,
      );
      const video = meta.streams[0];
      if (!(video?.width > 0 && video.height > 0)) throw new Error();
      const rotated = video.side_data_list?.some((x: { rotation?: number }) => Math.abs(x.rotation ?? 0) % 180 === 90);
      wide = rotated ? video.height >= video.width : video.width >= video.height;
      if (kind === "video") {
        duration = Number(meta.format.duration);
        if (!Number.isFinite(duration) || duration <= 0) throw new Error();
      }
    } catch {
      fail("Studio couldn't read this file. Try an H.264 MP4 or PNG.");
    }
    return save(
      root,
      {
        title: url.searchParams.get("title"),
        note: url.searchParams.get("note") ?? "",
        kind,
        file,
        wide,
        duration,
        end: duration,
      },
      undefined,
      true,
    );
  } catch (error) {
    rmSync(path, { force: true });
    throw error;
  }
}

export async function referenceRequest(
  root: string,
  parts: string[],
  req: IncomingMessage,
  url: URL,
  body: () => Promise<unknown>,
) {
  const [, id] = parts;
  if (parts.length > 2) fail("Unknown request.", 404);
  if (!id && req.method === "GET") return references(root);
  if (id === "media" && req.method === "POST") return uploadMedia(root, req, url);
  if ((!id && req.method === "POST") || (id && req.method === "PUT")) return save(root, await body(), id);
  if (id && req.method === "DELETE") {
    const board = list(root);
    if (
      board.some(
        ({ entry: e }) =>
          e.kind === "split" &&
          (e.speaker === id || (e.graphic.kind === "capture" ? e.graphic.image : e.graphic.then?.image) === id),
      )
    )
      fail("Remove the split using this source first.", 409);
    if (!board.some((r) => r.id === id)) fail("Reference missing.", 404);
    // Removing a card never deletes footage, including the local library copy.
    writeJson(
      join(root, "index.json"),
      board.filter((r) => r.id !== id),
    );
    return references(root);
  }
  fail("Unknown request.", 405);
}
