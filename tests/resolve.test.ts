import { describe, expect, it } from "vitest";
import { Edit } from "../engine/schema.ts";
import { cameraRanges, chunkWords, cleanSfx, findPhrase, lintClean, lintOnCamera, lintWide, resolveShots, syncWords } from "../engine/resolve.ts";

const words = "If you're building software with AI, having a good code review tool is essential."
  .split(" ")
  .map((text, i) => ({ text, start: i * 0.3, end: i * 0.3 + 0.25 }));

const plan = (shots: unknown[]) =>
  Edit.parse({ title: "t", face: { x: 0.5, y: 0.2, h: 0.3 }, shots });

describe("findPhrase", () => {
  it("ignores case and punctuation", () => {
    expect(findPhrase(words, "with ai having")).toBe(4);
  });
  it("searches from an index", () => {
    expect(findPhrase(words, "If", 1)).toBe(-1);
  });
});

describe("resolveShots", () => {
  it("starts the first shot at zero and chains the rest", () => {
    const { shots, issues } = resolveShots(
      plan([
        { at: "If you're", layout: "split", visual: { kind: "title", text: "Hi" } },
        { at: "having a good", layout: "full" },
      ]),
      words,
      5,
    );
    expect(issues).toEqual([]);
    expect(shots[0].start).toBe(0);
    expect(shots[0].end).toBeCloseTo(Math.round((6 * 0.3 - 0.05) * 30) / 30);
    expect((shots[0].end * 30) % 1).toBeCloseTo(0);
    expect(shots[1].end).toBe(5);
  });

  it("reports anchors that are not spoken in order", () => {
    const { issues } = resolveShots(plan([{ at: "essential", layout: "full" }, { at: "building", layout: "full" }]), words, 5);
    expect(issues.some((i) => i.level === "error")).toBe(true);
  });

  it("times reveals on their own words", () => {
    const { shots } = resolveShots(
      plan([{ at: "If", layout: "split", visual: { kind: "steps", items: [{ text: "a", at: "code" }, { text: "b", at: "essential" }] } }]),
      words,
      5,
    );
    // The first part lands on the cut, so the panel is never empty; the rest land on their words.
    expect(shots[0].visual?.times).toEqual([0, 13 * 0.3 - 0.05].map((x) => expect.closeTo(x)));
  });

  it("reports a shot with no time on screen", () => {
    const { issues } = resolveShots(plan([{ at: "If", layout: "full" }, { at: "building", layout: "full", shift: 2 }, { at: "software", layout: "full" }]), words, 5);
    expect(issues.filter((i) => i.level === "error").map((i) => i.message).join()).toMatch(/no time on screen/);
  });

  it("leaves a card's beats and a window's steps on their words", () => {
    const beats = resolveShots(plan([{ at: "If", layout: "card", visual: { kind: "beats", items: [{ text: "a", size: "mid", at: "code" }] } }]), words, 5);
    expect(beats.shots[0].visual?.times).toEqual([expect.closeTo(9 * 0.3 - 0.05)]);
  });
});

describe("chunkWords", () => {
  it("keeps chunks to three words and isolates accents", () => {
    const chunks = chunkWords(words, ["essential"], [], 30);
    expect(Math.max(...chunks.map((c) => c.words.length))).toBeLessThanOrEqual(3);
    const last = chunks[chunks.length - 1];
    expect(last.words.map((w) => w.text)).toEqual(["essential."]);
    expect(last.words[0].accent).toBe(true);
  });

  it("never starts a chunk in the frames before a cut", () => {
    const cut = 9 * 0.3 - 0.05;
    const chunks = chunkWords(words, [], [cut], 30);
    for (const c of chunks) expect(c.start < cut && c.end > cut).toBe(false);
  });
});

