import { describe, expect, it } from "vitest";
import { Visual } from "../engine/schema.ts";
import { CAMERA, cameraAt, cameraKeys, FLOW, flowAnchors, flowBeats, flowIssues, flowShift, flowTimes, layoutFlow, SHIFT, textWidth, type Box, type Flow, type FlowLayout } from "../engine/flow.ts";
import { CODE, codeBeats, codeChars, codeIssues, codeLayout, codePans, codeTimes, langOf, tokenize, typeSecs, type Code } from "../engine/code.ts";
import { resolveShots, cleanSfx } from "../engine/resolve.ts";
import { Edit } from "../engine/schema.ts";
import { cards } from "../styles/blueprint/style.ts";
import { atMax } from "../styles/catalog.ts";

const flow = (shape: Flow["shape"], labels: string[], extra: Partial<Flow["nodes"][number]>[] = []) =>
  Visual.parse({ kind: "flow", shape, nodes: labels.map((label, i) => ({ label, ...extra[i] })) }) as Flow;

// The boxes the kit is drawn in: a split's panel, the panel under the hook, full frame, YouTube's side.
const BOXES: [string, number, number][] = [
  ["split", 960, 724],
  ["hooked", 960, 494],
  ["full", 960, 1180],
  ["side", 1350, 860],
];

const overlaps = (a: Box, b: Box) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0.5 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0.5;
// Distance from a point to a segment.
const dist = ([px, py]: number[], [ax, ay]: number[], [bx, by]: number[]) => {
  const [dx, dy] = [bx - ax, by - ay];
  const u = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(px - (ax + u * dx), py - (ay + u * dy));
};
// The nearest any point of a box comes to a polyline.
const boxToPath = (b: Box, pts: [number, number][]) => {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [a, c] = [pts[i - 1], pts[i]];
    for (let s = 0; s <= 40; s++) {
      const p = [a[0] + ((c[0] - a[0]) * s) / 40, a[1] + ((c[1] - a[1]) * s) / 40];
      const dx = Math.max(b.x - p[0], 0, p[0] - (b.x + b.w)), dy = Math.max(b.y - p[1], 0, p[1] - (b.y + b.h));
      best = Math.min(best, Math.hypot(dx, dy));
    }
  }
  return best;
};

// What the layout engine promises, for any layout in any box.
// `curved`: a cycle, whose arrows follow its ring rather than running straight or in right angles.
const guarantees = (L: FlowLayout, w: number, h: number, label: string, curved = false) => {
  expect(L.fits, `${label} fits`).toBe(true);
  const parts: Box[] = [...L.cards, ...L.items, ...L.arrows.flatMap((a) => (a.label ? [a.label] : []))];
  // Inside its box.
  for (const b of parts) {
    expect(b.x, `${label} left`).toBeGreaterThanOrEqual(-0.5);
    expect(b.y, `${label} top`).toBeGreaterThanOrEqual(-0.5);
    expect(b.x + b.w, `${label} right`).toBeLessThanOrEqual(w + 0.5);
    expect(b.y + b.h, `${label} bottom`).toBeLessThanOrEqual(h + 0.5);
  }
  // Nothing overlaps anything else.
  for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) expect(overlaps(parts[i], parts[j]), `${label} parts ${i} and ${j} overlap`).toBe(false);
  // Every card is one size. A cycle's hub is its own size: it is the loop, not a step in it.
  const same = curved ? L.cards.slice(1) : L.cards;
  for (const c of same) expect([Math.round(c.w), Math.round(c.h)], label).toEqual([Math.round(same[0].w), Math.round(same[0].h)]);
  // Fills the box and sits in its middle.
  expect(L.bounds.h / h, `${label} fills its height`).toBeGreaterThanOrEqual(FLOW.fill - 0.25);
  expect(Math.abs(L.bounds.y + L.bounds.h / 2 - h / 2), `${label} centred down`).toBeLessThan(1);
  expect(Math.abs(L.bounds.x + L.bounds.w / 2 - w / 2), `${label} centred across`).toBeLessThan(1);
  // Arrows run straight or in right angles, end clear of the cards, and every label is clear of every line.
  for (const a of L.arrows) {
    for (let i = 1; i < a.points.length; i++) {
      const [p, q] = [a.points[i - 1], a.points[i]];
      if (!curved) expect(Math.abs(p[0] - q[0]) < 0.01 || Math.abs(p[1] - q[1]) < 0.01, `${label} arrow segment is axis-aligned`).toBe(true);
    }
    for (const c of L.cards) expect(boxToPath(c, a.points), `${label} arrow clear of a card`).toBeGreaterThanOrEqual(FLOW.inset - 0.5);
    for (const o of L.arrows) if (o.label) expect(boxToPath(o.label, a.points), `${label} "${o.label.text}" clear of an arrow`).toBeGreaterThanOrEqual(FLOW.clear - 0.5);
  }
  // Type stays readable.
  expect(L.size).toBeGreaterThanOrEqual(FLOW.min);
  expect(L.sub).toBeGreaterThanOrEqual(24);
};

