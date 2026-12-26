import { describe, expect, it } from "vitest";
import { scriptBeats } from "../engine/reel.ts";
import { captionCues, captionGroups } from "../engine/reel-art.ts";
import { Visual, attachDirections } from "../engine/reel-direction.ts";
import { highlights, storyboard } from "../engine/reel-storyboard.ts";
import { audit } from "../engine/reel-qa.ts";

function panels(script: string) {
  const beats = scriptBeats(script);
  return storyboard(
    beats,
    beats.map((b) => captionCues(b.text, [], 3)),
    new Map(),
  );
}
describe("a whole script directed from evidence", () => {
  it("carries spoken counts across two sentences without inventing a total", () => {
    const [a, b] = panels("Two requests. One order ID.");
    expect(a).toMatchObject({ kind: "tally", values: [2, 0], lines: ["requests"] });
    expect(b).toMatchObject({ kind: "tally", values: [2, 1], lines: ["requests", "order ID"] });
    expect(panels("Two requests. [change: request | v1 -> v2]\nOne order ID.").map((p) => p.kind)).not.toContain(
      "tally",
    );
  });
  it("keeps node positions on a round trip and breaks unrelated chains", () => {
    const shots = panels(
      "The client sends a query to the server. The server sends a query to the database. The database sends a result back to the server. A courier delivers a parcel to my house.",
    );
    expect(shots.map((p) => p.link)).toEqual([
      [0, 1],
      [1, 2],
      [2, 1],
      [0, 1],
    ]);
    expect(shots[0].nodes).toEqual(["client", "server", "database"]);
    expect(shots[3].nodes).toEqual(["courier", "my house"]);
  });
  it("doesn't draw a false flow or turn a negative into a positive", () => {
    for (const s of [
      "The server never sends secrets to the browser.",
      "Do not send data to the client.",
      "Don't apply the rules to my email.",
    ]) {
      const p = panels("Open README.md. " + s).at(-1)!;
      expect(p.kind).toBe("passage");
      expect(p.lines.join(" ")).toBe(s.slice(0, -1));
    }
  });
  it("charts exact comparable values including grouped prices", () => {
    expect(panels("Costs rose from $10 to $1,500.")[0]).toMatchObject({
      kind: "bars",
      lines: ["$10", "$1,500"],
      values: [10, 1500],
    });
    expect(panels("Builds went from 80 seconds to 12 seconds.")[0]).toMatchObject({
      kind: "bars",
      title: "seconds",
      values: [80, 12],
    });
    expect(panels("We went from 3 to 1,000 people.")[0].kind).not.toBe("bars");
    expect(panels("We went from 3 minutes to 48 seconds.")[0].kind).not.toBe("bars");
    expect(panels("Our rate fell from 80% to 12%.")[0]).toMatchObject({ kind: "bars", values: [80, 12] });
  });
  it("keeps the full claim when a percent needs both sides", () => {
    for (const s of [
      "About 70% of the orders failed",
      "My app now uses 80% less memory",
      "Our analysis 40% complete",
    ]) {
      expect(panels(s + ".")[0].lines.join(" ")).toBe(s + ".");
    }
    expect(panels("Now the tests take 75 percent of the time.")[0]).toMatchObject({
      kind: "stat",
      title: "75%",
      lines: ["the tests"],
    });
  });
  it("links the file to the branch and moves the highlight with speech", () => {
    const beats = scriptBeats(
      "Read POLICY.md in the repository. It reads the file on the stable branch, not the patch branch.",
    );
    for (const at of [1.2, 2.5]) {
      const [a, b] = storyboard(
        beats,
        [
          [],
          [
            { text: "It reads the file on the", at: 0 },
            { text: "stable branch,", at },
          ],
        ],
        new Map(),
      );
      expect(a.kind).toEqual("tree");
      expect(b).toMatchObject({ kind: "branches", title: "POLICY.md", lines: ["stable", "patch"], reveal: at });
    }
  });
  it("uses only unambiguous original spans selected on device", () => {
    const beats = scriptBeats(
      "I closed the laptop. The same word and the same word. It never sent receipts. These tests pass.",
    );
    expect(
      highlights(beats, "0. Closed laptop\n1. same word\n2. it sent receipts\n3. imaginary facts\n99. anything"),
    ).toEqual({ 0: "closed the laptop" });
  });
  it("requires a complete supplied example, keeps it out of the voice and respects overrides", () => {
    const beats = scriptBeats("Now compare the output.");
    const input = { on: "output", kind: "example", title: "Whole cents" };
    expect(Visual.safeParse(input).success).toBe(false);
    const v = Visual.parse({ ...input, lines: ["10 + 20", "30"] });
    expect(storyboard(beats, [[]], attachDirections(beats, [v]))[0]).toMatchObject(v);
    expect(beats[0].text).toBe("Now compare the output.");
  });
  it("keeps natural breaks and flags runs of unsupported text", () => {
    const text = "Use Claude Code for a code review.";
    const groups = captionGroups(text, 2);
    expect(groups.map((c) => c.text).join(" ")).toBe(text);
    expect(groups.some((c) => c.text.includes("Claude Code"))).toBe(true);
    const shots = scriptBeats("An idea. Another idea. A third idea.").map((b, i) => ({
      ...b,
      at: i,
      graphic: "passage",
      support: "canvas",
      captions: [],
      subjects: [],
    }));
    expect(audit(shots, [], -15, -2).issues.map((f) => f.code)).toEqual(["titles"]);
  });
});