describe("scenes across shots", () => {
  const flow = { kind: "flow", nodes: [{ label: "A", at: "building" }, { label: "B", at: "good", arrow: { at: "review" } }] };

  it("lands flow nodes and arrows on their words", () => {
    const { shots, issues } = resolveShots(plan([{ at: "If", layout: "media", visual: flow }]), words, 5);
    expect(issues).toEqual([]);
    [2, 8, 10].forEach((w, k) => expect(shots[0].visual?.times?.[k]).toBeCloseTo(w * 0.3 - 0.05));
  });

  it("keeps the previous visual and its times", () => {
    const { shots, issues } = resolveShots(
      plan([
        { at: "If", layout: "media", visual: flow },
        { at: "having", layout: "media", keep: true, header: "Next" },
      ]),
      words,
      5,
    );
    expect(issues).toEqual([]);
    expect(shots[1].keep).toBe(true);
    expect(shots[1].visual).toBe(shots[0].visual);
    expect(shots[1].header).toBe("Next");
  });

  it("rejects keep across a layout change", () => {
    const { issues } = resolveShots(plan([{ at: "If", layout: "media", visual: flow }, { at: "having", layout: "split", keep: true }]), words, 5);
    expect(issues.some((i) => i.level === "error")).toBe(true);
  });
});

describe("soft tech scenes", () => {
  it("lands typing, settle and chips on their words, and kept shots carry the tone", () => {
    const type = { kind: "type", text: "/analyze", at: "building", settle: "with", chips: [{ text: "link", at: "good" }] };
    const { shots, issues } = resolveShots(
      plan([{ at: "If", layout: "scene", tone: "dark", header: "A", visual: type }, { at: "having", layout: "scene", keep: true, header: "B" }]),
      words,
      5,
    );
    expect(issues).toEqual([]);
    expect(shots[0].visual?.times?.map((x) => +x.toFixed(2))).toEqual([0.55, 1.15, 2.35]);
    expect(shots[1].tone).toBe("dark");
  });
});

describe("youtube canvas", () => {
  const wide = (shots: unknown[]) => Edit.parse({ title: "t", canvas: "youtube", shots });

  it("defaults to the reel canvas", () => {
    expect(Edit.parse({ title: "t", shots: [{ at: "If", layout: "full" }] }).canvas).toBe("reel");
  });

  it("allows side and over, and rejects reel layouts", () => {
    const ok = resolveShots(
      wide([
        { at: "If", layout: "full" },
        { at: "building", layout: "over", visual: { kind: "lower", title: "Owain Lewis" } },
        { at: "having", layout: "side", visual: { kind: "title", text: "Code *review*" } },
      ]),
      words,
      5,
    );
    expect(lintWide(ok.shots, 5).filter((i) => i.level === "error")).toEqual([]);
    const bad = resolveShots(wide([{ at: "If", layout: "split", visual: { kind: "title", text: "x" } }]), words, 5);
    expect(lintWide(bad.shots, 5).some((i) => i.level === "error")).toBe(true);
    const badCard = resolveShots(wide([{ at: "If", layout: "card" }]), words, 5);
    expect(lintWide(badCard.shots, 5).some((i) => i.level === "error" && /card is a reel layout/.test(i.message))).toBe(true);
    const badDiagram = resolveShots(wide([{ at: "If", layout: "diagram", visual: { kind: "custom", name: "x" } }]), words, 5);
    expect(lintWide(badDiagram.shots, 5).some((i) => i.level === "error" && /diagram is a reel layout/.test(i.message))).toBe(true);
  });

  it("warns when a full-frame youtube card waits for its first word", () => {
    const card = (first: number) => [{ start: 10, end: 20, layout: "media", anchor: "a", visual: { kind: "shift", from: { text: "x" }, to: { text: "y" }, times: [first, 15] } }] as never;
    expect(lintWide(card(13), 30).some((i) => i.message.includes("blank"))).toBe(true);
    expect(lintWide(card(10.3), 30).some((i) => i.message.includes("blank"))).toBe(false);
    // A title timed to the words waits for its first one too ("Really tear this code apart", 2026-11-10).
    const title = (first: number) => [{ start: 10, end: 20, layout: "media", anchor: "a", visual: { kind: "title", text: "x y", sync: true, words: [first, 15] } }] as never;
    expect(lintWide(title(11.8), 30).some((i) => i.message.includes("blank"))).toBe(true);
    expect(lintWide(title(10.2), 30).some((i) => i.message.includes("blank"))).toBe(false);
  });

  it("rejects youtube layouts on a reel", () => {
    const { shots } = resolveShots(plan([{ at: "If", layout: "side", visual: { kind: "title", text: "x" } }]), words, 5);
    expect(lintClean(shots, 5, false).some((i) => i.level === "error" && i.message.includes("not a clean layout"))).toBe(true);
  });

  it("warns when graphics are dense", () => {
    const shots = Array.from({ length: 12 }, (_, i) => ({ start: i * 10, end: i * 10 + 10, layout: "side", anchor: `a${i}`, visual: { kind: "title", text: "x" } })) as never;
    expect(lintWide(shots, 120).some((i) => i.message.includes("sparse"))).toBe(true);
  });
});