describe("the flow layout engine", () => {
  it("sets a row's cards with equal gaps, one size, centred", () => {
    const L = layoutFlow(flow("row", ["Plan", "Build", "Review"]), 960, 724);
    const gaps = L.cards.slice(1).map((c, i) => c.x - (L.cards[i].x + L.cards[i].w));
    expect(gaps[0]).toBeCloseTo(gaps[1]);
    expect(L.cards.every((c) => c.y === L.cards[0].y)).toBe(true);
    expect(L.arrows).toHaveLength(2);
    // Each arrow is a straight line across the gap, `inset` from each card.
    L.arrows.forEach((a, i) => {
      expect(a.points).toHaveLength(2);
      expect(a.points[0][0] - (L.cards[i].x + L.cards[i].w)).toBeCloseTo(FLOW.inset);
      expect(L.cards[i + 1].x - a.points[1][0]).toBeCloseTo(FLOW.inset);
    });
    guarantees(L, 960, 724, "row");
  });

  it("stacks a column with equal gaps and wide cards", () => {
    const L = layoutFlow(flow("column", ["Issue", "Agent", "Review"]), 960, 724);
    expect(L.axis).toBe("y");
    expect(L.cards[0].mode).toBe("strip");
    const gaps = L.cards.slice(1).map((c, i) => c.y - (L.cards[i].y + L.cards[i].h));
    expect(gaps[0]).toBeCloseTo(gaps[1]);
    guarantees(L, 960, 724, "column");
  });

  it("branches a fan-out from the first node and a fan-in into the last, in right angles", () => {
    const out = layoutFlow(flow("fan-out", ["Lead", "Search", "Code", "Tests"]), 960, 724);
    expect(out.arrows.map((a) => [a.from, a.to])).toEqual([[0, 1], [0, 2], [0, 3]]);
    expect(out.arrows.some((a) => a.points.length === 4)).toBe(true);
    guarantees(out, 960, 724, "fan-out");
    const into = layoutFlow(flow("fan-in", ["Docs", "Code", "Tickets", "Context"]), 960, 724);
    expect(into.arrows.map((a) => [a.from, a.to])).toEqual([[0, 3], [1, 3], [2, 3]]);
    guarantees(into, 960, 724, "fan-in");
  });

  it("makes room for arrow labels, clear of every line", () => {
    const v = flow("row", ["You", "Agent", "Repo"], [{}, { arrow: { label: "task" } }, { arrow: { label: "pull request" } }]);
    const L = layoutFlow(v, 960, 724);
    const gap = L.cards[1].x - (L.cards[0].x + L.cards[0].w);
    expect(gap).toBeGreaterThanOrEqual(textWidth("pull request", L.arrows[1].label!.size, false) + 2 * FLOW.clear - 0.5);
    guarantees(L, 960, 724, "row with labels");
    const fan = layoutFlow(flow("fan-out", ["Lead", "A", "B", "C"], [{}, { arrow: { label: "plan.md" } }, { arrow: { label: "plan.md" } }, { arrow: { label: "plan.md" } }]), 960, 724);
    guarantees(fan, 960, 724, "fan with labels");
  });

  it("picks the larger type when a shape can lie either way", () => {
    const v = flow("before-after", ["Copy and paste", "One command"]);
    const L = layoutFlow(v, 960, 724);
    expect(L.size).toBeGreaterThanOrEqual(layoutFlow({ ...v, shape: "row" }, 960, 724).size);
    guarantees(L, 960, 724, "before-after");
  });

  it("lines up a versus's rows across its two columns", () => {
    const v = Visual.parse({ kind: "flow", shape: "versus", nodes: [{ label: "A", items: [{ text: "One" }, { text: "Two" }] }, { label: "B", items: [{ text: "Uno" }, { text: "Dos and a much longer point" }] }] }) as Flow;
    const L = layoutFlow(v, 960, 724);
    const row = (k: number) => L.items.filter((i) => i.item === k);
    for (const k of [0, 1]) expect(row(k)[0].y).toBeCloseTo(row(k)[1].y);
    expect(L.vs).toBeDefined();
    guarantees(L, 960, 724, "versus");
  });

  it("turns a column the other way when it cannot fit the short panel under the hook", () => {
    const L = layoutFlow(flow("column", ["Bug report", "Agent", "Review"], [{ sub: "a user finds it" }, { sub: "fixes it" }, { sub: "checks it" }]), 960, 494);
    expect(L.fits).toBe(true);
    guarantees(L, 960, 494, "column under the hook");
  });

  // Every flow card's sample and its longest text, in every box it is drawn in.
  for (const c of cards.filter((x) => x.kind === "flow"))
    for (const longest of [false, true])
      for (const [name, w, h] of BOXES)
        it(`${c.id} ${longest ? "at its limits" : "sample"} lays out in the ${name} box`, () => {
          const v = Visual.parse((longest ? atMax(c) : c.sample)!.visual) as Flow;
          const L = layoutFlow(v, w, h);
          guarantees(L, w, h, `${c.id} ${name}`, v.shape === "cycle");
          // The split panel is what QC judges: the graphic fills at least 45% of the 864 px panel.
          if (name === "split") expect(L.bounds.h, `${c.id} fills the split panel`).toBeGreaterThanOrEqual(0.45 * 864);
        });
});

