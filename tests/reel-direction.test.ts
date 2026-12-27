import { describe, expect, it } from "vitest";
import { ReelInput, scriptBeats } from "../engine/reel.ts";
import { attachDirections, scene, Visual } from "../engine/reel-direction.ts";
import { pictures } from "../engine/reel-art.ts";
import { audit, inspectFrames, pixels, width } from "../engine/reel-qa.ts";

const plan = (script: string) => scriptBeats(script).map((b, i) => scene(b, pictures(b, [], i), []));

describe("editorial direction", () => {
  it("lifts a region of the real screen at the same words in each read", () => {
    const [beat] = scriptBeats("[show: typing.mp4] Look for the address.");
    const lift = [0.05, 0.5, 0.9, 0.2];
    const option = { on: "address", title: "Address", kind: "capture", playThrough: true, lift };
    const v = Visual.parse(option);
    expect(attachDirections([beat], [v]).get(0)).toEqual({ ...option, lines: [] });
    for (const at of [0.35, 1.8]) {
      const cues = [{ at: 0, text: "Look for" }, { at, text: "the address." }];
      expect(scene(beat, pictures(beat, cues, 0), cues, v)).toMatchObject({ lift, reveal: at });
    }
    expect(() => attachDirections([{ ...beat, capture: "still.png" }], [v])).toThrow(/recording/);
    for (const conflict of [
      { target: [0.4, 0.5] }, { kind: "file" }, { lift: [0.5, 0.2, 0.6, 0.3] },
      { lift: [0.1, 0.9, 0.2, 0.2] }, { lift: [0, 0, 0, 0] }, { lift: [-0.01, 0, 1, 1] },
    ]) expect(Visual.safeParse({ ...option, ...conflict }).success).toBe(false);
  });

  it("retimes an optional music break on a directed reveal", () => {
    const [beat] = scriptBeats("[show: demo.mp4] That tab just closed.");
    const v = Visual.parse({ on: "closed", title: "Chrome", kind: "capture", dropMusic: true });
    const art = pictures(beat, [], 0);
    for (const at of [0.53, 1.2]) {
      const shot = scene(beat, art, [{ at: 0, text: "That tab just" }, { at, text: "closed." }], v);
      expect(shot).toMatchObject({ reveal: at, dropMusic: true });
    }
  });
  it("chooses concrete pictures without inventing values for the file", () => {
    const shots = plan("Open REVIEW.md.\nRun `git status`.\n4 tests failed.\nDraft becomes review.\nComment GUIDE.");
    expect(shots.map((x) => x.kind)).toEqual(["file", "terminal", "stat", "sequence", "comment"]);
    expect(shots[0]).toMatchObject({ title: "REVIEW.md", lines: [] });
    expect(plan("One. Read the source.")[0].kind).toBe("chapter");
    expect(shots[3].lines).toEqual(["Draft", "review"]);
  });

  it("keeps the capture, marked phrase and silent change distinct", () => {
    const [first, second, third] = plan(
      "[show: demo.png] This **Save button** moved.\n[show: css.mov] It moved here. [change: top | 1 -> 0]\nTry this. [change: color | blue -> red]",
    );
    expect(first).toMatchObject({ kind: "capture", title: "Save button" });
    expect(second).toMatchObject({ kind: "capture", title: "" });
    expect(third).toMatchObject({ kind: "compare", title: "color", lines: ["blue", "red"] });
  });

  it("anchors the reveal to a phrase spanning timed captions and retimes on a second read", () => {
    const script = "Your review reads your main branch.";
    const draft = ReelInput.parse({
      script,
      visuals: [{ on: "your main branch", kind: "branches", title: "REVIEW.md", lines: ["main", "draft"] }],
    });
    const beats = scriptBeats(script);
    const direction = attachDirections(beats, draft.visuals).get(0);
    for (const at of [0.6, 1.7]) {
      const cues = [
        { at: 0, text: "Your review" },
        { at, text: "reads your" },
        { at: at + 0.7, text: "main branch." },
      ];
      expect(scene(beats[0], pictures(beats[0], cues, 0), cues, direction)).toMatchObject({
        kind: "branches",
        reveal: at,
      });
    }
  });

  it("rejects ambiguous, invisible or conflicting directions", () => {
    const v = Visual.parse({ on: "word", kind: "file", title: "guide.md" });
    for (const text of [
      "Nothing.",
      "word and word.",
      "word.\nword.",
      "[show: app.png] word.",
      "word. [change: x | 1 -> 2]",
    ]) {
      expect(() => attachDirections(scriptBeats(text), [v])).toThrow();
    }
    expect(() => attachDirections(scriptBeats("word."), [v, v])).toThrow();
    for (const option of [
      { kind: "compare", title: "x".repeat(28), lines: ["before", "after"] },
      { kind: "capture", lines: ["missing target"] },
      { kind: "capture", target: [0.3, 0.2], lines: ["a", "b"] },
      { kind: "sequence" },
      { kind: "compare" },
      { kind: "branches", lines: ["solo"] },
      { target: [0, 1] },
      { kind: "capture", target: [1.1, 0.5] },
      { title: "x".repeat(33) },
    ]) {
      expect(Visual.safeParse({ ...v, ...option }).success).toBe(false);
    }
    const pointer = Visual.parse({ ...v, kind: "capture", lines: ["margin-top: 32px"], target: [0.2, 0.7] });
    expect(() => attachDirections(scriptBeats("word."), [pointer])).toThrow();
    expect(attachDirections(scriptBeats("[show: demo.png] word."), [pointer]).get(0)).toEqual(pointer);
  });

  it("excludes the portrait subtitle and still checks the moving image", () => {
    const raw = new Uint8Array(16 * pixels);
    for (let i = 0; i < 16; i++) {
      for (let j = 0; j < 100 * width; j++) raw[i * pixels + j] = j % 50;
      raw.fill(i * 13, i * pixels + 182 * width, (i + 1) * pixels);
    }
    expect(inspectFrames(raw, 4, true).map((f) => f.code)).toEqual(["hold"]);
    expect(inspectFrames(new Uint8Array(pixels * 4), 1, true).map((f) => f.code)).toEqual(["blank"]);
  });

  it("warns about a run of titles without asking for a second panel", () => {
    const shots = scriptBeats("An idea.\nAnother idea.\nA third idea.").map((b, i) => ({
      ...b,
      graphic: "title",
      support: "canvas",
      at: i,
      captions: [],
      subjects: [],
    }));
    expect(audit(shots, [], -14, -2).issues.map((f) => f.code)).toEqual(["titles"]);
  });
});
