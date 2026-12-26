import { shotPlan } from "../effects/preview.ts";
import { describe, expect, it } from "vitest";
import { detailPose, DETAIL_MOVE } from "../engine/detail.ts";
import { Edit, Visual, type Resolved, type VisualSpec } from "../engine/schema.ts";
import { lintWide, resolveShots, sfxEvents } from "../engine/resolve.ts";
import { qcPlan } from "../engine/qc.ts";
import { systemPromptFor } from "../server/agent.ts";

const words = ["Open", "tasks", "select", "result"].map((text, i) => ({ text, start: i * 1.5, end: i * 1.5 + 0.4 }));
const detail: Extract<VisualSpec, { kind: "detail" }> = {
  kind: "detail", stops: [
    { at: "tasks", region: [1200, 80, 720, 860] },
    { at: "result", region: [20, 840, 310, 220], isolate: true },
  ],
};
const plan = (layout = "media", canvas = "youtube") =>
  Edit.parse({ title: "Test", canvas, face: { x: 0.5, y: 0.2, h: 0.3 }, shots: [{ at: "Open", layout, visual: detail }] });

describe("live screen details", () => {
  it("anchors the moves to speech with no automatic row sounds or false blank warning", () => {
    const { shots, issues } = resolveShots(plan(), words, 7);
    expect(issues).toEqual([]);
    expect(shots[0].visual?.times).toEqual([1.45, 4.45]);
    expect(sfxEvents(shots)).toEqual([]);
    expect(lintWide(shots, 7)).toEqual([]);
    expect(sfxEvents([{ ...shots[0], sfx: "pop" }])).toMatchObject([{ kind: "pop", t: 0 }]);
  });

  it("rejects bad crops, missing phrases and unsupported canvases or layouts", () => {
    for (const region of [[-1,0,1,1], [10,0,1911,1], [10,1079,1,2], [1,1,0,10]]) {
      expect(Visual.safeParse({ kind: "detail", stops: [{ at: "tasks", region }] }).success).toBe(false);
    }
    expect(Visual.safeParse({ kind: "detail", stops: [] }).success).toBe(false);
    for (const p of [plan("side"), plan("media", "reel")]) {
      expect(resolveShots(p, words, 7).issues).toContainEqual(expect.objectContaining({ level: "error" }));
    }
    expect(resolveShots(plan(), words.slice(0, 3), 7).issues[0].message).toContain("result");
  });

  it("shows the entire source at both boundaries and holds the isolated region exactly still", () => {
    for (const fps of [24, 30, 60]) {
      const pose = (t: number) => detailPose(detail.stops, [0, 3], t, 6, fps);
      expect(pose(0)).toMatchObject({ scale: 1, left: 0, top: 0, dim: 0 });
      expect(pose(6 - 1 / fps)).toEqual(pose(0));
      expect(pose(3 + DETAIL_MOVE + 0.01)).toEqual(pose(5));
      const p = pose(4);
      expect(p.dim).toBe(1);
      expect(p.window.x + p.window.width / 2).toBeCloseTo(960);
      expect(p.window.y + p.window.height / 2).toBeCloseTo(540);
      expect(p.left + 20 * p.scale).toBeCloseTo(p.window.x);
      expect(p.top + 840 * p.scale).toBeCloseTo(p.window.y);
      for (let f = 0; f < 6 * fps; f++) {
        const { x, y, width, height } = pose(f / fps).window;
        expect(Math.min(x, y, 1920 - x - width, 1080 - y - height)).toBeGreaterThanOrEqual(-1e-6);
      }
    }
  });

  it("keeps the screen full bleed until the matte covers an isolated edge", () => {
    for (const fps of [24, 30, 60]) {
      for (const region of [[0, 0, 320, 120], [1600, 960, 320, 120]] as [number, number, number, number][]) {
        const stops = [{ at: "tasks", region, isolate: true }];
        for (let f = 0; f < 3 * fps; f++) {
          const p = detailPose(stops, [0], f / fps, 3, fps);
          if (p.dim >= 1) continue;
          expect(p.left).toBeLessThanOrEqual(1e-6);
          expect(p.top).toBeLessThanOrEqual(1e-6);
          expect(p.left + 1920 * p.scale).toBeGreaterThanOrEqual(1920 - 1e-6);
          expect(p.top + 1080 * p.scale).toBeGreaterThanOrEqual(1080 - 1e-6);
        }
      }
    }
  });

  it("flags a cut inside a move and blocks crowded stops or a missing return", () => {
    const { shots } = resolveShots(plan(), words, 7);
    const issues = (times: number[], cuts: number[] = []) => {
      const r = { fps: 30, canvas: "youtube", shots: [{ ...shots[0], visual: { ...detail, times } }] } as Resolved;
      return qcPlan(r, words, [], cuts);
    };
    expect(issues([1, 4])).toEqual([]);
    expect(issues([1, 4], [2])[0].message).toContain("footage changes");
    for (const times of [[1, 1.4], [1, 6], [1]]) {
      expect(issues(times)).toContainEqual(expect.objectContaining({ level: "error", message: expect.stringContaining("settle") }));
    }
  });

  it("shows the silent real recording in timeline thumbnails for both screen moves", () => {
    const { shots } = resolveShots(plan(), words, 7);
    const source = { shots, video: "master.mp4", preview: { video: "proxy.mp4" } } as Resolved;
    expect(shotPlan(source, 0, false)).toMatchObject({ video: "proxy.mp4", audio: null });
    expect(shotPlan(source, 0, true).video).toBe("master.mp4");
    shots[0].visual = { kind: "lift", region: [100, 100, 300, 200] };
    expect(shotPlan(source, 0, false).video).toBe("proxy.mp4");
  });

  it("keeps the shared editing guidance alongside each active pack", () => {
    const prompt = systemPromptFor("House typography");
    expect(prompt).toContain("docs/studies/workstreams.md");
    expect(prompt).toContain("House typography");
  });
});