describe("flow timing", () => {
  it("lands nodes on their times, arrows with the node they reach, and spaces arrows that would land together", () => {
    const v = flow("fan-in", ["A", "B", "C", "Hub"]);
    const b = flowBeats(v, 0, [1, 2, 3, 4]);
    expect(b.nodes).toEqual([1, 2, 3, 4]);
    // Every arrow into the hub draws as it lands, one after another.
    expect(b.arrows.map((a) => +a.t.toFixed(2))).toEqual([4, 4.12, 4.24]);
  });
  it("draws an arrow on its own word when it has one", () => {
    const v = flow("row", ["A", "B"], [{}, { arrow: { at: "passes" } }]);
    // Slots: node A, node B, B's arrow.
    expect(flowBeats(v, 0, [1, 2, 1.5]).arrows[0].t).toBe(1.5);
    expect(flowTimes(v, 0, [1, 2, 1.5])).toEqual([1, 2, 1.5]);
    // Without a word, the arrow's time becomes the node's, so checks and sounds see when it draws.
    const plain = flow("row", ["A", "B"], [{}, { arrow: { label: "x" } }]);
    expect(flowTimes(plain, 0, [1, 2, 0.2])).toEqual([1, 2, 2]);
  });
  it("keeps what has landed centred along the flow, and ends on the layout", () => {
    const v = flow("row", ["One", "Two", "Three"]);
    const L = layoutFlow(v, 960, 700);
    const times = [0, 2, 4];
    const mid = (i: number) => L.cards[i].x + L.cards[i].w / 2;
    // Alone, the first card sits in the middle of the diagram.
    expect(mid(0) + flowShift(v, L, 0, times, 1).x).toBeCloseTo(L.bounds.x + L.bounds.w / 2);
    // Two cards: the pair is centred once the move is done.
    expect((mid(0) + mid(1)) / 2 + flowShift(v, L, 0, times, 3).x).toBeCloseTo(L.bounds.x + L.bounds.w / 2);
    // Mid move it is between the two, and nothing moves across the flow.
    const half = flowShift(v, L, 0, times, 2 - SHIFT / 2);
    expect(half.x).toBeGreaterThan(flowShift(v, L, 0, times, 3).x);
    expect(half.x).toBeLessThan(flowShift(v, L, 0, times, 1).x);
    expect(half.y).toBe(0);
    // The move is over as the last card lands, so it draws in on the layout.
    expect(flowShift(v, L, 0, times, 4)).toEqual({ x: 0, y: 0 });
    // A travelling camera frames the parts itself.
    expect(flowShift({ ...v, camera: "travel" }, L, 0, times, 1)).toEqual({ x: 0, y: 0 });
  });
  it("strikes the old one in a before/after as the new one lands", () => {
    expect(flowBeats(flow("before-after", ["Old", "New"]), 0, [0.5, 2.5]).strike).toBe(2.5);
  });
  it("resolves every part of a flow on its spoken word, items searched per column", () => {
    const words = "Claude runs in your terminal while Codex runs in the cloud".split(" ").map((text, i) => ({ text, start: i, end: i + 0.8 }));
    const plan = Edit.parse({ title: "t", face: { x: 0.5, y: 0.2, h: 0.3 }, shots: [{ at: "Claude", layout: "split", visual: { kind: "flow", shape: "versus", nodes: [{ label: "Claude", at: "Claude", items: [{ text: "Terminal", at: "terminal" }] }, { label: "Codex", at: "Codex", items: [{ text: "Cloud", at: "cloud" }] }] } }] });
    const { shots, issues } = resolveShots(plan, words, 12);
    expect(issues).toEqual([]);
    expect(shots[0].visual?.times?.map((t) => Math.round(t))).toEqual([0, 6, 4, 10]);
    // A tick for each node and item, bar the node already there on the reel's first frame.
    expect(cleanSfx(shots).filter((e) => e.kind === "pop")).toHaveLength(3);
    expect(flowBeats(shots[0].visual as Parameters<typeof flowBeats>[0], 0, shots[0].visual?.times).nodes[0]).toBeLessThan(0);
  });
  it("flags shapes given the wrong nodes", () => {
    expect(flowIssues(flow("versus", ["A", "B", "C"]))[0]).toMatch(/two nodes/);
    expect(flowIssues(flow("row", ["A", "B"], [{ arrow: { label: "x" } }]))[0]).toMatch(/no arrow/);
    expect(flowIssues(flow("row", ["A", "B"], [{ icon: "spaceship" }]))[0]).toMatch(/icon/);
  });
});

