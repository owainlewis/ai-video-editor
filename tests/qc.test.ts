import { describe, expect, it } from "vitest";
import { contrast, droppedFrames, longestStill, type Measure, qcCover, qcHook, qcLayout, qcPlan, saidTwice, visualText, zoomSlivers } from "../engine/qc.ts";
import { resolveShots, zoomAt, zoomClashes } from "../engine/resolve.ts";
import { Edit, type Resolved, type ResolvedShot } from "../engine/schema.ts";

const size: [number, number] = [1920, 1080];
const text = (t: string, box: [number, number, number, number], extra: Partial<Measure["texts"][0]> = {}) => ({ text: t, box, size: 40, opacity: 1, color: "rgb(247, 243, 236)", block: Math.random(), ...extra });
const m = (texts: Measure["texts"], extra: Partial<Measure> = {}): Measure => ({ texts, marks: [], words: [], ...extra });
const msgs = (issues: { message: string }[]) => issues.map((i) => i.message).join("\n");

describe("qcLayout", () => {
  const reel: [number, number] = [1080, 1920];
  const panel: [number, number, number, number] = [0, 0, 1080, 864];

  it("warns when a label crowds a line in its diagram, and errors when it sits on one", () => {
    const label = text("own email", [600, 300, 200, 40], { label: true });
    const crowded = m([label], { edges: [{ points: [[592, 320]], opacity: 1 }] });
    expect(msgs(qcLayout(crowded, reel, "s"))).toMatch(/crowds a line/);
    const on = m([label], { edges: [{ points: [[598, 320]], opacity: 1 }] });
    expect(msgs(qcLayout(on, reel, "s"))).toMatch(/sits on a line/);
    const clear = m([label], { edges: [{ points: [[560, 320]], opacity: 1 }] });
    expect(msgs(qcLayout(clear, reel, "s"))).not.toMatch(/line/);
  });

  it("warns when a split's graphic huddles at the top of its panel", () => {
    const top = m([text("own email", [600, 140, 200, 40])], { edges: [{ points: [[300, 160], [800, 420]], opacity: 1 }] });
    const issues = msgs(qcLayout(top, reel, "s", undefined, false, panel));
    expect(issues).toMatch(/above the middle of its panel/);
    expect(issues).toMatch(/fills \d+% of its panel/);
    const filled = m([text("own email", [600, 120, 200, 40])], { edges: [{ points: [[300, 140], [800, 760]], opacity: 1 }] });
    expect(msgs(qcLayout(filled, reel, "s", undefined, false, panel))).not.toMatch(/panel/);
  });

  it("passes a centred, clear card", () => {
    expect(qcLayout(m([text("Title", [860, 500, 200, 48])]), size, "s", "#1B1B1A", true)).toEqual([]);
  });
  it("errors on text outside the safe area, low at the bottom included", () => {
    expect(msgs(qcLayout(m([text("Missed in review", [28, 599, 506, 48])]), size, "s"))).toMatch(/outside the safe area/);
    expect(msgs(qcLayout(m([text("source", [900, 1000, 120, 30])]), size, "s"))).toMatch(/outside the safe area/);
  });
  it("errors when text touches a line or dot, or another text", () => {
    expect(msgs(qcLayout(m([text("2,500", [200, 400, 80, 30])], { marks: [{ box: [200, 432, 600, 2], opacity: 1 }] }), size, "s"))).toMatch(/touches a line/);
    expect(msgs(qcLayout(m([text("a", [500, 500, 100, 40]), text("b", [550, 510, 100, 40])]), size, "s"))).toMatch(/overlaps/);
  });
  it("errors when a label sits on a diagram's line, not when it sits clear or inside a ring", () => {
    const line = { points: [[100, 100], [200, 200], [300, 300]], opacity: 1 };
    const ring = { points: [[400, 400], [600, 400], [600, 600], [400, 600]], opacity: 1 };
    const label = text("Plan", [180, 180, 60, 30], { label: true });
    expect(msgs(qcLayout(m([label], { edges: [line] }), size, "s"))).toMatch(/sits on a line or shape/);
    expect(msgs(qcLayout(m([text("Plan", [700, 180, 60, 30], { label: true })], { edges: [line] }), size, "s"))).not.toMatch(/sits on/);
    expect(msgs(qcLayout(m([text("You", [480, 490, 40, 30], { label: true })], { edges: [ring] }), size, "s"))).not.toMatch(/sits on/);
  });
  it("warns on a crowded diagram and on long labels", () => {
    const six = Array.from({ length: 6 }, (_, i) => text(`L${i}`, [200 + i * 200, 300, 60, 30], { label: true }));
    expect(msgs(qcLayout(m(six), size, "s"))).toMatch(/6 labels at once/);
    expect(msgs(qcLayout(m(six.slice(0, 5)), size, "s"))).not.toMatch(/labels at once/);
    expect(msgs(qcLayout(m([text("the plan is written here", [400, 300, 300, 30], { label: true })]), size, "s"))).toMatch(/over three words/);
  });
  it("lets inline runs in one block sit inside their sentence (a `code` pill)", () => {
    expect(msgs(qcLayout(m([text("Generated files under and any file", [400, 500, 800, 80], { block: 1 }), text("src/gen/", [700, 505, 110, 30], { block: 1 })]), size, "s"))).not.toMatch(/overlaps/);
  });
  it("warns when two pieces of text sit jammed together on a line", () => {
    expect(msgs(qcLayout(m([text("12", [600, 300, 400, 300], { size: 500 }), text("x", [1002, 300, 200, 300], { size: 500 })]), size, "s"))).toMatch(/very tight/);
  });
  it("warns on a one-word last line in a longer title, not on a two-word label", () => {
    const words = (block: number, tops: number[]) => tops.map((top) => ({ block, top, h: 50 }));
    expect(msgs(qcLayout(m([text("Six levels of AI code review", [700, 300, 500, 120], { block: 1 })], { words: words(1, [300, 300, 300, 300, 300, 370]) }), size, "s"))).toMatch(/one word on its own/);
    expect(qcLayout(m([text("Documentation change", [700, 300, 300, 120], { block: 2 })], { words: words(2, [300, 370]) }), size, "s")).toEqual([]);
  });
  it("warns when a full-frame card sits off centre, counting everything drawn", () => {
    expect(msgs(qcLayout(m([text("Mistakes become evals", [538, 148, 844, 35])], { paint: [[208, 395, 152, 152]] }), size, "s", undefined, true))).toMatch(/above centre/);
  });
  it("errors on nearly invisible text, warns on low contrast, leaves faded items alone", () => {
    const on = (color: string, opacity = 1) => qcLayout(m([text("01", [860, 500, 60, 40], { color, opacity })]), size, "s", "#0B0B0B");
    expect(on("rgb(46, 46, 44)").map((i) => i.level)).toEqual(["error"]);
    expect(msgs(on("rgb(46, 46, 44)"))).toMatch(/nearly invisible \(1\.\d:1\)/);
    expect(on("rgb(80, 80, 78)").map((i) => i.level)).toEqual(["warn"]);
    expect(on("rgb(156, 156, 152)")).toEqual([]);
    // A list's earlier rows fade on purpose; only what is meant to be read is judged.
    expect(on("rgb(46, 46, 44)", 0.5)).toEqual([]);
  });
  it("measures contrast", () => {
    expect(contrast([247, 243, 236], [27, 27, 26])).toBeGreaterThan(10);
    expect(contrast([40, 40, 40], [27, 27, 26])).toBeLessThan(1.5);
  });
  it("handles rgba() alpha and 3-digit hex backgrounds in contrast checks", () => {
    // Low-alpha white on dark background is nearly invisible, not 19:1.
    const faintRgba = qcLayout(m([text("01", [860, 500, 60, 40], { color: "rgba(255, 255, 255, 0.15)", opacity: 1 })]), size, "s", "#0B0B0B");
    expect(msgs(faintRgba)).toMatch(/nearly invisible/);
    // 3-digit hex backgrounds (#fff, #000) parse cleanly without NaN.
    const whiteOnWhite = qcLayout(m([text("01", [860, 500, 60, 40], { color: "rgb(255, 255, 255)", opacity: 1 })]), size, "s", "#fff");
    expect(msgs(whiteOnWhite)).toMatch(/nearly invisible/);
    const blackOnWhite = qcLayout(m([text("01", [860, 500, 60, 40], { color: "rgb(0, 0, 0)", opacity: 1 })]), size, "s", "#fff");
    expect(blackOnWhite).toEqual([]);
    // Transparent t.under composites over bg instead of acting like opaque black.
    const transparentUnder = qcLayout(m([text("01", [860, 500, 60, 40], { color: "rgb(255, 255, 255)", under: "rgba(0, 0, 0, 0)", opacity: 1 })]), size, "s", "#fff");
    expect(msgs(transparentUnder)).toMatch(/nearly invisible/);
  });
});