describe("chart and pipeline", () => {
  it("lands chart points and pipeline stages on their words", () => {
    const { shots, issues } = resolveShots(
      plan([
        { at: "If", layout: "split", visual: { kind: "chart", source: "Illustration", points: [{ label: "a", value: 1, at: "building" }, { label: "b", value: 2, at: "good" }] } },
        { at: "code", layout: "split", visual: { kind: "pipeline", stages: [{ label: "x", at: "review" }, {}] } },
      ]),
      words,
      5,
    );
    expect(issues).toEqual([]);
    expect(shots[0].visual?.times?.[1]).toBeCloseTo(8 * 0.3 - 0.05);
    expect(shots[1].visual?.times?.[0]).toBeCloseTo(10 * 0.3 - 0.05);
  });
});

describe("on camera", () => {
  it("finds talking-head stretches, splits at a cutaway and trims the edges", () => {
    // Two samples a second: on camera 0-6 s, a 1.5 s cutaway, on camera again 7.5-12 s.
    const dist = [...Array(12).fill(4), ...Array(3).fill(80), ...Array(9).fill(4)];
    expect(cameraRanges(dist, 2)).toEqual([[0.5, 5.5], [8, 11.5]]);
  });
  it("bridges a half-second blip and drops runs too short to hold a graphic", () => {
    expect(cameraRanges([4, 4, 4, 4, 80, 4, 4, 4, 4], 2)).toEqual([[0.5, 4]]);
    expect(cameraRanges([80, 4, 4, 80], 2)).toEqual([]);
  });
  it("errors on a graphic over b-roll or a screen recording, never on the plain picture", () => {
    const shot = (start: number, end: number, layout: "full" | "side" | "over") => ({ start, end, layout, anchor: `${start}`, visual: layout === "full" ? undefined : ({ kind: "title", text: "x" } as never) });
    const ranges: [number, number][] = [[10, 20]];
    expect(lintOnCamera([shot(0, 10, "full"), shot(11, 18, "side"), shot(18, 30, "full")], ranges)).toEqual([]);
    const bad = lintOnCamera([shot(5, 12, "over"), shot(25, 28, "side")], ranges);
    expect(bad.map((i) => i.level)).toEqual(["error", "error"]);
    expect(bad[0].message).toMatch(/not on camera.*10.0-20.0s/);
  });
});

describe("syncWords", () => {
  const said = ["has", "said", "that", "it", "will", "make", "the", "final", "result", "better."].map((text, i) => ({ text, start: 10 + i, end: 10.5 + i }));
  it("times each quote word by its spoken match, fuzzily, in order", () => {
    expect(syncWords("He estimates it makes the final result better", said, 0, 10, 30)).toEqual([10, 10, 13, 15, 16, 17, 18, 19]);
  });
  it("gives unsaid words the time of the word before", () => {
    expect(syncWords("the final result, roughly", said, 0, 10, 30)).toEqual([16, 17, 18, 18]);
  });
});

describe("shift", () => {
  it("moves a shot's start from its word, to land on a cut in the footage", () => {
    const words = ["one", "two", "three", "four"].map((text, i) => ({ text, start: i * 2, end: i * 2 + 1 }));
    const plan = Edit.parse({ title: "t", canvas: "youtube", face: { x: 0.5, y: 0.3, h: 0.3 }, shots: [{ at: "one", layout: "full" }, { at: "three", layout: "full", shift: -0.5 }] });
    const { shots } = resolveShots(plan, words, 10, 30);
    expect(shots[1].start).toBeCloseTo(3.467, 2);
  });
});

