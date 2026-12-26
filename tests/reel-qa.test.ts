import { describe, it, expect } from "vitest";
import { audit, inspectFrames, improves, repairs, restoreRegressions, pixels, type Shot } from "../engine/reel-qa.ts";
import { scriptBeats } from "../engine/reel.ts";
import { pictures } from "../engine/reel-art.ts";
function shots(text: string): Shot[] {
  return scriptBeats(text).map((beat, i) => ({
    ...beat,
    ...pictures(beat, [], i),
    at: i * 2,
    captions: [{ at: 0, text: beat.text }],
  }));
}
const check = (s: Shot[]) => audit(s, [], -14, -2);
describe("review of the actual cut", () => {
  it("ignores changing captions and catches a held frame", () => {
    const sample = new Uint8Array(16 * pixels);
    for (let f = 0; f < 16; f++) {
      const frame = sample.subarray(f * pixels, (f + 1) * pixels);
      for (let j = 0; j < pixels; j++) frame[j] = j % 71;
      frame.fill(f * 15, 135 * 108, 135 * 132);
    }
    expect(inspectFrames(sample, 4).map((x) => x.code)).toEqual(["hold"]);
    expect(() => inspectFrames(sample, 8)).toThrow("Incomplete");
  });
  it("distinguishes blank, duplicate and moving panels", () => {
    const sample = new Uint8Array(4 * pixels);
    expect(inspectFrames(sample, 1)[0].code).toBe("blank");
    for (let f = 0; f < 4; f++) {
      const frame = sample.subarray(f * pixels, (f + 1) * pixels);
      for (let j = 0; j < 135 * 108; j++) frame[j] = frame[j + 135 * 132] = (j * 31 + f * 13) % 251;
    }
    expect(inspectFrames(sample, 1)[0].code).toBe("mirror");
    for (let f = 0; f < 4; f++) sample.fill(0, f * pixels, f * pixels + 135 * 108);
    expect(inspectFrames(sample, 1)[0].code).toBe("blank");
    for (let f = 0; f < 4; f++) for (let j = 0; j < 135 * 108; j++) sample[f * pixels + j] = j % 30;
    expect(inspectFrames(sample, 1)).toEqual([]);
  });
  it("keeps editorial diff instructions out of speech and never silently swaps a value", () => {
    const [shot, next] = shots("[show: css.png] Too low. Fix it. [change: #cta | margin-top: 32px -> margin-top: 0]");
    expect(shot.text).toBe("Too low.");
    expect(shot.support).toBe("change");
    expect(shot.change).toEqual({ name: "#cta", before: "margin-top: 32px", after: "margin-top: 0" });
    expect(next.change).toBeUndefined();
    for (const bad of ["x", "file | x -> x", "foo | -> y"])
      expect(() => scriptBeats("Fix. [change: " + bad + "]")).toThrow();
  });
  it("does not replace the presenter, diff, or a meaningful lower panel", () => {
    const input = shots(
      "[show: a.png] Chrome is open.\nComment AGENT for it.\n90% of tests passed.\n[show: a.png] Change. [change: x | a -> b]",
    );
    expect(repairs(input, check(input).issues, false)).toEqual(["tools", "comment", undefined, undefined]);
    const take = input.map((s) => ({ ...s, clip: "camera.mp4" }));
    expect(repairs(take, check(input).issues, true).some(Boolean)).toBe(false);
    expect(check(take).issues).toEqual([]);
  });
  it("uses the matching denominator for an observed count only", () => {
    const input = shots("[show: research.png] Anthropic showed a command to 1,053 people.\n910 of them approved it.");
    expect(repairs(input, check(input).issues, true)).toEqual(["sample", undefined]);
    const revised: Shot = { ...input[0], support: "sample", population: [0, 1053] };
    expect(check([revised]).issues).toEqual([]);
    input[1].population = [89, 100];
    expect(repairs(input, check(input).issues, true)[0]).toBe("tools");
  });
  it("avoids creating long B-roll runs and reports existing ones", () => {
    const input = shots("**A test**.\n**A second**.\n**A third**.\n**A fourth**.");
    expect(repairs(input, check(input).issues, true)).toEqual(["footage", "footage", undefined, "footage"]);
    const stock = input.map((s) => ({ ...s, clip: "b.mp4", source: "desk.mov" }));
    expect(check(stock).issues.map((x) => x.code)).toEqual(["stock"]);
  });
  it("warns on template writing and personal reactions without rewriting narration", () => {
    const input = shots("It blew my mind.\nThis changes everything.");
    expect(check(input).issues.map((x) => x.code)).toEqual(expect.arrayContaining(["generic", "reaction"]));
    expect(input[0].text).toBe("It blew my mind.");
  });
  it("rejects a new picture or sound problem even when the issue count falls", () => {
    const before = check(shots("**A title**.\n**A new title**."));
    expect(improves(before, check([]))).toBe(true);
    expect(improves(before, before)).toBe(false);
    expect(improves(before, audit([], [], -14, -0.1))).toBe(false);
    expect(improves(before, audit([], [{ at: 1, code: "hold", message: "Frozen" }], -14, -2))).toBe(false);
    expect(() => audit([], [], NaN, -1)).toThrow("soundtrack");
  });
  it("reverts only regressed shots once, never retries a sound fault", () => {
    const first = shots("**First**.\n**Next**.");
    const revised = first.map((s) => ({ ...s, clip: "a.mp4" }));
    const before = check(first);
    const bad = audit(revised, [{ code: "blank", message: "Empty", at: 2.3 }], -14, -2);
    const retry = restoreRegressions(first, revised, before, bad)!;
    expect(retry[0]).toBe(revised[0]);
    expect(retry[1]).toBe(first[1]);
    expect(restoreRegressions(first, revised, before, audit(revised, [], -14, 0))).toBeUndefined();
    expect(restoreRegressions(first, revised, before, before)).toBeUndefined();
  });
  it("matches the whole spoken percentage", () => {
    const beat = scriptBeats("After 50 prompts, this dropped to 5%.")[0];
    expect(
      pictures(
        beat,
        [
          { at: 0, text: "After 50" },
          { at: 2, text: "to 5%." },
        ],
        0,
      ).reveal,
    ).toBe(2);
  });
  it("keeps a spoken number separate from the stat label and avoids treating pronouns as flow objects", () => {
    const [a, b] = shots("After **fifty prompts**, only 5 percent caught it.\nSend it straight to Claude.");
    expect(a.lines).toEqual(["fifty prompts"]);
    expect(a.focus).toBe("5%");
    expect(b.graphic).toBe("brand");
  });
});
