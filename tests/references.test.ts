import { afterEach, beforeEach, describe, it, expect } from "vitest";
import { mkdtempSync, rmSync, readdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import type { IncomingMessage } from "node:http";
import { execFileSync } from "node:child_process";
import { referenceRequest, referenceFile, references } from "../server/references.ts";
import { referenceInput } from "../engine/references.ts";

describe("local reference board", () => {
  let root: string;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "studio-references-"));
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));
  const call = (method: string, body: unknown = {}, id?: string) =>
    referenceRequest(
      root,
      id ? ["references", id] : ["references"],
      { method } as IncomingMessage,
      new URL("http://localhost"),
      async () => body,
    );
  const upload = (file: string, bytes: Buffer) => {
    const req = Object.assign(Readable.from([bytes]), { method: "POST" }) as IncomingMessage;
    return referenceRequest(
      root,
      ["references", "media"],
      req,
      new URL("http://localhost?title=Example&name=" + file),
      async () => ({}),
    );
  };
  it("starts empty, saves selected cards and links, updates a note and removes only the chosen item", async () => {
    expect(references(root)).toEqual([]);
    const [link] = await call("POST", { kind: "link", title: "Creator", url: "https://example.org/" });
    const card = { kind: "component", title: "Shell", canvas: "reel", card: "blueprint.t1.cli", longest: true };
    const [r] = await call("POST", card);
    await call("PUT", { ...card, note: "Keep the pause." }, r.id);
    expect(references(root)[0]).toMatchObject({ ...card, note: "Keep the pause." });
    expect(await call("DELETE", {}, link.id)).toHaveLength(1);
    await expect(call("POST", { ...card, card: "unknown" })).rejects.toMatchObject({ code: 400 });
    await expect(call("POST", { kind: "link", url: "javascript:void(0)", title: "Bad" })).rejects.toMatchObject({
      code: 400,
    });
  });
  it("only serves registered media and keeps the uploaded bytes unchanged", async () => {
    const bytes = execFileSync("ffmpeg", [
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=red:s=120x80:d=1",
      "-c:v",
      "libx264",
      "-movflags",
      "frag_keyframe+empty_moov",
      "-f",
      "mp4",
      "pipe:1",
    ]);
    const [source] = await upload("speaker.mp4", bytes);
    if (source.kind !== "video") throw new Error("expected video");
    expect(source.wide).toBe(true);
    expect(referenceFile(root, "index.json")).toBe(false);
    expect(referenceFile(root, "../clip.mp4")).toBe(false);
    expect(referenceFile(root, source.file)).toBe(true);
    expect(readFileSync(join(root, source.file))).toEqual(bytes);
    const { id, ...clone } = source;
    await expect(call("POST", clone)).rejects.toMatchObject({ code: 400 });
    await expect(call("PUT", { ...clone, file: "../bad.mp4" }, id)).rejects.toMatchObject({ code: 400 });
    const still = execFileSync("ffmpeg", [
      "-v",
      "error",
      "-f",
      "lavfi",
      "-i",
      "color=black:s=200x150",
      "-frames:v",
      "1",
      "-c:v",
      "png",
      "-f",
      "image2pipe",
      "pipe:1",
    ]);
    const [image] = await upload("docs.png", still);
    const graphic = {
      kind: "branches",
      title: "Rules",
      lines: ["main", "feature"],
      reveal: 0.2,
      then: { at: 0.6, image: image.id },
    };
    const split = { kind: "split", title: "A decision", start: 0, end: 0.8, speaker: id, graphic };
    const [clip] = await call("POST", split);
    expect(clip).toMatchObject(split);
    for (const dep of [image.id, id]) await expect(call("DELETE", {}, dep)).rejects.toMatchObject({ code: 409 });
    for (const patch of [
      { start: 1 },
      { end: 2 },
      { speaker: image.id },
      { graphic: { ...graphic, reveal: 0.7 } },
      { graphic: { ...graphic, then: { image: id, at: 0.6 } } },
    ]) {
      await expect(call("PUT", { ...split, ...patch }, clip.id)).rejects.toMatchObject({ code: 400 });
    }
    await call("DELETE", {}, clip.id);
    await call("DELETE", {}, id);
    expect(referenceFile(root, source.file)).toBe(false);
    expect(readFileSync(join(root, source.file))).toEqual(bytes);
  });
  it("discards failed uploads and rejects invalid ranges", async () => {
    await expect(upload("bad.mp4", Buffer.from("bad"))).rejects.toMatchObject({ code: 400 });
    expect(readdirSync(root)).toEqual([]);
    const data = {
      kind: "split",
      title: "Test",
      speaker: "00dbd25e-fdb7-4b42-807c-b63a4e747c10",
      start: 3,
      end: 6,
      graphic: { kind: "branches", title: "Rules", lines: ["a", "b"], reveal: 3 },
    };
    expect(referenceInput.safeParse(data).success).toBe(false);
  });
});
