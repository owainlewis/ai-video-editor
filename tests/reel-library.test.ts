import { it, expect, describe } from "vitest";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import type { IncomingMessage } from "node:http";
import { Readable } from "node:stream";
import { recordingScript, type Draft, scriptBeats } from "../engine/reel.ts";
import { type Source, sourcePlan } from "../engine/reel-sources.ts";
import { examples } from "../engine/reel-examples.ts";
import { openingCheck, talkingPoints } from "../engine/reel-brief.ts";
import { reviewClip, shelf, validSource } from "../server/reel-library.ts";
import { readFeedback } from "../media/reel-feedback.ts";
import { reelRequest } from "../server/reels.ts";
import { readSources } from "../media/reel-director.ts";

const filmed: Source = {
  file: "one.mp4",
  topic: ["Build status"],
  tags: ["open logs"],
  kind: "take",
  credit: "Local",
  title: "Build",
  angle: "camera.mp4",
  result: "done.png",
};
const guide: Source = {
  ...filmed,
  file: "guide.png",
  kind: "page",
  title: "Guide",
  angle: undefined,
  result: undefined,
};
const items: Source[] = [
  filmed,
  guide,
  ...["camera.mp4", "done.png"].map((file): Source => ({ ...guide, file, kind: "support" })),
];
const beats = scriptBeats("Build status. Open logs.");
describe("Library decisions", () => {
  it("reopens the saved cut, changes the next eligible decision, and clears it without editing the original", () => {
    const root = mkdtempSync(join(tmpdir(), "studio-library-"));
    try {
      const project = join(root, "projects", "reel-one"),
        renders = join(project, "renders"),
        broll = join(root, "b-roll"),
        dir = join(broll, "captures", "sources");
      mkdirSync(dir, { recursive: true });
      mkdirSync(renders, { recursive: true });
      for (const source of items) {
        writeFileSync(join(dir, source.file), "clip");
        writeFileSync(join(dir, source.file + ".json"), JSON.stringify(source));
      }
      writeFileSync(join(project, "reel.json"), JSON.stringify({ faceless: "current.mp4" }));
      writeFileSync(join(renders, "current.mp4"), "movie");
      const path = join(renders, "current.json"),
        original = JSON.stringify({
          frames: 180,
          shots: [
            { at: 0, text: "Build status.", example: { view: "focus" } },
            { at: 2, text: "Open logs.", sequence: { source: filmed } },
          ],
        });
      writeFileSync(path, original);
      const projects = join(root, "projects"),
        data = shelf(projects, broll);
      expect(data.scenes).toMatchObject([{ start: 2, end: 6, key: "scene:one.mp4" }]);
      expect(data.components.map((c) => c.key)).toEqual(["component:triple", "component:focus"]);
      expect(data.footage).toHaveLength(4);
      expect(validSource(broll, "../one.mp4")).toBe(false);
      expect(validSource(broll, "camera.mp4")).toBe(true);
      const choose = () =>
        sourcePlan(beats, readSources(broll), new Map(), readFeedback(broll))[1].sequence?.source;
      const rate = (key: string, rating: string | null) => reviewClip(projects, broll, { key, rating });
      expect(choose()?.file).toBe("one.mp4");
      rate("footage:guide.png", "keep");
      expect(choose()?.file).toBe("guide.png");
      rate("footage:guide.png", null);
      rate("scene:one.mp4", "improve");
      expect(choose()?.file).toBe("guide.png");
      rate("scene:one.mp4", "keep");
      rate("footage:camera.mp4", "retire");
      expect(choose()?.angle).toBeUndefined();
      expect(choose()?.result).toBe("done.png");
      rate("footage:camera.mp4", null);
      rate("component:triple", "retire");
      expect(choose()?.angle).toBeUndefined();
      expect(choose()?.result).toBe("done.png");
      rate("component:triple", null);
      rate("footage:one.mp4", "retire");
      expect(choose()?.file).toBe("guide.png");
      rate("footage:one.mp4", null);
      expect(choose()?.angle).toBe("camera.mp4");
      rate("scene:one.mp4", "retire");
      expect(choose()?.file).toBe("guide.png");
      rate("scene:one.mp4", null);
      expect(readFeedback(broll)).toEqual({});
      expect(readFileSync(path, "utf8")).toBe(original);
      expect(() => rate("scene:bogus.mp4", "keep")).toThrow();
      expect(() => rate("component:focus", "other")).toThrow();
      writeFileSync(join(project, "reel.json"), JSON.stringify({ camera: "current.mp4" }));
      writeFileSync(
        path,
        JSON.stringify({
          frames: 90,
          shots: [
            {
              at: 0,
              text: "Open logs.",
              sequence: { source: { ...filmed, angle: undefined, result: undefined } },
            },
          ],
        }),
      );
      expect(shelf(projects, broll).components[0].key).toBe("component:split");
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
  it("retains safety checks and explicit direction ahead of votes", () => {
    for (const text of [
      "Build status. Do not open logs.",
      "Wrong subject. Open logs.",
      "Build status. Open history.",
    ]) {
      expect(sourcePlan(scriptBeats(text), items, new Map(), { "scene:one.mp4": "keep" })[1]).toEqual({});
    }
    expect(sourcePlan(beats, items, new Map([[1, true]]), { "component:triple": "keep" })[1]).toEqual({});
    const solo = sourcePlan(beats, items, new Map(), { "component:triple": "retire" })[1].sequence?.source;
    expect(solo?.angle).toBeUndefined();
    expect(solo?.result).toBe("done.png");
  });
  it("checks the actual A-roll layout even without a stock angle", () => {
    const take = { ...filmed, angle: undefined };
    const run = (sources: Source[], key: string) =>
      sourcePlan(beats, sources, new Map(), { ["component:" + key]: "retire" }, true)[1].sequence?.source;
    expect(run([take], "split")).toBeUndefined();
    expect(run([take, ...items.slice(2)], "triple")).toBeUndefined();
    expect(run(items, "pair")).toMatchObject({ file: filmed.file, result: filmed.result, angle: undefined });
  });
  it("removes retired typography from new automatic shots", () => {
    const b = scriptBeats("Example project. Open the menu.");
    const run = (ratings: Parameters<typeof examples>[6]) =>
      examples(
        b,
        b.map(() => ({ kind: "passage", title: "", lines: [], reveal: 0 })),
        b.map(() => ({})),
        new Map(),
        [],
        [],
        ratings,
      );
    expect(run({})[0].example?.view).toBe("cover");
    expect(run({ "component:cover": "retire" })[0].example).toBeUndefined();
  });
});
describe("Voice drafts", () => {
  it("keeps explicit shot cues on scripted reads and transcribes free takes", () => {
    const draft: Draft = {
      slug: "test",
      title: "Demo",
      speed: 1,
      script: "",
      brief: { prompt: "[show: test.mp4] Start here.", article: "", notes: "", url: "" },
      stagedTake: { kind: "camera", file: "a.mp4", name: "Footage" },
    };
    expect(recordingScript(draft)).toBe(draft.brief!.prompt);
    expect(recordingScript({ ...draft, brief: { ...draft.brief!, reading: "notes" } })).toBe("");
    expect(recordingScript({ ...draft, brief: { ...draft.brief!, prompt: "Start here." } })).toBe("");
  });
  it("saves steps and a reviewable take without starting an edit, rejects stale edits", async () => {
    const root = mkdtempSync(join(tmpdir(), "studio-flow-"));
    const brief = { prompt: "Testing the cart", notes: "", url: "", article: "" };
    const post = { method: "POST" } as IncomingMessage;
    const url = (query = "") => new URL("http://localhost/" + query);
    try {
      const { slug } = (await reelRequest(root, ["reels"], post, url("?input=voice"), async () => ({
        brief,
        step: "record",
      }))) as { slug: string };
      const get = () =>
        reelRequest(root, ["reels", slug], { method: "GET" } as IncomingMessage, url(), async () => ({}));
      expect(await get()).toMatchObject({ step: "record" });
      await reelRequest(root, ["reels", slug, "prepare"], post, url(), async () => ({ brief, step: "upload" }));
      expect(await get()).toMatchObject({ step: "upload" });
      for (const [kind, name] of [
        ["voice", "talk.webm"],
        ["camera", "clip.mov"],
      ]) {
        const upload = Object.assign(Readable.from(["media"]), { method: "POST" }) as unknown as IncomingMessage;
        const { path } = (await reelRequest(
          root,
          ["reels", slug, kind],
          upload,
          url("?stage=1&name=" + name),
          async () => ({}),
        )) as { path: string };
        expect(readFileSync(join(root, slug, "workspace", path), "utf8")).toBe("media");
        expect(await get()).toMatchObject({
          stagedTake: { file: path, name, kind },
          status: { done: true, stage: "Ready to edit" },
        });
        await reelRequest(root, ["reels", slug, "prepare"], post, url(), async () => ({ brief, step: "script" }));
        expect(await get()).toMatchObject({ step: "script", stagedTake: { file: path } });
      }
      await expect(
        reelRequest(root, ["reels", slug, "edit"], post, url("?file=wrong"), async () => ({})),
      ).rejects.toMatchObject({ code: 409 });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
  it("can reopen a prepared article without treating notes as spoken lines", async () => {
    const root = mkdtempSync(join(tmpdir(), "studio-voice-"));
    const brief = {
      article: "Checkout tests",
      url: "https://example.org/story",
      notes: "Highlight the error",
      prompt: "",
    };
    const req = { method: "POST" } as IncomingMessage;
    const url = new URL("http://localhost/?input=voice");
    try {
      const { slug } = (await reelRequest(root, ["reels"], req, url, async () => ({ brief }))) as { slug: string };
      const get = () =>
        reelRequest(
          root,
          ["reels", slug],
          { method: "GET" } as IncomingMessage,
          new URL("http://localhost"),
          async () => ({}),
        );
      expect(await get()).toMatchObject({
        script: "",
        brief,
        voiceFirst: true,
        status: { stage: "Ready to record", done: true },
      });
      const path = join(root, slug, "reel.json");
      const voiceFile = "ab-123.webm";
      writeFileSync(path, JSON.stringify({ ...JSON.parse(readFileSync(path, "utf8")), voiceFile }));
      const input = new URL("http://localhost/");
      await reelRequest(root, ["reels", slug, "prepare"], req, input, async () => ({
        brief: { ...brief, notes: "Try zero" },
      }));
      expect(await get()).toMatchObject({ brief: { notes: "Try zero" }, voiceFile });
      await expect(
        reelRequest(root, ["reels", slug, "retry-voice"], req, input, async () => ({})),
      ).rejects.toMatchObject({ code: 404 });
      await expect(
        reelRequest(root, ["reels", slug, "camera"], req, input, async () => ({})),
      ).rejects.toMatchObject({ code: 409 });
      await expect(
        reelRequest(root, ["reels", slug, "voice"], req, input, async () => ({})),
      ).rejects.toMatchObject({ code: 400 });
      await expect(
        reelRequest(root, ["reels"], req, url, async () => ({ brief: { ...brief, url: "javascript:void(0)" } })),
      ).rejects.toMatchObject({ code: 400 });
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
  it("extracts connected evidence from the source and avoids procedural filler", () => {
    const input =
      "A shop offers free shipping at $50. I opened a blank project. Then I logged in. We tested free shipping at $49.99. The $50 test still passes when everyone gets free shipping. Comment AGENT for the guide.";
    const notes = talkingPoints(input);
    expect(notes).toHaveLength(3);
    expect(notes.join(" ")).toContain("$49.99");
    expect(notes[2]).toContain("still passes");
    for (const n of notes) expect(input).toContain(n);
  });
  it("flags context-free openings and preserves plain, concrete ones", () => {
    expect(openingCheck("Can you spot it? Two items cost $8 instead of $12.")?.candidate).toBe(
      "Two items cost $8 instead of $12.",
    );
    expect(openingCheck("A checkout charged $8 for two $6 items.")).toBeUndefined();
    expect(openingCheck("This bug passed my test, but Rattle caught it.")).toBeDefined();
  });
});
