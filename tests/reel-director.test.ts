import { describe, it, expect } from "vitest";
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { direct } from "../engine/reel-director.ts";
import type { Beat } from "../engine/reel.ts";
import { history, library, prepareInsert } from "../media/reel-director.ts";
import { inspectFrames, width, pixels } from "../engine/reel-qa.ts";

const line = (text: string): Beat => ({ text, kind: "caption", lines: [text], focus: text });
const panel = (kind = "title") => ({ kind, title: "", lines: [], reveal: 0 });
const proof = "captures/auto/Review queue--github pull requests pending.mp4";
const desk = ["desk.mov", "office.mp4", "typing.mp4"];

describe("automatic reel direction", () => {
  it("counts framed screens when rotating recent openings", () => {
    const beats = ["Pending GitHub pull requests", "View payment reports"].map(line);
    const screens = [proof, "captures/auto/Billing--payment reports.png"];
    const first = (opening: string) =>
      direct(beats, beats.map(() => panel()), new Map(), screens, desk, [{ opening, assets: [] }])[0];
    expect(first("print")?.kind).toBe("location");
    expect(first("other")?.kind).toBe("proof");
  });

  it("reserves a screen for the strongest line and keeps a record of the match", () => {
    const beats = ["GitHub requests", "Pending GitHub pull requests", "More GitHub pull requests"].map(line);
    const plan = direct(
      beats,
      beats.map(() => panel()),
      new Map(),
      [proof],
      [],
    );
    expect(plan).toEqual([
      undefined,
      { kind: "proof", asset: proof, label: "Review queue", match: ["github", "pull", "request", "pending"] },
      undefined,
    ]);
  });
  it("requires a subject match and rejects unrelated footage", () => {
    const beats = ["Pending pull requests", "GitHub", "No real footage"].map(line);
    expect(
      direct(
        beats,
        beats.map(() => panel()),
        new Map(),
        [proof],
        ["mountains.mov", "slack-office.mp4"],
      ),
    ).toEqual([undefined, undefined, undefined]);
    expect(
      direct(
        beats,
        beats.map(() => panel()),
        new Map(),
        ["captures/auto/GitHub.png"],
        [],
      )[1]?.kind,
    ).toBe("proof");
  });
  it("protects names ending in s and ignores unrelated product footage", () => {
    for (const name of ["DevTools", "DNS", "Postgres", "Kubernetes"]) {
      expect(direct([line(name)], [panel()], new Map(), ["captures/auto/" + name + ".png"], [])[0]?.label).toBe(name);
      expect(direct([line("Back at the office")], [panel()], new Map(), [], [name + "-office.mov"])[0]).toBeUndefined();
    }
  });
  it("does not turn a negative into an affirmative headline", () => {
    for (const text of [
      "You can’t access the browser",
      "You cannot access the browser",
      "Working without browser access",
    ]) {
      const beats = [line(text), line("Pending GitHub pull requests")];
      expect(direct(beats, [panel(), panel()], new Map(), [proof], desk)[0]?.label).toBe(text);
      expect(direct(beats, [panel(), panel()], new Map(), ["Enable--browser access.png"], [])[0]?.label).toBe("");
    }
  });
  it("preserves explicit decisions, calls to action, data and paired graphics", () => {
    const b = line("Pending GitHub pull requests");
    const beats: Beat[] = [b, { ...b, capture: "mine.png" }, { ...b, kind: "cta" }, { ...b, population: [1, 3] }, b, b];
    expect(
      direct(
        beats,
        [panel(), panel(), panel(), panel(), panel("bars"), panel("sequence")],
        new Map([[0, true]]),
        [proof],
        desk,
      ).every((x) => !x),
    ).toBe(true);
  });
  it("rotates openers and assets while preserving negation", () => {
    const b = line("An agent knows nothing about you.");
    const pick = direct([b], [panel()], new Map(), [], desk, [{ opening: "location", assets: [desk[0]] }])[0];
    expect(pick).toMatchObject({ kind: "cutaway", asset: desk[1], label: "An agent knows nothing about you" });
    expect(direct([b], [panel()], new Map(), [], [])).toEqual([undefined]);
  });
  it("spends limited B-roll on long passages first and avoids adjacent fillers", () => {
    const beats = [
      "Weekly plans",
      "Notes",
      "Status",
      "Here is the longest passage about writing down all our monthly reports",
      "Future",
      "Final",
    ].map(line);
    const plan = direct(
      beats,
      beats.map((_, i) => panel(i === 3 ? "passage" : "title")),
      new Map(),
      [],
      desk,
    );
    expect(plan.map((s) => s?.kind)).toEqual(["location", undefined, undefined, "location", undefined, undefined]);
  });
  it("only matches opted-in screens and ignores links and incomplete history", () => {
    const dir = mkdtempSync(join(tmpdir(), "studio-direction-"));
    try {
      const auto = join(dir, "captures", "auto");
      mkdirSync(auto, { recursive: true });
      for (const name of [proof, "captures/private.mp4", "captures/auto/Notion.jpg", "desk.mov"])
        writeFileSync(join(dir, name), "");
      symlinkSync(join(dir, "captures", "private.mp4"), join(auto, "Link.mp4"));
      expect(library(dir)).toEqual({ evidence: [proof, "captures/auto/Notion.jpg"], footage: ["desk.mov"] });
      const edit = { opening: "location", assets: desk };
      for (const name of ["new", "broken", "done"]) {
        mkdirSync(join(dir, name));
        writeFileSync(join(dir, name, "reel.json"), name === "broken" ? "{" : JSON.stringify({ edit }));
      }
      expect(history(join(dir, "new"))).toEqual([edit]);
      expect(() =>
        prepareInsert(dir, dir, dir, { kind: "proof", asset: proof, label: "Review", match: [] }, 0, 2, true, true),
      ).toThrow("Missing archived insert");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
  it("checks the actual wide panel without counting moving captions as camera detail", () => {
    const frames = new Uint8Array(pixels * 4);
    for (let f = 0; f < 4; f++) for (let j = 0; j < width * 153; j++) frames[f * pixels + j] = j % 2 ? 255 : 0;
    const shot = { at: 0, graphic: "location", support: "canvas", clip: "camera.mp4", wide: true };
    expect(inspectFrames(frames, 1, [shot]).map((x) => x.code)).toEqual(["blank"]);
    expect(inspectFrames(frames, 1, [{ ...shot, graphic: "cutaway" }])).toEqual([]);
  });
});