describe("qcPlan", () => {
  const shot = (o: Partial<ResolvedShot>): ResolvedShot => ({ start: 0, end: 1, layout: "full", anchor: "a", ...o }) as ResolvedShot;
  const plan = (shots: ResolvedShot[]) => ({ shots } as unknown as Resolved);
  const words = [{ text: "about", start: 9, end: 9.3 }, { text: "90", start: 10, end: 10.3 }];
  it("warns when a graphic lingers after its last part lands", () => {
    const r = plan([shot({ start: 10, end: 20, layout: "media", visual: { kind: "list", items: [{ text: "One" }, { text: "Two" }], preview: false, times: [10.2, 11] } as never }), shot({ start: 20, end: 30 })]);
    expect(msgs(qcPlan(r, words, []))).toMatch(/lingers 9.0s/);
  });
  it("warns on a number nobody said, but not on one that was", () => {
    const said = plan([shot({ start: 10, end: 13, layout: "media", visual: { kind: "title", text: "90 percent" } as never }), shot({ start: 13, end: 20 })]);
    expect(msgs(qcPlan(said, words, []))).not.toMatch(/not said/);
    const unsaid = plan([shot({ start: 10, end: 13, layout: "media", visual: { kind: "title", text: "75 percent" } as never }), shot({ start: 13, end: 20 })]);
    expect(msgs(qcPlan(unsaid, words, []))).toMatch(/shows 75/);
  });
  it("warns on two full-frame cards back to back, and errors on an overlay across a cut", () => {
    const r = plan([shot({ start: 0, end: 3, layout: "media", visual: { kind: "title", text: "One" } as never }), shot({ start: 3, end: 6, layout: "media", visual: { kind: "title", text: "Two" } as never }), shot({ start: 6, end: 9, layout: "over", visual: { kind: "title", text: "Three" } as never })]);
    const out = msgs(qcPlan(r, words, [], [7.5]));
    expect(out).toMatch(/another full-frame card/);
    expect(out).toMatch(/cut in the footage at 7.50s/);
  });
  it("reads every piece of text a visual shows", () => {
    expect(visualText({ kind: "compare", left: { label: "A", text: "B" }, right: { label: "C", text: "*D*", at: "x" } })).toEqual(["A", "B", "C", "D"]);
  });
  it("inspects numeric values in chart, odometer, ring, meter, and waffle visuals", () => {
    const visuals = [
      { kind: "chart", type: "bar", points: [{ label: "Old", value: 42 }, { label: "New", value: 88 }], source: "Bench" },
      { kind: "odometer", steps: [{ value: 120 }, { value: 340 }], label: "Users" },
      { kind: "ring", value: 65, label: "Adoption", source: "Survey" },
      { kind: "meter", value: 73, max: 100, label: "Score", source: "Report" },
      { kind: "waffle", value: 37, label: "Teams", source: "Poll" },
    ];
    for (const [v, expected] of [
      [visuals[0], "42"],
      [visuals[1], "340"],
      [visuals[2], "65"],
      [visuals[3], "73"],
      [visuals[4], "37"],
    ] as const) {
      expect(visualText(v)).toContain(expected);
      const r = plan([shot({ start: 10, end: 13, layout: "media", visual: v as never }), shot({ start: 13, end: 20 })]);
      expect(msgs(qcPlan(r, words, []))).toMatch(new RegExp(`shows ${expected}`));
    }
    // meter.max should not cause a false unsaid-number warning when value is said.
    const meterSaid = plan([shot({ start: 10, end: 13, layout: "media", visual: { kind: "meter", value: 90, max: 100, label: "Score", source: "Report" } as never }), shot({ start: 13, end: 20 })]);
    expect(msgs(qcPlan(meterSaid, words, []))).not.toMatch(/shows 100/);
  });
  it("skips non-visible metadata keys so they do not inflate word counts or trigger false number warnings", () => {
    const meta = visualText({
      kind: "image",
      frame: "browser",
      url: "https://example.com/v2/3000",
      icon: "logo:github",
      size: [1920, 1080],
      title: "Docs",
    });
    expect(meta).toEqual(["Docs"]);
    const appMeta = visualText({
      kind: "claudeapp",
      app: "claude-code",
      mode: "chat",
      theme: "dark",
      view: "chat",
      backdrop: "dots",
      cwd: "~/project-2",
      model: "Opus 5.5",
      effort: "High",
      id: "node-7",
      name: "demo-9",
      quad: "tl",
      steps: [{ type: "text", text: "Hello" }],
    });
    expect(appMeta).toEqual(["Hello"]);
  });
  it("uses lastKept consistently across qcPlan checks for keep chains", () => {
    // Reading time spans the whole keep chain (3s total for 6 words is enough, even though shot 0 is 1s).
    const reading = plan([
      shot({ start: 0, end: 1, layout: "media", visual: { kind: "title", text: "one two three four five six" } as never }),
      shot({ start: 1, end: 4, layout: "media", keep: true, visual: { kind: "title", text: "one two three four five six" } as never }),
    ]);
    expect(msgs(qcPlan(reading, [], []))).not.toMatch(/to read/);

    // Lingering checks end of keep chain (lingers 6s after last reveal at 1s).
    const lingering = plan([
      shot({ start: 0, end: 2, layout: "media", visual: { kind: "list", items: [{ text: "A" }, { text: "B" }], times: [0.2, 1.0] } as never }),
      shot({ start: 2, end: 7, layout: "media", keep: true, visual: { kind: "list", items: [{ text: "A" }, { text: "B" }], times: [0.2, 1.0] } as never }),
    ]);
    expect(msgs(qcPlan(lingering, [], []))).toMatch(/lingers 6\.0s/);

    // Back-to-back full-frame media cards detected right after a keep chain.
    const backToBack = plan([
      shot({ start: 0, end: 2, layout: "media", visual: { kind: "title", text: "One" } as never }),
      shot({ start: 2, end: 4, layout: "media", keep: true, visual: { kind: "title", text: "One" } as never }),
      shot({ start: 4, end: 6, layout: "media", visual: { kind: "title", text: "Two" } as never }),
    ]);
    expect(msgs(qcPlan(backToBack, [], []))).toMatch(/another full-frame card/);

    // Overlay running over a cut during its keep shot is flagged.
    const overCut = plan([
      shot({ start: 0, end: 2, layout: "over", visual: { kind: "title", text: "Hi" } as never }),
      shot({ start: 2, end: 5, layout: "over", keep: true, visual: { kind: "title", text: "Hi" } as never }),
    ]);
    expect(msgs(qcPlan(overCut, [], [], [3.5]))).toMatch(/cut in the footage at 3\.50s/);
  });
  it("aligns shot notes via ResolvedShot.note even when cut mode reorders or prepends shots", () => {
    const cutWords = ["alpha", "beta", "gamma", "delta"].map((t, i) => ({ text: t, start: i * 1, end: i * 1 + 0.6 }));
    // Plan order: gamma (has note for 75) then beta (no note, shows 75).
    // In the cut, "alpha" opens (synthetic "start" shot prepended), then "beta", then "gamma".
    const edit = Edit.parse({
      title: "t",
      face: { x: 0.5, y: 0.3, h: 0.2 },
      shots: [
        { at: "gamma", layout: "media", note: "from report: 75%", visual: { kind: "title", text: "75 percent" } },
        { at: "beta", layout: "media", visual: { kind: "title", text: "75 percent" } },
      ],
    });
    const { shots } = resolveShots(edit, cutWords, 5, 30, true);
    expect(shots.map((s) => [s.anchor, s.note])).toEqual([
      ["", undefined],
      ["beta", undefined],
      ["gamma", "from report: 75%"],
    ]);
    const issues = qcPlan({ shots } as unknown as Resolved, cutWords, []);
    // "beta" has no note -> warns on 75; "gamma" has its own note -> does NOT warn on 75.
    expect(issues.some((i) => i.message.includes('"beta"') && i.message.includes("shows 75"))).toBe(true);
    expect(issues.some((i) => i.message.includes('"gamma"') && i.message.includes("shows 75"))).toBe(false);
  });
});

