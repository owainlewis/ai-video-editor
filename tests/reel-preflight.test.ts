import { describe, expect, it } from "vitest";
import { planReel, preflightSnapshot, matchesPreflight } from "../engine/reel-preflight.ts";

describe("reel plan-only preflight", () => {
  const script = "The client sends a query to the server. The server sends a query to the database. The database sends a result back to the server.";
  it("reuses the connected storyboard without inventing measured times", () => {
    const plan = planReel({ script });
    expect(plan.timing).toBe("unmeasured");
    expect(plan.shots.map((shot) => shot.visual.link)).toEqual([[0, 1], [1, 2], [2, 1]]);
    expect(plan.shots[0].visual.nodes).toEqual(["client", "server", "database"]);
    expect(plan.shots.every((shot) => !("reveal" in shot.visual) && !("at" in shot))).toBe(true);
    expect(plan.shots.map((shot) => shot.spoken).join(" ")).toBe(script);
    expect(planReel({ script })).toEqual(plan);
  });
  it("uses evidence supplied against exact spoken phrases, without claiming verification", () => {
    const plan = planReel({
      script: "[show: example.png] The button has moved.\nThe new result appears.",
      evidence: [{ on: "button has moved", kind: "capture", reference: "example.png" }],
      visuals: [{ on: "button has moved", kind: "capture", title: "The result", target: [0.5, 0.5] }],
    });
    const shot = plan.shots[0];
    expect(shot.spoken).toBe("The button has moved.");
    expect(shot.capture).toBe("example.png");
    expect(shot.visual).toMatchObject({ kind: "capture", title: "The result", target: [0.5, 0.5] });
    expect(shot.evidenceStatus).toBe("unverified");
    expect(plan.caption).not.toContain("[show:");
    expect(plan.shots[1].evidenceStatus).toBe("not supplied");
  });
  it("rejects stale/ambiguous directions and evidence, as well as batches", () => {
    expect(() => planReel({ script: "One query. One query.", evidence: [{ on: "One query", kind: "example", reference: "proposed" }] })).toThrow(/unique spoken phrase/);
    expect(() => planReel({ script, visuals: [{ on: "not spoken", kind: "title", title: "Fake title" }] })).toThrow(/unique spoken phrase/);
    expect(() => planReel({ script: "One reel.\n---\nTwo reels." })).toThrow(/one reel/);
  });
  it("alerts reviewers to a weak opening and claims without a source", () => {
    const plan = planReel({ script: "Here is what happened next. Builds went from 80 seconds to 12 seconds." });
    expect(plan.warnings.some((warning) => warning.beat === 1)).toBe(true);
    expect(plan.warnings.some((warning) => warning.beat === 2)).toBe(true);
  });
  it("invalidates the previously reviewed snapshot when script, visual, evidence or settings change", () => {
    const input = {
      script,
      visuals: [{ on: "sends a query to the server", kind: "title", title: "Query" }],
      evidence: [{ on: "sends a query to the server", kind: "example", reference: "illustrative example" }],
    };
    const snapshot = preflightSnapshot(input);
    expect(matchesPreflight(input, snapshot)).toBe(true);
    expect(matchesPreflight({ ...input, script: script + " The browser displays it." }, snapshot)).toBe(false);
    expect(matchesPreflight({ ...input, visuals: [{ ...input.visuals[0], title: "Request" }] }, snapshot)).toBe(false);
    expect(matchesPreflight({ ...input, evidence: [{ ...input.evidence[0], reference: "another source" }] }, snapshot)).toBe(false);
    expect(matchesPreflight({ ...input, speed: 1.2 }, snapshot)).toBe(false);
  });
});