describe("cut-mode anchor collisions and clean lint/sfx edge cases", () => {
  const repWords = ["intro", "focus", "middle", "focus", "end"].map((text, i) => ({ text, start: i * 1, end: i * 1 + 0.8 }));

  it("never assigns two shots to the same word index after a cut-mode fallback rewinds cursor", () => {
    const p = plan([
      { at: "focus", layout: "full", hit: { text: "FIRST" } },
      { at: "intro", layout: "full" },
      { at: "focus", layout: "full", hit: { text: "SECOND" } },
    ]);
    const { shots, issues } = resolveShots(p, repWords, 6, 30, true);
    expect(issues).toEqual([]);
    expect(shots.map((s) => [s.anchor, s.start, s.hit?.text])).toEqual([
      ["intro", 0, undefined],
      ["focus", Math.round((1 - 0.05) * 30) / 30, "FIRST"],
      ["focus", Math.round((3 - 0.05) * 30) / 30, "SECOND"],
    ]);
  });

  it("drops a duplicate shot anchor with a warning when only one occurrence remains after rewind", () => {
    const single = ["intro", "focus", "end"].map((text, i) => ({ text, start: i * 1, end: i * 1 + 0.8 }));
    const p = plan([
      { at: "focus", layout: "full", hit: { text: "FIRST" } },
      { at: "intro", layout: "full" },
      { at: "focus", layout: "full", hit: { text: "SECOND" } },
    ]);
    const { shots, issues } = resolveShots(p, single, 4, 30, true);
    expect(shots.map((s) => [s.anchor, s.hit?.text])).toEqual([["intro", undefined], ["focus", "FIRST"]]);
    expect(issues.some((i) => i.level === "warn" && /focus/.test(i.message))).toBe(true);
  });

  it("skips s.keep shots in lintClean diagram hold checks", () => {
    const timed = ["a", "b", "c", "d", "e"].map((text, i) => ({ text, start: i * 1, end: i * 1 + 0.5 }));
    const p = Edit.parse({
      title: "t",
      style: "clean",
      shots: [
        { at: "a", layout: "diagram", visual: { kind: "custom", name: "x", at: ["b"] } },
        { at: "c", layout: "diagram", keep: true },
        { at: "e", layout: "split", visual: { kind: "custom", name: "y" } },
      ],
    });
    const { shots } = resolveShots(p, timed, 5);
    const holdWarnings = lintClean(shots, 5, false, { text: "a *b*" }, { title: "c" }).filter((i) => /holds still/.test(i.message));
    // Shot 2 (keep: true) should not produce its own hold warning.
    expect(holdWarnings.some((i) => /shot 2/.test(i.message))).toBe(false);
  });

  it("does not emit typing key SFX for code visuals with typed: false or blank lines", () => {
    const timed = ["a", "b", "c", "d"].map((text, i) => ({ text, start: i * 1, end: i * 1 + 0.5 }));
    const staticCode = resolveShots(
      plan([{ at: "a", layout: "split", visual: { kind: "code", file: "a.ts", typed: false, lines: [{ text: "const x = 1;" }, { text: "return x;" }] } }]),
      timed,
      4,
    ).shots;
    expect(cleanSfx(staticCode).filter((e) => e.kind === "key")).toEqual([]);

    const blankLines = resolveShots(
      plan([{ at: "a", layout: "split", visual: { kind: "code", file: "a.ts", typed: true, lines: [{ text: "" }, { text: "   " }] } }]),
      timed,
      4,
    ).shots;
    expect(cleanSfx(blankLines).filter((e) => e.kind === "key")).toEqual([]);

    const typedCode = resolveShots(
      plan([{ at: "a", layout: "split", visual: { kind: "code", file: "a.ts", typed: true, lines: [{ text: "const x = 1;" }, { text: "" }] } }]),
      timed,
      4,
    ).shots;
    const keys = cleanSfx(typedCode).filter((e) => e.kind === "key");
    expect(keys.length).toBeGreaterThan(0);
    // All keys should belong to line 0 (finishing well before line 1 starts).
    expect(keys.every((k) => k.t < 0.7)).toBe(true);
  });
});