const code = (lines: { text: string; diff?: "add" | "del"; at?: string }[], extra: Partial<Code> = {}) => Visual.parse({ kind: "code", file: "src/a.ts", lines, ...extra }) as Code;

describe("code timing", () => {
  it("types lines one after another, never before the line above has finished", () => {
    const v = code([{ text: "const a = 1;" }, { text: "const b = 2;" }, { text: "const c = a + b;", at: "add" }]);
    const b = codeBeats(v, 0, [0, 0.1, 0.2]);
    expect(b.lines[0].t0).toBeCloseTo(0.15);
    for (let i = 1; i < 3; i++) expect(b.lines[i].t0).toBeGreaterThanOrEqual(b.lines[i - 1].t1);
    expect(b.lines[0].t1 - b.lines[0].t0).toBeCloseTo(typeSecs(12));
    // A line on its word waits for its word.
    expect(codeBeats(v, 0, [0, 0.1, 3]).lines[2].t0).toBe(3);
  });
  it("shows a diff's file at once and lands each change on its word, spaced", () => {
    const v = code([{ text: "a();" }, { text: "b();", diff: "del" }, { text: "c();", diff: "add" }]);
    const b = codeBeats(v, 0, [0, 1, 1.1]);
    expect(b.lines[0].t0).toBe(0);
    expect(b.lines[1].t0).toBe(1);
    expect(b.lines[2].t0).toBeCloseTo(1.4);
    expect(codeTimes(v, 0, [0, 1, 1.1])).toEqual([0, 1, b.lines[2].t0]);
  });
  it("lands marks after the lines when they have no time, and on their words when they do", () => {
    const v = code([{ text: "a();" }], { marks: [{ from: 1, at: "this" }] } as Partial<Code>);
    const b = codeBeats(v, 0, []);
    expect(b.marks[0]).toBeGreaterThan(b.lines[0].t1);
    expect(codeBeats(v, 0, [0.15, 2]).marks[0]).toBe(2);
  });
  it("shows the file at once with typed off", () => {
    const v = code([{ text: "a();" }, { text: "b();", at: "now" }], { typed: false } as Partial<Code>);
    expect(codeBeats(v, 0, [0, 2]).lines.map((l) => l.t0)).toEqual([0, 2]);
  });
  it("keys under typing in a clean reel", () => {
    const words = "here is the code".split(" ").map((text, i) => ({ text, start: i, end: i + 0.8 }));
    const plan = Edit.parse({ title: "t", face: { x: 0.5, y: 0.2, h: 0.3 }, shots: [{ at: "here", layout: "split", visual: { kind: "code", file: "a.ts", lines: [{ text: "const a = 1;" }, { text: "export default a;", at: "code" }] } }] });
    const { shots, issues } = resolveShots(plan, words, 6);
    expect(issues).toEqual([]);
    const keys = cleanSfx(shots).filter((e) => e.kind === "key");
    expect(keys.length).toBeGreaterThan(4);
    expect(Math.min(...keys.map((k) => k.t))).toBeCloseTo(0.15);
  });
  it("flags marks outside the lines and lines too long to read", () => {
    expect(codeIssues(code([{ text: "a" }], { marks: [{ from: 2, at: "x" }] } as Partial<Code>))[0]).toMatch(/outside/);
    expect(codeIssues(code([{ text: "x".repeat(CODE.chars + 1) }]))[0]).toMatch(/characters/);
  });
});

