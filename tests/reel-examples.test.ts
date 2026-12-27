import { describe, expect, it } from "vitest";
import { scriptBeats } from "../engine/reel.ts";
import { pictures } from "../engine/reel-art.ts";
import { direct } from "../engine/reel-director.ts";
import { examples, structure, timeExample } from "../engine/reel-examples.ts";
import { audit } from "../engine/reel-qa.ts";
import type { Decision } from "../engine/reel-sequences.ts";

const panel = { kind: "passage", title: "", lines: [], reveal: 0 };
function plan(script: string, choices: Record<number, Decision> = {}, locked: number[] = [], tags: string[] = []) {
  const beats = scriptBeats(script);
  const rows = beats.map((b, i) =>
    [...b.text.matchAll(/[A-Za-z]+/g)].map((m, j) => ({
      start: m.index,
      end: m.index! + m[0].length,
      kind: tags[i]?.split(" ")[j] ?? "Other",
    })),
  );
  return examples(
    beats,
    beats.map(() => panel),
    beats.map((_, i) => choices[i] ?? {}),
    new Map(locked.map((i) => [i, true])),
    ["typing.mp4"],
    structure(beats, JSON.stringify(rows)),
  );
}
describe("automatic illustrations", () => {
  it("keeps action order across subjects and retimes each exact cue on another read", () => {
    const seq = plan("Morning coffee. Open the grinder. Add the beans. Press start.");
    expect(seq.map((s) => s.example?.view)).toEqual(["cover", "steps", "steps", "steps"]);
    expect(seq[2].example?.lines).toEqual(["Open the grinder", "Add the beans", "Press start"]);
    const first = timeExample(seq[2].example!, [
      { at: 0, text: "Add the" },
      { at: 0.7, text: "beans" },
    ]);
    expect(
      timeExample(first, [
        { at: 1.4, text: "Add" },
        { at: 1.7, text: "the beans" },
      ]).cue,
    ).toBe(1.4);
    expect(seq.flatMap((c) => c.insert?.asset ?? [])).toEqual(["typing.mp4"]);
  });
  it("builds a literal clause and a disjunction from unrelated vocabulary", () => {
    const seq = plan(
      "Night flight. Pilots check instruments. Pick a map or a compass.",
      {},
      [],
      ["", "Noun Verb Noun", "Verb Determiner Noun Conjunction Determiner Noun"],
    );
    expect(seq[1].example).toMatchObject({ view: "relation", lines: ["Pilots", "check", "instruments"] });
    expect(seq[2].example).toMatchObject({ view: "branches", lines: ["map", "compass"], join: "or" });
    const a = timeExample(seq[2].example!, [
      { at: 0, text: "Pick a map" },
      { at: 1, text: "or a compass" },
    ]);
    expect(a.points).toEqual([0, 1]);
    expect(
      timeExample(a, [
        { at: 0, text: "Pick a map" },
        { at: 2.5, text: "or a compass" },
      ]).points,
    ).toEqual([0, 2.5]);
  });
  it("does not turn a change in subject into a list or a risk label into a result", () => {
    const seq = plan(
      "Night flight. Read the map, and pilots fly home. Send low-risk changes for human review.",
      {},
      [],
      ["", "Verb Determiner Noun Conjunction Noun Verb Noun", ""],
    );
    expect(seq[1].example?.view).not.toBe("branches");
    expect(seq[2].example?.view).not.toBe("route");
  });
  it("never invents a sample report or numbers from a topic match", () => {
    const script =
      "Project triage. Sort tasks. Review changes. Do not auto-close low-risk changes. Measure time to ship.";
    for (const d of plan(script)) {
      expect(["thread", "route", "sort", "count", "average"]).not.toContain(d.example?.view);
      for (const line of d.example?.lines ?? []) expect(script).toContain(line);
    }
  });
  it("keeps percentages intact and declines invalid or negated ranges", () => {
    const s = "Field results. Yields were 24 to 56 percent this season.";
    expect(scriptBeats(s)[1].population).toBeUndefined();
    expect(plan(s)[1].example).toMatchObject({ view: "range", range: [24, 56], anchor: "24 to 56 percent" });
    for (const x of ["56 to 24", "1.5 to 3", "-2 to 14", "36 to 198", "not 1 to 5"])
      expect(plan("Field results. Yields were " + x + " percent.")[1].example?.view).not.toBe("range");
  });
  it("has no dependency on the optional parser and rejects malformed offsets", () => {
    const beats = scriptBeats("Check the light.");
    expect(structure(beats, "bad JSON")).toEqual([]);
    expect(structure(beats, '[[{"start":-2,"end":50,"kind":"Noun"}]]')[0].groups).toEqual([]);
    expect(structure(beats, "[[],[]]")).toEqual([]);
  });
  it("protects real evidence, directed shots, explicit emphasis and captures", () => {
    const proof: Decision = {
      insert: { kind: "proof", label: "Report", match: ["report"], asset: "captures/auto/Report.png" },
    };
    const script = "Morning coffee. Open the grinder. Add the beans. [show: file.png] Press start.";
    const d = plan(script.replace(" [show:", "\n[show:"), { 1: proof }, [0]);
    expect(d[0]).toEqual({});
    expect(d[1]).toEqual(proof);
    expect(d[3]).toEqual({});
    expect(plan("Open the **grinder**. Add the beans.")[0].example).toBeUndefined();
  });
  it("recognises installed tech marks as independent assets", () => {
    expect(pictures(scriptBeats("NVIDIA and GitHub.")[0], [], 0).subjects.map((s) => s.mark)).toEqual([
      "nvidia.png",
      "github.png",
    ]);
  });
  it("keeps a new subject's words intact and does not open mid-contraction", () => {
    const location = (label: string): Decision => ({
      insert: { asset: "desk.mov", kind: "location", label, match: [] },
    });
    expect(plan("Measure cache hits.", { 0: location("cache hits") })[0].example?.copy).toEqual(["cache", "hits"]);
    const beats = scriptBeats("What value are we getting from all of the money we're spending");
    expect(direct(beats, [panel], new Map(), [], ["desk.mov"])[0]?.label).not.toMatch(/^['’]/);
    expect(plan("Never cache keys.", { 0: location("cache keys") })[0].example).toBeUndefined();
  });
  it("suggests one pickup for unsupported actions and respects an adjacent demo", () => {
    const shots = scriptBeats("Find the report. Click export. Open the file. Read it.").map((b, i) => ({
      ...b,
      graphic: "location",
      support: "canvas",
      subjects: [],
      at: i,
      captions: [],
    }));
    expect(
      audit(shots, [], -15, -2)
        .issues.filter((i) => i.code === "pickup")
        .map((i) => i.at),
    ).toEqual([1]);
    shots[2].graphic = "capture";
    expect(audit(shots, [], -15, -2).issues.some((i) => i.code === "pickup")).toBe(false);
  });
  it("identifies full ranges before percentages and keeps directional claims separate", () => {
    for (const line of [
      "12% to 30% of orders are late.",
      "12 percent to 30 percent are late.",
      "Between 12 and 30 percent were late.",
    ]) {
      expect(scriptBeats(line)[0].population).toBeUndefined();
    }
    expect(plan("Survey results. It grew from 4 to 6 percent.")[1].example?.view).not.toBe("range");
    expect(plan("Survey results.\n4% to 6% of results were late.")[1].example).toMatchObject({
      view: "range",
      range: [4, 6],
    });
  });
  it("carries the full spoken comparison instead of a guessed icon label", () => {
    const beats = scriptBeats("New results. The system runs about 1.7 times faster in early trials.");
    const panels = [panel, { ...panel, kind: "tools", title: "System" }];
    const decision = examples(beats, panels, [{}, {}], new Map(), [])[1];
    expect(decision.example).toEqual({ view: "selection", anchor: beats[1].text });
    expect(examples(beats, panels, [{}, {}], new Map([[1, true]]), [])[1]).toEqual({});
  });
  it("does not mistake the words open source for a button", () => {
    expect(pictures(scriptBeats("It is open source on GitHub.")[0], [], 0).graphic).not.toBe("action");
    expect(pictures(scriptBeats("Open settings.")[0], [], 0).graphic).toBe("action");
  });
});