describe("qcLayout: clipped and touching letters", () => {
  it("errors on text cut off by its container", () => {
    expect(msgs(qcLayout(m([text("0", [600, 300, 140, 200], { clipped: true })]), size, "s"))).toMatch(/cut off/);
  });
  it("errors when big letters from separate pieces of text touch", () => {
    expect(msgs(qcLayout(m([text("5", [600, 300, 140, 200], { size: 260 }), text("0", [740, 300, 140, 200], { size: 260 })]), size, "s"))).toMatch(/touch/);
  });
});

describe("saidTwice", () => {
  const take = "so before they open a pull request they run a local review then a second agent reviews the code with fresh context".split(" ");
  const filler = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`);
  const at = (texts: string[], start: number) => texts.map((text, i) => ({ text, start: start + i * 0.4, end: start + i * 0.4 + 0.3 }));
  const words = [...at(take, 10), ...at(filler(150), 20), ...at(take, 100)];
  it("flags a section said twice", () => {
    expect(saidTwice(words)).toHaveLength(1);
  });
  it("is quiet when one take is removed", () => {
    expect(saidTwice(words, [[9, 19]])).toEqual([]);
  });
});

describe("parts that are never seen", () => {
  it("errors when a part lands as its graphic ends", async () => {
    const { qcPlan } = await import("../engine/qc.ts");
    const shot = (start: number, end: number, times: number[]) => ({ start, end, layout: "media" as const, anchor: "x", visual: { kind: "focus", items: [{ text: "A" }, { text: "B" }], times } as never });
    const r = { shots: [shot(0, 4, [0.5, 3.9])] } as never;
    expect(qcPlan(r, [], []).some((i) => /never seen/.test(i.message))).toBe(true);
    const ok = { shots: [shot(0, 4, [0.5, 2])] } as never;
    expect(qcPlan(ok, [], []).some((i) => /never seen/.test(i.message))).toBe(false);
  });
  it("allows a list that carries on: a part said in a later graphic lands there", async () => {
    const { qcPlan } = await import("../engine/qc.ts");
    const shot = (start: number, end: number, times: number[], kind = "checklist") => ({ start, end, layout: "media" as const, anchor: "x", visual: { kind, items: [{ text: "A" }, { text: "B" }], times } as never });
    const seen = (shots: unknown[]) => qcPlan({ shots } as never, [], []).some((i) => /never seen/.test(i.message));
    expect(seen([shot(0, 4, [1, 11]), shot(10, 14, [10, 11])])).toBe(false);
    // Still an error when nothing later lands it: no such part, or the later graphic has gone by then.
    expect(seen([shot(0, 4, [1, 11]), shot(10, 14, [10, 12])])).toBe(true);
    expect(seen([shot(0, 4, [1, 11]), shot(9, 10, [9, 11])])).toBe(true);
    expect(seen([shot(0, 4, [1, 11]), shot(10, 14, [10, 11], "list")])).toBe(true);
  });
});

describe("recorded screens", () => {
  it("finds the longest still stretch", () => {
    expect(longestStill([1, 0, 0, 0, 1, 0, 1], 10)).toEqual({ secs: 0.3, at: 0.1 });
  });
  it("counts a zoom as movement", () => {
    expect(longestStill([0, 0, 0, 0], 10, (t) => t >= 0.2).secs).toBeCloseTo(0.2);
  });
  it("eases a zoom in and holds it", () => {
    const zooms = [{ t: 1, x: 0.2, y: 0.4, s: 1.5, ms: 400 }];
    expect(zoomAt(zooms, 0.5)).toEqual({ s: 1, tx: 0, ty: 0 });
    expect(zoomAt(zooms, 1.2).s).toBeCloseTo(1.25);
    expect(zoomAt(zooms, 3).s).toBe(1.5);
    expect(zoomAt(zooms, 3).tx).toBe(0);
    expect(zoomAt(zooms, 3).ty).toBeCloseTo(-0.1);
  });
  it("moves a zoom in one straight line, without a wobble or a lurch", () => {
    const zooms = [{ t: 0, x: 0.26, y: 0.301, s: 2, ms: 450 }];
    const end = zoomAt(zooms, 1);
    for (let i = 0; i < 15; i++) {
      // The offsets advance in step with the scale, so the camera never reverses or sticks.
      const z = zoomAt(zooms, i / 30);
      expect(z.tx).toBeCloseTo(end.tx * (z.s - 1), 6);
      expect(z.ty).toBeCloseTo(end.ty * (z.s - 1), 6);
    }
  });
  it("flags a scrap of text at the side of a zoom's frame, and nothing it crops on purpose", () => {
    const zoom = { t: 0, x: 0.75, y: 0.4, s: 2, ms: 0 }; // Shows x 400 to 800 and y 107 to 462.
    const page = { width: 800, height: 711 };
    const line = (text: string, left: number, right: number, top = 200) => ({ text, left, right, top, bottom: top + 20 });
    const lines = [line("scrap", 320, 420), line("half", 350, 450), line("inside", 500, 700), line("above", 320, 420, 10), line("both sides", 300, 810)];
    expect(zoomSlivers(lines, zoom, page).map((l) => l.text)).toEqual(["scrap"]);
  });
  it("finds a hole in the frames while the page moves, but not in a move's slow ends", () => {
    const every = (from: number, to: number) => Array.from({ length: Math.round((to - from) * 60) }, (_, i) => from + i / 60);
    expect(droppedFrames(every(1, 2), [[1, 2]])).toEqual([]);
    const hole = droppedFrames([...every(1, 1.4), ...every(1.6, 2)], [[1, 2]]);
    expect(hole).toHaveLength(1);
    expect(hole[0].secs).toBeGreaterThan(0.2);
    expect(droppedFrames(every(1, 1.85), [[1, 2]])).toEqual([]);
    expect(droppedFrames([], [[1, 2]])[0].secs).toBeCloseTo(0.6);
  });
  it("flags a zoom reversed before it settles, but not one ended by a hard cut", () => {
    const zoom = { t: 1, x: 0.5, y: 0.4, s: 1.5, ms: 600 };
    expect(zoomClashes([zoom, { t: 1.4, x: 0.5, y: 0, s: 1, ms: 300 }])).toEqual([zoom]);
    expect(zoomClashes([zoom, { t: 1.4, x: 0.5, y: 0, s: 1, ms: 0 }])).toEqual([]);
    expect(zoomClashes([zoom, { t: 2, x: 0.5, y: 0, s: 1, ms: 500 }])).toEqual([]);
  });
});

describe("qcHook", () => {
  const reel: [number, number] = [1080, 1920];
  const ink = [14, 22, 18];
  const hook = (box: [number, number, number, number], extra: Partial<Measure["texts"][0]> = {}) => text("Google EGM helps you", box, { block: 1, size: 80, color: "rgb(255, 255, 255)", hook: true, ...extra });
  const lines = (n: number) => Array.from({ length: n }, (_, k) => [0, 1, 2].map(() => ({ block: 1, top: 130 + k * 85, h: 80 }))).flat();

  it("passes two clear lines at the top of an ink panel", () => {
    expect(qcHook(m([hook([140, 130, 800, 160])], { words: lines(2) }), reel, "h", ink)).toEqual([]);
  });

  it("errors when the hook is missing, outside the safe area, or on the caption, the panel or the face", () => {
    expect(msgs(qcHook(m([]), reel, "h", ink))).toMatch(/not on screen/);
    expect(msgs(qcHook(m([hook([140, 40, 800, 160])]), reel, "h", ink))).toMatch(/safe area/);
    expect(msgs(qcHook(m([hook([140, 130, 800, 160]), text("egm", [400, 250, 200, 100])]), reel, "h", ink))).toMatch(/runs into "egm"/);
    expect(msgs(qcHook(m([hook([140, 130, 800, 160])], { paint: [[60, 200, 960, 600]] }), reel, "h", ink))).toMatch(/panel's contents/);
    expect(msgs(qcHook(m([hook([140, 130, 800, 160])], { faces: [[300, 260, 500, 600]] }), reel, "h", ink))).toMatch(/sits on the face/);
  });

  it("warns over two lines and errors when it cannot be read", () => {
    expect(msgs(qcHook(m([hook([140, 130, 800, 250])], { words: lines(3) }), reel, "h", ink))).toMatch(/wraps to 3 lines/);
    expect(qcHook(m([hook([140, 130, 800, 160])]), reel, "h", [235, 235, 230])[0].level).toBe("error");
    expect(qcHook(m([hook([140, 130, 800, 160], { color: "rgba(255, 255, 255, 0.2)" })]), reel, "h", ink)[0].level).toBe("error");
  });
});

describe("qcCover", () => {
  const reel: [number, number] = [1080, 1920];
  const band = { top: 240, height: 1440 };
  const title = (box: [number, number, number, number]) => text("Google's New Tool", box, { block: 1, size: 96, cover: true });
  const lines = (n: number) => Array.from({ length: n }, (_, k) => [0, 1, 2].map(() => ({ block: 1, top: 1240 + k * 100, h: 96 }))).flat();

  it("passes a two-line title inside the grid's crop", () => {
    expect(qcCover(m([title([80, 1240, 920, 200])], { words: lines(2) }), reel, band)).toEqual([]);
  });

  it("errors outside the crop, and warns past two lines", () => {
    expect(msgs(qcCover(m([title([80, 1640, 920, 200])]), reel, band))).toMatch(/3:4 crop/);
    expect(msgs(qcCover(m([title([80, 1240, 920, 300])], { words: lines(3) }), reel, band, 2))).toMatch(/3 lines/);
    expect(msgs(qcCover(m([]), reel, band))).toMatch(/not on screen/);
  });
});