// The code window's boxes: the reel's, and YouTube's side panel as Wide.tsx lays it out (900 px wide,
// then scaled up).
const CODE_BOXES: [string, number, number, boolean][] = [...BOXES.slice(0, 3).map(([n, w, h]) => [n, w, h, false] as [string, number, number, boolean]), ["youtube side", 900, 666, true]];

describe("the code window", () => {
  it("is its box, keeps type at 30 px or more and fits the longest line", () => {
    for (const c of cards.filter((x) => x.kind === "code"))
      for (const longest of [false, true])
        for (const [name, w, h, wide] of CODE_BOXES) {
          const v = Visual.parse((longest ? atMax(c) : c.sample)!.visual) as Code;
          const L = codeLayout(v, w, h, { wide });
          expect(L.fits, `${c.id} ${name}`).toBe(true);
          expect(L.font, `${c.id} ${name}`).toBeGreaterThanOrEqual(wide ? CODE.wideMin : CODE.min);
          expect([L.x, L.y, L.width, L.height]).toEqual([0, 0, w, h]);
          expect(L.scrolls, `${c.id} ${name}`).toBe(false);
        }
  });
  it("sets the code as large as its longest line and its line count allow", () => {
    const short = codeLayout(code([{ text: "npm test" }]), 960, 724);
    expect(short.font).toBe(CODE.max);
    expect(codeLayout(code([{ text: "npm test" }]), 1350, 860, { wide: true }).font).toBe(CODE.wideMax);
    // Wider lines set smaller, down to 30 px at the longest a line may be.
    const long = codeLayout(code([{ text: "x".repeat(CODE.chars) }]), 960, 724);
    expect(long.font).toBe(CODE.min);
    expect(long.fits).toBe(true);
    // More lines than fit at the widest size set smaller, down to 30 px; then the file scrolls.
    const tall = (n: number) => codeLayout(code(Array.from({ length: n }, (_, i) => ({ text: `line${i}();` }))), 960, 494);
    expect(tall(4).font).toBeGreaterThan(tall(6).font);
    expect(tall(16).font).toBe(CODE.min);
    expect(tall(16).scrolls).toBe(true);
    expect(tall(16).view % tall(16).row).toBe(0);
  });
  it("pans a long file to the line being typed, changed or marked, a whole row at a time", () => {
    const lines = Array.from({ length: 16 }, (_, i) => ({ text: `step${i}();` }));
    const v = code(lines, { marks: [{ from: 2, to: 3, at: "x" }] } as Partial<Code>);
    const L = codeLayout(v, 960, 494);
    const b = codeBeats(v, 0, []);
    const pans = codePans(v, L, b, 0);
    expect(pans.length).toBe(17);
    for (const p of pans) expect(p.y % L.row).toBe(0);
    const rows = L.view / L.row;
    // Each line typed is in view as it types; the last ends at the viewport's bottom.
    lines.forEach((_, i) => {
      const y = pans[i].y;
      expect(i * L.row).toBeGreaterThanOrEqual(y);
      expect((i + 1) * L.row).toBeLessThanOrEqual(y + L.view);
    });
    expect(pans[15].y).toBe((16 - rows) * L.row);
    // The mark, on lines 2 and 3, brings the view back up to them, in the middle where it can be.
    expect(pans[16].y).toBe(0);
    const late = code(lines, { marks: [{ from: 9, to: 9, at: "x" }] } as Partial<Code>);
    const y = codePans(late, L, codeBeats(late, 0, []), 0)[16].y;
    expect(y + L.view / 2).toBeGreaterThan(8 * L.row);
    expect(y + L.view / 2).toBeLessThan(9 * L.row + L.row);
    // A file that fits never pans.
    expect(codePans(code([{ text: "a();" }]), codeLayout(code([{ text: "a();" }]), 960, 494), codeBeats(code([{ text: "a();" }]), 0, []), 0)).toEqual([]);
  });
  it("pans a long diff to each change before it lands", () => {
    const lines: Parameters<typeof code>[0] = [...Array.from({ length: 12 }, (_, i) => ({ text: `keep${i}();` })), { text: "old();", diff: "del" }, { text: "fresh();", diff: "add", at: "new" }, { text: "end();" }];
    const v = code(lines);
    const L = codeLayout(v, 960, 494);
    const b = codeBeats(v, 0, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 3]);
    const pans = codePans(v, L, b, 0);
    expect(pans.map((p) => p.t)).toEqual([b.lines[12].t0 - 0.3, b.lines[13].t0 - 0.3]);
    expect(13 * L.row).toBeLessThanOrEqual(pans[0].y + L.view);
    expect(14 * L.row).toBeLessThanOrEqual(pans[1].y + L.view);
  });
  it("lets a diff's lines be shorter by its sign column", () => {
    expect(codeChars(code([{ text: "a" }]))).toBe(CODE.chars);
    expect(codeChars(code([{ text: "a", diff: "add" }]))).toBe(CODE.chars - 2);
    expect(codeIssues(code([{ text: "x".repeat(CODE.chars - 1), diff: "add" }]))[0]).toMatch(/in a diff/);
  });
});

