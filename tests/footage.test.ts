import { describe, it, expect, vi } from "vitest";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { channelFolder, editFootage, footageList, footagePath } from "../server/footage.ts";
import { startServer } from "../server/index.ts";
import { paceRecording } from "../engine/reel-pacing.ts";
import { scriptBeats } from "../engine/reel.ts";
import { pixels, inspectFrames } from "../engine/reel-qa.ts";

describe("local footage", () => {
  it("keeps same-named uploads separate and previews the selected bytes", async () => {
    const root = mkdtempSync(join(tmpdir(), "studio-uploads-"));
    const videoDir = join(root, "Video");
    const server = await startServer(0, { projects: join(root, "projects"), videoDir });
    try {
      const api = server.url + "/api/footage/";
      const upload = async (body: string) => {
        const response = await fetch(api + "instagram?name=Clip%20%231.MOV", { method: "POST", body });
        expect(response.status).toBe(200);
        return (await response.json()).path as string;
      };
      const [a, b] = await Promise.all([upload("first"), upload("second")]);
      expect(a).not.toBe(b);
      const dir = join(videoDir, "instagram");
      expect(readFileSync(join(dir, a), "utf8")).toBe("first");
      expect(readFileSync(join(dir, b), "utf8")).toBe("second");
      expect((await (await fetch(api + "youtube")).json()).files).toEqual([]);
      expect((await (await fetch(api + "instagram")).json()).files).toHaveLength(2);
      const preview = await fetch(api + "instagram/media/" + a.split("/").map(encodeURIComponent).join("/"), {
        headers: { range: "bytes=1-3" },
      });
      expect(preview.status).toBe(206);
      expect(await preview.text()).toBe("irs");
      expect((await fetch(api + "instagram?name=..%2Fa.mp4", { method: "POST", body: "video" })).status).toBe(400);
      expect((await fetch(api + "instagram?name=empty.mp4", { method: "POST", body: "" })).status).toBe(400);
      expect(footageList(dir)).toHaveLength(2);
    } finally {
      await server.close();
      rmSync(root, { recursive: true, force: true });
    }
  }, 20000);
  it("uses an existing finished cut without copying or following links", () => {
    const root = mkdtempSync(join(tmpdir(), "studio-folder-"));
    try {
      const dir = channelFolder(root, "youtube"),
        projects = join(root, "projects");
      mkdirSync(projects);
      const path = join(dir, "cut.mp4");
      writeFileSync(path, "original");
      symlinkSync(path, join(dir, "link.mp4"));
      symlinkSync(root, join(dir, "outside"));
      expect(() => channelFolder(root, "other")).toThrow();
      for (const name of ["../cut.mp4", "link.mp4", "outside/cut.mp4", "secret.md", "a/b/c.mp4"])
        expect(() => footagePath(dir, name)).toThrow();
      expect(footageList(dir).map((f) => f.path)).toEqual(["cut.mp4"]);
      const job = vi.fn();
      const result = editFootage(projects, dir, "youtube", { path: "cut.mp4", title: "A title" }, job);
      expect(result.slug).toBe("a-title");
      expect(job).toHaveBeenCalledWith("a-title", [
        "ingest",
        path,
        "--slug",
        "a-title",
        "--canvas",
        "youtube",
        "--graphics-only",
        "--title",
        "A title",
      ]);
      expect(editFootage(projects, dir, "youtube", { path: "cut.mp4", title: "Gallery" }, job).slug).toBe("gallery-video");
      expect(readFileSync(path, "utf8")).toBe("original");
    } finally {
      rmSync(root, { force: true, recursive: true });
    }
  });
});
describe("camera edit timing", () => {
  const line = "Open the file and check the result.";
  const words = line.split(" ").map((text, i) => ({ text, start: i * 0.46 }));
  it("cuts at speech boundaries and keeps the transcript intact", () => {
    const { beats, starts } = paceRecording(scriptBeats(line), [0], words, 3.2);
    expect(beats.map((b) => b.text).join(" ")).toBe(line);
    expect(starts.length).toBe(2);
    expect(words.map((w) => w.start)).toContain(starts[1]);
    expect(starts[1]).toBeGreaterThan(1);
    expect(starts[1]).toBeLessThan(2);
  });
  it("protects manually directed shots and never guesses a time", () => {
    const beat = scriptBeats(line);
    expect(paceRecording(beat, [0], [], 3.2).starts).toEqual([0]);
    expect(paceRecording([{ ...beat[0], capture: "clip.mp4" }], [0], words, 3.2).starts).toEqual([0]);
  });
  it("flags two seconds of still picture even with moving captions", () => {
    const frames = new Uint8Array(pixels * 10);
    for (let i = 0; i < 10; i++) frames.fill(i * 20, i * pixels + 135 * 108, i * pixels + 135 * 132);
    expect(inspectFrames(frames, 2.5).some((i) => i.code === "hold")).toBe(true);
  });
});
