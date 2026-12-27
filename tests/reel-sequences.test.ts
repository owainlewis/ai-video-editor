import { describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { scriptBeats } from "../engine/reel.ts";
import { storyboard } from "../engine/reel-storyboard.ts";
import { Motif, sequencePlan, timeSequence, mountScreens, openingTitle, isReversal } from "../engine/reel-sequences.ts";
import { readMotifs } from "../media/reel-director.ts";

const file = "captures/auto/Review.png";
const card = Motif.parse({
  on: ["pull request", "review this pull request"],
  topic: ["github"],
  layout: "print",
  screen: "Review.png",
  title: "Open the diff",
  focus: [0.2, 0.6],
});
function plan(text: string, motifs: Motif[] = [card], assets = [file], locked = new Map<number, boolean>()) {
  const beats = scriptBeats(text);
  const panels = storyboard(
    beats,
    beats.map((b) => [{ at: 0, text: b.text }]),
    new Map(),
  );
  return sequencePlan(beats, panels, locked, assets, motifs);
}
describe("automatic visual cues", () => {
  it("disconnects each input when the speaker names it, and respects the negative cue", () => {
    const cue = Motif.parse({
      layout: "ports", title: "Legacy software", on: ["don't have an API, they don't have an MCP server"], lines: ["API", "MCP server"], light: true,
    });
    const phrase = "They don't have an API, they don't have an MCP server.";
    const sequence = plan(phrase, [cue])[0].sequence!;
    const points = (at: number) => timeSequence(sequence, [
      { text: "They don't have an", at: 0 }, { text: "API, they", at: 0.43 },
      { text: "don't have an MCP", at }, { text: "server", at: at + 0.33 },
    ]).points;
    expect(points(1.4)).toEqual([0.43, 1.4]);
    expect(points(2)).toEqual([0.43, 2]);
    expect(plan("They have an API.", [cue])[0].sequence).toBeUndefined();
    expect(plan("They don't have an API, but they have an MCP server.", [cue])[0].sequence).toBeUndefined();
    expect(plan(phrase, [{ ...cue, on: ["don't have an API"] }])[0].sequence).toBeUndefined();
    expect(plan(phrase, [cue], [], new Map([[0, true]]))[0].sequence).toBeUndefined();
    expect(Motif.safeParse({ ...cue, lines: ["API"] }).success).toBe(false);
  });
  it("only illustrates a supplied spreadsheet row in the matching context", () => {
    const row = Motif.parse({
      layout: "sheet", title: "Example", on: ["spreadsheet"], topic: ["audit"], light: true,
      lines: ["Field", "Value", "Owner", "Sam"],
    });
    expect(plan("Copy this audit to a spreadsheet.", [row])[0].sequence?.lines).toEqual(row.lines);
    expect(plan("Copy these orders to a spreadsheet.", [row])[0].sequence).toBeUndefined();
    expect(Motif.safeParse({ ...row, lines: row.lines.slice(0,3) }).success).toBe(false);
    expect(Motif.safeParse({ ...row, light: false }).success).toBe(false);
  });
  it("reserves one screen for the most specific phrase", () => {
    const result = plan("Open a pull request on GitHub.\nReview this pull request.");
    expect(result[0]).toEqual({});
    expect(result[1]).toMatchObject({ insert: { asset: file }, sequence: { anchor: "review this pull request" } });
  });
  it("requires a whole phrase, correct subject and approved media", () => {
    for (const line of [
      "Open a pull request.",
      "Do not open a pull request on GitHub.",
      "Make a pull requester on GitHub.",
      "Never review this pull request on GitHub.",
    ]) {
      expect(plan(line)[0]).toEqual({});
    }
    const line = "Review this pull request on GitHub.";
    expect(plan(line, [card], [])[0]).toEqual({});
    expect(plan(line, [card], [file], new Map([[0, true]]))[0]).toEqual({});
    expect(plan("The diff matters.\n" + line, [{ ...card, opening: true }])).toEqual([{}, {}]);
  });
  it("handles apostrophes and explicit negative anchors", () => {
    const cue = Motif.parse({
      layout: "prompt",
      title: "Missing context",
      lines: ["How do we ship?"],
      on: ["doesn't know the team"],
    });
    expect(plan("It doesn’t know the team.", [cue])[0].sequence?.layout).toBe("prompt");
  });
  it("rebuilds list and phrase timings for a new recording", () => {
    const item = { ...card, anchor: "pull request", lines: ["open", "request"] };
    const voice = (at: number) => [
      { text: "Open the pull", at },
      { text: "request.", at: at + 1 },
    ];
    expect(timeSequence(item, voice(0))).toMatchObject({ cue: 0, points: [0, 1] });
    expect(timeSequence(item, voice(2))).toMatchObject({ cue: 2, points: [2, 3] });
    expect(timeSequence({ ...item, lines: ["missing", "request"] }, voice(2)).points).toBeUndefined();
  });
  it("works on fresh scripts with no library and preserves order", () => {
    expect(plan("Three files: a.md, b.ts and c.json.", [], [])[0].sequence).toMatchObject({
      layout: "folder",
      lines: ["a.md", "b.ts", "c.json"],
    });
    expect(plan("Three steps: build, test and deploy.", [], [])[0].sequence).toMatchObject({
      layout: "index",
      lines: ["build", "test", "deploy"],
    });
    for (const text of [
      "Five steps: build, test and deploy.",
      "Two files: testing and staging.",
      "Three steps: test or deploy.",
      "Three steps: test, test and deploy.",
    ])
      expect(plan(text, [], [])[0]).toEqual({});
  });
  it("keeps explicit screen directions and skips ambiguous labels", () => {
    const beats = scriptBeats("Review this pull request on GitHub.");
    const insert = { kind: "proof" as const, asset: file, label: "Review", match: ["review"] };
    expect(mountScreens([{ insert }], beats)[0].sequence?.anchor).toBe("review");
    expect(mountScreens([{ insert: { ...insert, label: "" } }], beats)[0].sequence).toBeUndefined();
    expect(mountScreens(plan(beats[0].text), beats)[0].sequence?.focus).toEqual([0.2, 0.6]);
  });
  it("rejects traversal, invalid shapes and unreadable ranges", () => {
    for (const props of [
      { screen: "../secret" },
      { screen: "/test" },
      { screen: ".hidden" },
      { focus: [0.8, 0.6] },
      { lines: ["One"] },
      { backdrop: "foo/../desk.mp4" },
      { light: true, backdrop: "desk.mp4" },
      { on: ["..."] },
    ]) {
      expect(Motif.safeParse({ ...card, ...props }).success).toBe(false);
    }
  });
  it("accepts good rows independently and never follows a symlink to cues", () => {
    const root = mkdtempSync(join(tmpdir(), "visual-cues-"));
    try {
      const dir = join(root, "captures", "auto");
      mkdirSync(dir, { recursive: true });
      const file = join(dir, "cues.json");
      writeFileSync(file, JSON.stringify([card, {}]));
      expect(readMotifs(root)).toEqual([card]);
      rmSync(file);
      writeFileSync(join(root, "outside.json"), JSON.stringify([card]));
      symlinkSync(join(root, "outside.json"), file);
      expect(readMotifs(root)).toEqual([]);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
});

describe("title over the first moving example", () => {
  const captions = [
    { at: 0, text: "My team" },
    { at: 1.45, text: "ships" },
    { at: 3.5, text: "code" },
  ];
  const queue = timeSequence({
    layout: "queue", title: "More code. Same output?", lines: ["Code", "Review", "Ship"],
    light: false, backdrop: "desk.mp4", anchor: "code",
  }, captions);

  it("keeps the clauses intact and clears on a phrase before the queue gets busy", () => {
    expect(openingTitle(queue, captions, 4.2, false)).toEqual({
      at: 1.45, lines: ["More code.", "Same output?"],
    });
    const faster = captions.map(c => ({ ...c, at: c.at * 0.8 }));
    expect(openingTitle(timeSequence(queue, faster), faster, 3.5, false)?.at).toBeCloseTo(1.16);
    expect(openingTitle(queue, captions, 2.6, false)).toBeUndefined();
  });

  it("fits a three-sheet reveal into a shorter take and leaves timed items alone", () => {
    const folder = { ...queue, title: "Automate repeat work", layout: "folder" as const, cue: 1.45 };
    expect(openingTitle(folder, captions, 2.81, false)?.lines).toEqual(["Automate", "repeat work"]);
    expect(openingTitle({ ...folder, points: [0.5, 0.7, 1.8] }, captions, 4, false)).toBeUndefined();
    expect(openingTitle({ ...folder, backdrop: undefined }, captions, 4, false)).toBeUndefined();
    expect(openingTitle({ ...folder, layout: "terminal" }, captions, 4, false)).toBeUndefined();
  });

  it("preserves screen actions and readable quotations", () => {
    const print = { ...queue, layout: "print" as const, lines: [] };
    expect(openingTitle(print, captions, 4.2, true)?.at).toBe(1.45);
    expect(openingTitle(print, captions, 4.2, false)).toBeUndefined();
    expect(openingTitle({ ...print, lines: ["Read this first"] }, captions, 4.2, true)).toBeUndefined();
  });
});

it("only pauses on a complete, short reversal", () => {
  for (const line of ["it hadn’t changed.", "Nothing worked!", "The output did not change."])
    expect(isReversal({ text: line }, 1.25)).toBe(true);
  for (const line of ["if it failed.", "It failed?", "Nothing changed until Friday.", "It worked."])
    expect(isReversal({ text: line }, 1.25)).toBe(false);
  const split = scriptBeats("None of the developers who actually ran this on their own workstation said that it didn't work.");
  expect(split[1].text).toBe("it didn't work.");
  expect(isReversal(split[1], 1.3)).toBe(false);
  for (const duration of [0.4, 2.8]) expect(isReversal({ text: "It broke." }, duration)).toBe(false);
});
