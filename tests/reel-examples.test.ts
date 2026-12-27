import { describe, expect, it } from "vitest";
import { scriptBeats } from "../engine/reel.ts";
import { direct } from "../engine/reel-director.ts";
import { examples, timeExample } from "../engine/reel-examples.ts";
import { audit } from "../engine/reel-qa.ts";
import type { Decision } from "../engine/reel-sequences.ts";

const panel = { kind: "passage", title: "", lines: [], reveal: 0 };
const sample = "How do we measure delivery?\nMeasure time to ship.\nHow many projects shipped?";
function plan(
  script: string,
  choices: Record<number, Decision> = {},
  locked: number[] = [],
  footage: string[] = [],
) {
  const beats = scriptBeats(script);
  return examples(
    beats,
    beats.map(() => panel),
    beats.map((_, i) => choices[i] ?? {}),
    new Map(locked.map((i) => [i, true])),
    footage,
  );
}
describe("connected illustrations", () => {
  it("uses actions across differently ordered sentences and retimes to each take", () => {
    const p = plan(sample);
    expect(p.map((d) => d.example?.view)).toEqual(["cover", "average", "count"]);
    const first = timeExample(p[1].example!, [
      { text: "Measure time", at: 0 },
      { text: "to ship", at: 0.7 },
    ]);
    const next = timeExample(first, [
      { text: "Measure", at: 0 },
      { text: "time to", at: 0.6 },
      { text: "ship", at: 0.97 },
    ]);
    expect(first.cue).toBe(0);
    expect(next.cue).toBe(0.6);
  });
  it("requires actual action matches and skips negations, supplied quantities and other subjects", () => {
    for (const line of [
      "No projects shipped.",
      "Seven projects shipped.",
      "We measured 12 projects shipped.",
      "We averaged 12 days.",
      "Coffee delivery.",
    ]) {
      expect(plan("Measure delivery. Measure time to ship. " + line).every((x) => !x.example)).toBe(true);
    }
    expect(
      plan("Use this trick. Measure review time. How many projects did we finish?").every((x) => !x.example),
    ).toBe(true);
    expect(
      plan(
        "Our weekly report.\nWrite a note.\nHand it off.\nSort tasks.\nReview changes.\nDelegate.\nTriage.",
      ).filter((x) => x.example),
    ).toHaveLength(0);
  });
  it("never closes a change on the strength of its risk label", () => {
    const triage = "Project triage. Sort tasks. Review changes. ";
    for (const s of [
      "Send low-risk changes for human review.",
      "Do not auto-close low-risk changes.",
      "Auto-close unrelated tickets.",
    ]) {
      expect(plan(triage + s).at(-1)?.example?.view).not.toBe("route");
    }
    const route = plan(triage + "Auto-close low-risk changes.").at(-1)?.example!;
    expect(route.view).toBe("route");
    expect(
      timeExample(route, [
        { at: 0, text: "Keep watching" },
        { at: 1.92, text: "auto-close" },
        { at: 2.3, text: "low-risk changes" },
      ]).cue,
    ).toBe(1.92);
  });
  it("uses one assignment across the discussion, brief and repeat", () => {
    const p = plan(
      "Better delegation.\nStart a conversation.\nWrite down instructions.\nHand it off.\nReuse it next time.",
    );
    expect(p.map((d) => d.example?.view)).toEqual(["cover", "thread", "brief", "send", "repeat"]);
  });
  it("keeps local proof, manual directions and explicit captures in control", () => {
    const proof: Decision = {
      insert: { kind: "proof", label: "Report", match: ["report"], asset: "captures/auto/Report.png" },
    };
    const s = sample + "\nMeasure cycle time.\n[show: git.mp4] Show review time.";
    const planWithSource = plan(s, { 1: proof }, [0]);
    expect(planWithSource[0]).toEqual({});
    expect(planWithSource[1]).toEqual(proof);
    expect(planWithSource[4]).toEqual({});
    expect(planWithSource[2].example?.view).toBe("count");
    expect(plan(sample, {}, [1]).some((c) => c.example)).toBe(false);
  });
  it("stays on topic and does not reuse reserved footage", () => {
    const p = plan(
      "Project triage.\nSort tasks.\nReview changes.\nQuality checks.",
      {},
      [],
      ["chrome-office.mp4", "unrelated.mp4", "typing.mp4"],
    );
    expect(p.map((d) => d.example?.view)).toEqual(["cover", "sort", "changes", "check"]);
    expect(p.flatMap((d) => d.insert?.asset ?? [])).toEqual(["typing.mp4"]);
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
});