describe("the tokenizer", () => {
  const kinds = (line: string, lang: Parameters<typeof tokenize>[1]) => tokenize(line, lang).filter((t) => t.text.trim()).map((t) => `${t.kind}:${t.text.trim()}`);
  it("colours TypeScript", () => {
    expect(kinds('const x = await load("a"); // why', "ts")).toEqual(["kw:const", "plain:x =", "kw:await", "fn:load", "plain:(", "str:\"a\"", "plain:);", "com:// why"]);
  });
  it("colours Python, JSON and bash", () => {
    expect(kinds("def run(n=3):", "py").slice(0, 2)).toEqual(["kw:def", "fn:run"]);
    expect(kinds('  "name": "studio",', "json")).toEqual(["prop:\"name\"", "plain::", "str:\"studio\"", "plain:,"]);
    expect(kinds("npm test --watch # fast", "bash")).toEqual(["fn:npm", "plain:test", "prop:--watch", "com:# fast"]);
  });
  it("keeps every character", () => {
    const line = "  if (a.b?.[0] !== `x${y}`) throw new Error('no');";
    expect(tokenize(line, "ts").map((t) => t.text).join("")).toBe(line);
  });
  it("finds the language from the file name", () => {
    expect(langOf({ file: "src/app.tsx" })).toBe("ts");
    expect(langOf({ file: "main.py" })).toBe("py");
    expect(langOf({ file: "terminal" })).toBe("bash");
    expect(langOf({ file: "notes.md" })).toBe("text");
  });
});

