import { it, expect, describe } from "vitest";
import { mkdtempSync, writeFileSync, mkdirSync, symlinkSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { scriptBeats } from "../engine/reel.ts";
import { library, readSources } from "../media/reel-director.ts";
import { Source, sourcePlan } from "../engine/reel-sources.ts";
import { timeSequence } from "../engine/reel-sequences.ts";

const one: Source = {
  title: "Build history",
  file: "history.mp4",
  topic: ["Example App"],
  tags: ["build history", "builds"],
  kind: "demo",
  credit: "Publisher",
};
const plan = (s: string, sources = [one]) => sourcePlan(scriptBeats(s), sources, new Map());
describe("source direction", () => {
  it("needs a subject and an independent, exact local match", () => {
    expect(plan("Example App. Open billing.")[1]).toEqual({});
    expect(plan("Another app. Open build history.")[1]).toEqual({});
    expect(plan("Example App. New rebuilds.")[1]).toEqual({});
    expect(plan("Example App. Open build history.")[1].insert?.asset).toBe("captures/sources/history.mp4");
  });
  it("requires the exact spoken value for a quantitative source", () => {
    const benchmark = { ...one, tags: ["1.5 times", "times faster"] };
    for (const other of ["three times faster", "2.5 times faster", "11.5 times faster"]) {
      expect(plan("Example App. Python runs " + other + ".", [benchmark])[1]).toEqual({});
    }
    expect(plan("Example App. It runs 1.5 times faster.", [benchmark])[1].insert).toBeDefined();
  });
  it("does not borrow generic evidence across two named tools", () => {
    const other = { ...one, topic: ["Second App"], tags: ["deployments"], file: "two.mp4" };
    expect(plan("Example App. Second App displays builds.", [one, other])[1]).toEqual({});
    expect(
      plan("Example App. Second App runs 1.5 times faster.", [
        { ...one, tags: ["1.5 times", "times faster"] },
        other,
      ])[1],
    ).toEqual({});
  });
  it("uses a recording once and follows the phrase in a new read", () => {
    const p = plan("Example App. Open build history. Open build history again.");
    expect(p.filter((s) => s.insert)).toHaveLength(1);
    expect(
      timeSequence(p[1].sequence!, [
        { at: 0, text: "Open" },
        { at: 0.65, text: "build" },
        { at: 1.5, text: "history" },
      ]).cue,
    ).toBe(0.65);
  });
  it("protects explicit cues, disclaimers and named recordings", () => {
    const beats = scriptBeats("Example App. Open build history. Do not open build history. Open build history.");
    beats[3].capture = "manual.mp4";
    expect(sourcePlan(beats, [one], new Map([[1, true]])).every((s) => !s.insert)).toBe(true);
  });
  it("never uses an illustrative local recording for an attributed demo", () => {
    const p = plan("Example App. Her demo shows the build history.", [{ ...one, kind: "example" }]);
    expect(p[1]).toEqual({});
  });
  it("prefers real takes and admits only registered companions once", () => {
    const take: Source = { ...one, kind: "take", result: "result.png", angle: "desk.mp4" };
    const assets: Source[] = [
      { ...one, kind: "page", file: "guide.png" },
      { ...one, kind: "support", file: "result.png" },
      { ...one, kind: "support", file: "desk.mp4" },
      take,
      { ...take, file: "second.mp4" },
    ];
    const p = plan("Example App. Open build history. Refresh build history. View build history.", assets);
    expect(p[1].sequence?.source).toMatchObject(take);
    expect(p[2].sequence?.source?.result).toBeUndefined();
    expect(p[2].sequence?.source?.angle).toBeUndefined();
    expect(p[3].sequence?.source?.kind).toBe("page");
    expect(plan("Example App. Open builds.", assets.slice(1, 3))[1]).toEqual({});
    const solo = plan("Example App. Open builds.", [take])[1].sequence?.source;
    expect(solo?.file).toBe(take.file);
    expect(solo?.angle).toBeUndefined();
    expect(solo?.result).toBeUndefined();
    expect(Source.safeParse({ ...take, angle: "photo.png" }).success).toBe(false);
    expect(Source.safeParse({ ...take, result: "../outside.mp4" }).success).toBe(false);
  });
  it("leaves a skipped camera angle available for the next cut", () => {
    const takes: Source[] = ["history", "billing", "releases"].map((tag, i) => ({
      ...one,
      file: tag + ".mp4",
      kind: "take",
      tags: [tag],
      angle: i ? "side.mp4" : "desk.mp4",
    }));
    const angles: Source[] = ["desk.mp4", "side.mp4"].map((file) => ({ ...one, file, kind: "support" }));
    const shots = plan("Example App. Show history. Show billing. Show releases.", [...takes, ...angles]);
    expect(shots.slice(1).map((s) => s.sequence?.source?.angle)).toEqual(["desk.mp4", undefined, "side.mp4"]);
  });
  it("times a readout only to its own spoken cue", () => {
    const reveal = { cue: "three minutes", value: "3 min" };
    const take: Source = { ...one, kind: "take", reveal };
    const read = (v: string) => plan("Example App. Open builds after " + v + ".", [take])[1].sequence;
    expect(read("three minutes")?.source?.reveal).toEqual(reveal);
    expect(read("three minutes")?.anchor).toBe("three minutes");
    expect(read("thirty minutes")?.source?.reveal).toBeUndefined();
  });
  it("separates adjacent documents regardless of score order", () => {
    const pages: Source[] = [
      { ...one, kind: "page" },
      { ...one, file: "other.png", kind: "page" },
    ];
    expect(plan("Example App. View builds. Open build history.", pages).filter((s) => s.sequence)).toHaveLength(1);
  });
  it("breaks up long runs of screens", () => {
    const p = plan("Example App. Open builds. Open builds again. More builds.", [
      one,
      { ...one, file: "two.png" },
      { ...one, file: "three.mp4" },
    ]);
    expect(p.filter((s) => s.sequence)).toHaveLength(2);
  });
  it("keeps unavailable, mismatched and linked assets out of automatic matching", () => {
    const root = mkdtempSync(join(tmpdir(), "studio-sources-"));
    try {
      const dir = join(root, "captures", "sources");
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, one.file + ".json"), JSON.stringify(one));
      writeFileSync(join(dir, "invalid.json"), "{");
      writeFileSync(join(dir, "different.json"), JSON.stringify(one));
      expect(readSources(root)).toEqual([]);
      writeFileSync(join(dir, one.file), "clip");
      symlinkSync(join(dir, one.file), join(dir, "link.mp4"));
      writeFileSync(join(dir, "link.mp4.json"), JSON.stringify({ ...one, file: "link.mp4" }));
      expect(readSources(root)).toEqual([one]);
      expect(library(root).evidence).toEqual([]);
      expect(Source.safeParse({ ...one, file: "../clip.mp4" }).success).toBe(false);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});
