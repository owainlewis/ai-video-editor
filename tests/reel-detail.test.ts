import { describe, it, expect } from "vitest";
import { details, type WordBox } from "../engine/reel-detail.ts";
import { timedWords, matchTake } from "../engine/reel-timing.ts";
import { Motif, sequencePlan } from "../engine/reel-sequences.ts";
import { scriptBeats, spokenScript } from "../engine/reel.ts";

const word = (text: string, x: number, opts: Partial<WordBox> = {}): WordBox => ({
  text,
  x,
  y: 18,
  w: 100,
  h: 28,
  line: "1",
  confidence: 92,
  ...opts,
});
describe("screen detail", () => {
  it("tracks a single source phrase as narration changes, without copying the screen text", () => {
    const screen = [word("Weekly", 10), word("report:", 122), word("Monday", 500)];
    const cues = [
      { text: "weekly report", at: 0.25 },
      { text: "on Monday.", at: 2 },
    ];
    const matches = details(screen, cues, 3);
    expect(matches).toEqual([
      { at: 0.25, box: [10, 18, 212, 28] },
      { at: 2, box: [500, 18, 100, 28] },
    ]);
    expect(details(screen, [{ text: "Monday", at: 1.2 }], 3)).toEqual([{ ...matches[1], at: 1.2 }]);
  });
  it("leaves ambiguous, uncertain, short and late matches wide", () => {
    const cues = [{ text: "label", at: 0.1 }];
    for (const boxes of [
      [word("label", 0), word("Label", 140)],
      [word("label", 0, { confidence: 37 })],
      [word("label", 0, { h: 9 })],
      [],
    ])
      expect(details(boxes, cues, 2)).toEqual([]);
    expect(details([word("label", 0)], cues, 0.4)).toEqual([]);
    expect(details([word("api", 0)], [{ text: "API", at: 0 }], 2)).toEqual([]);
  });
  it("never joins columns or lines into a false phrase", () => {
    const cues = [{ text: "Top nav", at: 0.2 }];
    expect(details([word("Top", 0), word("nav", 550)], cues, 2)).toEqual([]);
    expect(details([word("Top", 0), word("nav", 105, { line: "2" })], cues, 2)).toEqual([]);
    expect(details([word("Top", 0), word("nav:", 110)], cues, 2)).toHaveLength(1);
  });
  it("lets a specific captured request displace a repeated illustrative prompt", () => {
    const motif = Motif.parse({
      on: ["Install a plugin"],
      layout: "prompt",
      title: "Example",
      lines: ["Open example.com in Chrome"],
    });
    const plan = (name: string) => {
      const beats = scriptBeats("Install a plugin.\n[show: browser.png] Open " + name + " in Chrome.");
      return sequencePlan(
        beats,
        beats.map(() => ({ kind: "title", title: "", lines: [], reveal: 0 })),
        new Map(),
        [],
        [motif],
      );
    };
    expect(plan("example.com")[0].sequence).toBeUndefined();
    expect(plan("another site")[0].sequence?.layout).toBe("prompt");
  });
});
describe("narration timing", () => {
  const segment = (text: string, from: number, t_dtw: number) => ({
    text,
    offsets: { from },
    tokens: [{ text, t_dtw }],
  });
  it("uses attention peaks in centiseconds instead of stretched word durations", () => {
    const words = timedWords([segment("That", 0, 12), segment("You", 6840, 486)], 9);
    expect(words[0].start).toBe(0);
    expect(words[1].start).toBeCloseTo(4.66);
  });
  it("keeps standalone punctuation when a take supplies the script", () => {
    const input = [segment("Try", 0, 20), segment(".", 180, -1), segment("Next", 460, 70), segment("?", 900, -1)];
    const words = timedWords(input, 1);
    expect(spokenScript(words)).toBe("Try. Next?");
    expect(words[3].start).toBe(words[2].start);
  });
  it("keeps usable line starts if attention peaks crowd adjacent cuts", () => {
    const input = [segment("Try", 0, 1), segment("Next", 500, 10)];
    const result = matchTake(input, input, 1);
    expect(result.starts).toEqual([0, 0.5]);
    expect(result.words[1].start).toBe(0.5);
  });
  it("retains ordinary word offsets if the model returns unusable peaks", () => {
    for (const peak of [-1, 14, 6, 10000]) {
      const words = timedWords([segment("Try", 0, 14), segment("Claude", 500, peak)], 2);
      expect(words[1].start).toBe(0.5);
    }
  });
});