describe("the travelling camera", () => {
  const W = 1920, H = 1080;
  const travel = (shape: Flow["shape"], labels: string[], more: Partial<Flow> = {}) => ({ ...flow(shape, labels), camera: "travel", ...more }) as Flow;
  const v = travel("row", ["Gmail", "Your AI", "Brief", "You"]);
  const L = layoutFlow(v, W, H);
  const times = [1, 3, 5, 7];
  const keys = cameraKeys(v, L, W, H, 0, 12, times);

  it("is off unless asked for, and on a versus", () => {
    expect(cameraKeys(flow("row", ["A", "B"]), L, W, H, 0, 10)).toEqual([]);
    const vs = travel("versus", ["Old", "New"]);
    expect(cameraKeys(vs, layoutFlow(vs, W, H), W, H, 0, 10)).toEqual([]);
    expect(flowIssues(vs).join()).toMatch(/cannot travel/);
  });
  it("goes to each node as it lands, then pulls back to the whole", () => {
    expect(keys).toHaveLength(5);
    expect(keys[0].t).toBe(0);
    expect(keys.slice(1, 4).map((k) => k.t)).toEqual([3, 5, 7].map((t) => t - CAMERA.lead));
    expect(keys[0].z).toBeGreaterThan(1.2);
    const last = keys[4];
    expect([last.z, last.x, last.y]).toEqual([1, W / 2, H / 2]);
    // Near the end of the shot, holding the whole long enough to read it.
    expect(last.t).toBeLessThanOrEqual(12 - CAMERA.hold);
    expect(last.t).toBeGreaterThanOrEqual(7 + CAMERA.rest - 0.01);
  });
  it("frames each node it reaches, centred", () => {
    keys.slice(0, 4).forEach((k, i) => {
      const c = L.cards[i];
      const hw = W / (2 * k.z), hh = H / (2 * k.z);
      expect(c.x).toBeGreaterThanOrEqual(k.x - hw - 0.5);
      expect(c.x + c.w).toBeLessThanOrEqual(k.x + hw + 0.5);
      expect(c.y).toBeGreaterThanOrEqual(k.y - hh - 0.5);
      expect(c.y + c.h).toBeLessThanOrEqual(k.y + hh + 0.5);
    });
    expect(keys[0].x).toBeCloseTo(L.cards[0].x + L.cards[0].w / 2);
    for (let t = 0; t <= 12; t += 0.1) expect(cameraAt(keys, t)!.z).toBeGreaterThanOrEqual(1);
  });
  it("holds still between moves", () => {
    const a = cameraAt(keys, 3 - CAMERA.lead + CAMERA.travel + 0.05)!, b = cameraAt(keys, 5 - CAMERA.lead - 0.05)!;
    expect(b).toEqual(a);
  });
  it("always ends on the whole diagram, even in a short shot", () => {
    // The last node lands 1.2 s before the end: no time to visit it and pull back after.
    const k = cameraKeys(v, L, W, H, 0, 8.2, times);
    const end = cameraAt(k, 8.2)!;
    expect([end.z, end.x, end.y]).toEqual([1, W / 2, H / 2]);
    expect(k[k.length - 1].t).toBeLessThanOrEqual(8.2 - CAMERA.hold);
    k.slice(1, -1).forEach((key) => expect(key.t + CAMERA.travel).toBeLessThanOrEqual(k[k.length - 1].t));
  });
  it("pulls back on the wide word when one is given", () => {
    const w = travel("row", ["A", "B", "C"], { wide: "the whole thing" });
    expect(flowAnchors(w)).toHaveLength(4);
    expect(flowTimes(w, 0, [1, 2, 3, 6])).toEqual([1, 2, 3, 6]);
    const k = cameraKeys(w, layoutFlow(w, W, H), W, H, 0, 10, [1, 2, 3, 6]);
    expect(k[k.length - 1].t).toBe(6);
    expect(flowIssues({ ...w, camera: undefined }).join()).toMatch(/wide/);
  });
});
