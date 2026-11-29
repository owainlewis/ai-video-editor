import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { DEFAULT_PACK } from "../engine/pack.ts";
import { itemHash } from "../engine/review.ts";
import { packToBrand, packToCleanPalette } from "../effects/pack.tsx";
import { cloneStylePack, listStylePacks, loadStylePack, packFingerprint, scaffoldStyleFromImages, stagePackAssets, validateStylePack } from "../media/packs.ts";
import { approvalFacts } from "../media/approve.ts";
import { resolveProject } from "../media/project.ts";

const dirs: string[] = [];
const tempRoot = () => {
  const d = mkdtempSync(join(tmpdir(), "studio-pack-"));
  dirs.push(d);
  mkdirSync(join(d, "styles"), { recursive: true });
  return d;
};

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe("built-in starter style packs", () => {
  it("discovers and validates ivory-clean, terminal-dark, and warm-editorial", () => {
    const packs = listStylePacks();
    const ids = packs.map((p) => p.id);
    expect(ids).toContain("ivory-clean");
    expect(ids).toContain("terminal-dark");
    expect(ids).toContain("warm-editorial");
    for (const id of ["ivory-clean", "terminal-dark", "warm-editorial"]) {
      expect(validateStylePack(id)).toEqual([]);
      const loaded = loadStylePack(id);
      expect(loaded.pack.prompt).toBeTruthy();
    }
  });

  it("keeps ivory-clean identical to DEFAULT_PACK and maps custom packs to Brand and Palette", () => {
    const ivory = loadStylePack("ivory-clean").pack;
    expect(ivory.colors.light.accent).toBe(DEFAULT_PACK.colors.light.accent);
    expect(packToBrand(ivory)).toBeUndefined();

    const term = loadStylePack("terminal-dark").pack;
    expect(term.colors.light.accent).toBe("#38BDF8");
    expect(term.motion.entrance).toBe("slide-up");
    expect(packToBrand(term)?.light.accent).toBe("#38BDF8");
    expect(packToCleanPalette(term, "light").accent).toBe("#38BDF8");

    const warm = loadStylePack("warm-editorial").pack;
    expect(warm.motion.transition.kind).toBe("cross-fade");
    expect(warm.motion.transition.duration).toBeCloseTo(0.22);
    expect(warm.surface.pattern).toBe("paper");
  });
});

describe("pack inheritance, assets, cloning, and image scaffolding", () => {
  it("resolves extends chains, inlines assets, and collects sfx/music dirs in child-first order", () => {
    const root = tempRoot();
    mkdirSync(join(root, "styles/base/assets"), { recursive: true });
    mkdirSync(join(root, "styles/base/sfx/whoosh"), { recursive: true });
    mkdirSync(join(root, "styles/child/sfx/pop"), { recursive: true });
    writeFileSync(join(root, "styles/base/assets/bg.svg"), '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"/>');
    writeFileSync(
      join(root, "styles/base/pack.yaml"),
      "id: base\nname: Base\nsurface:\n  backdropLight: assets/bg.svg\ncolors:\n  light:\n    accent: '#112233'\n",
    );
    writeFileSync(join(root, "styles/base/prompt.md"), "Base brief");
    writeFileSync(
      join(root, "styles/child/pack.yaml"),
      "id: child\nname: Child\nextends: base\nmotion:\n  transition:\n    kind: whip-pan\n    duration: 0.2\n",
    );
    writeFileSync(join(root, "styles/child/prompt.md"), "Child brief");

    const loaded = loadStylePack("child", root);
    expect(loaded.pack.colors.light.accent).toBe("#112233");
    expect(loaded.pack.motion.transition.kind).toBe("whip-pan");
    expect(loaded.pack.assetUrls["assets/bg.svg"]).toMatch(/^data:image\/svg\+xml;base64,/);
    expect(loaded.pack.prompt).toContain("Base brief");
    expect(loaded.pack.prompt).toContain("Child brief");
    expect(loaded.sfxDirs).toEqual([join(root, "styles/child/sfx"), join(root, "styles/base/sfx")]);
    expect(validateStylePack("child", root)).toEqual([]);
  });

  it("rejects inheritance cycles and missing assets", () => {
    const root = tempRoot();
    mkdirSync(join(root, "styles/a"), { recursive: true });
    mkdirSync(join(root, "styles/b"), { recursive: true });
    writeFileSync(join(root, "styles/a/pack.yaml"), "id: a\nextends: b\n");
    writeFileSync(join(root, "styles/b/pack.yaml"), "id: b\nextends: a\n");
    expect(() => loadStylePack("a", root)).toThrow(/cycle/i);

    mkdirSync(join(root, "styles/broken"), { recursive: true });
    writeFileSync(join(root, "styles/broken/pack.yaml"), "id: broken\nsurface:\n  texture: assets/nope.png\n");
    expect(validateStylePack("broken", root)[0]).toMatch(/missing asset/);
  });

  it("clones a pack and scaffolds one from reference images", () => {
    const root = tempRoot();
    mkdirSync(join(root, "styles/ivory-clean"), { recursive: true });
    writeFileSync(join(root, "styles/ivory-clean/pack.yaml"), "id: ivory-clean\nname: Ivory Clean\n");
    const cloned = cloneStylePack("ivory-clean", "my-brand", { name: "My Brand", inherit: true }, root);
    expect(cloned.pack.id).toBe("my-brand");
    expect(cloned.pack.extends).toBe("ivory-clean");

    const refImg = join(root, "sample-frame.png");
    writeFileSync(refImg, Buffer.from([0x89, 0x50, 0x4e, 0x47]));
    const { loaded, copiedRefs, agentPrompt } = scaffoldStyleFromImages("from-ref", [refImg], { base: "ivory-clean" }, root);
    expect(loaded.pack.refs).toEqual(["refs/01-sample-frame.png"]);
    expect(existsSync(join(root, copiedRefs[0]))).toBe(true);
    expect(agentPrompt).toContain("styles/from-ref/refs/01-sample-frame.png");
    expect(agentPrompt).toContain("style validate from-ref");
  });
});

describe("pack resolution in projects and large asset staging", () => {
  it("keeps resolved.style as clean while applying pack palette defaults when omitted", () => {
    const projects = tempRoot();
    const dir = join(projects, "p1");
    mkdirSync(join(dir, "build"), { recursive: true });
    writeFileSync(join(dir, "project.json"), JSON.stringify({ duration: 3, size: [1080, 1920] }));
    writeFileSync(join(dir, "transcript.json"), JSON.stringify([{ text: "hello", start: 0.2, end: 0.6 }, { text: "world", start: 0.7, end: 1.2 }]));
    writeFileSync(join(dir, "edit.json"), JSON.stringify({ title: "Dark Test", canvas: "reel", style: "terminal-dark", face: { x: 0.5, y: 0.3, h: 0.2 }, shots: [{ at: "hello", layout: "card", visual: { kind: "beats", items: [{ text: "hello" }] } }] }));

    const { resolved, issues } = resolveProject(projects, "p1");
    expect(issues.filter((i) => i.level === "error")).toEqual([]);
    expect(resolved?.style).toBe("clean");
    expect(resolved?.pack?.id).toBe("terminal-dark");
    expect(resolved?.palette).toBe("forest");

    // Explicit palette in edit.json still overrides the pack default.
    writeFileSync(join(dir, "edit.json"), JSON.stringify({ title: "Dark Test", canvas: "reel", style: "terminal-dark", palette: "light", face: { x: 0.5, y: 0.3, h: 0.2 }, shots: [{ at: "hello", layout: "card", visual: { kind: "beats", items: [{ text: "hello" }] } }] }));
    const explicit = resolveProject(projects, "p1");
    expect(explicit.resolved?.palette).toBe("light");
  });

  it("stages pack assets > 512 KB into the project folder for standalone Remotion renders", () => {
    const root = tempRoot();
    mkdirSync(join(root, "styles/big/assets"), { recursive: true });
    const bigBuf = Buffer.alloc(600 * 1024, 0x42);
    writeFileSync(join(root, "styles/big/assets/backdrop.png"), bigBuf);
    writeFileSync(join(root, "styles/big/pack.yaml"), "id: big\nname: Big\nsurface:\n  backdropLight: assets/backdrop.png\n");

    const loaded = loadStylePack("big", root);
    expect(loaded.pack.assetUrls["assets/backdrop.png"]).toBe("/style-assets/big/assets/backdrop.png");

    const projDir = join(root, "projects/demo");
    mkdirSync(projDir, { recursive: true });
    const staged = stagePackAssets(loaded, projDir, "demo");
    expect(staged.assetUrls["assets/backdrop.png"]).toBe("demo/assets/pack/big/assets/backdrop.png");
    expect(existsSync(join(projDir, "assets/pack/big/assets/backdrop.png"))).toBe(true);
  });

  it("applies pack music defaults to audio.json and enforces pack pacing rules", () => {
    const projects = tempRoot();
    const dir = join(projects, "p2");
    mkdirSync(join(dir, "build"), { recursive: true });
    writeFileSync(join(dir, "project.json"), JSON.stringify({ duration: 10, size: [1080, 1920] }));
    writeFileSync(
      join(dir, "transcript.json"),
      JSON.stringify([
        { text: "intro", start: 0.0, end: 0.4 },
        { text: "next", start: 3.8, end: 4.2 },
      ]),
    );
    // Warm editorial declares mood: uplift, under: 15, openingOnly: true; omit music in edit.json.
    writeFileSync(
      join(dir, "edit.json"),
      JSON.stringify({
        title: "Warm Test",
        canvas: "reel",
        style: "warm-editorial",
        face: { x: 0.5, y: 0.3, h: 0.2 },
        shots: [{ at: "intro", layout: "card", visual: { kind: "beats", items: [{ text: "intro" }] } }],
      }),
    );
    resolveProject(projects, "p2");
    const audio = JSON.parse(readFileSync(join(dir, "build/audio.json"), "utf8"));
    expect(audio.music.mood).toBe("uplift");
    expect(audio.music.under).toBe(15);
    expect(audio.music.end).toBeGreaterThan(0);

    // Explicit music: false overrides pack defaults.
    writeFileSync(
      join(dir, "edit.json"),
      JSON.stringify({
        title: "Warm Test",
        canvas: "reel",
        style: "warm-editorial",
        music: false,
        face: { x: 0.5, y: 0.3, h: 0.2 },
        shots: [{ at: "intro", layout: "card", visual: { kind: "beats", items: [{ text: "intro" }] } }],
      }),
    );
    resolveProject(projects, "p2");
    expect(JSON.parse(readFileSync(join(dir, "build/audio.json"), "utf8")).music).toBe(false);

    // Terminal dark enforces maxCardSeconds: 3.5 -> a 3.8s card warns (under ivory-clean's 4s it does not).
    const cardPlan = {
      title: "Card Limit Test",
      canvas: "reel",
      face: { x: 0.5, y: 0.3, h: 0.2 },
      shots: [
        { at: "intro", layout: "card" },
        { at: "next", layout: "full" },
      ],
    };
    writeFileSync(join(dir, "edit.json"), JSON.stringify({ ...cardPlan, style: "ivory-clean" }));
    const ivoryRes = resolveProject(projects, "p2");
    expect(ivoryRes.issues.some((i) => i.message.includes("full-screen card holds"))).toBe(false);

    writeFileSync(join(dir, "edit.json"), JSON.stringify({ ...cardPlan, style: "terminal-dark" }));
    const darkRes = resolveProject(projects, "p2");
    expect(darkRes.issues.some((i) => i.message.includes("within 3.5 s"))).toBe(true);

    // Switching packs changes itemHash even when style/palette/layout match, invalidating review/QC cache.
    writeFileSync(join(dir, "edit.json"), JSON.stringify({ ...cardPlan, style: "ivory-clean", palette: "light" }));
    const a = resolveProject(projects, "p2").resolved!;
    writeFileSync(join(dir, "edit.json"), JSON.stringify({ ...cardPlan, style: "warm-editorial", palette: "light" }));
    const b = resolveProject(projects, "p2").resolved!;
    expect(a.style).toBe(b.style);
    expect(a.palette).toBe(b.palette);
    expect(itemHash(a, 0, "intro")).not.toBe(itemHash(b, 0, "intro"));
  });

  it("invalidates approvalFacts when the active pack.yaml changes after export", () => {
    const root = tempRoot();
    mkdirSync(join(root, "styles/custom"), { recursive: true });
    writeFileSync(join(root, "styles/custom/pack.yaml"), "id: custom\nname: Custom\ncolors:\n  light:\n    accent: '#112233'\n");
    const firstHash = packFingerprint("custom", root);

    const projDir = join(root, "projects/p3");
    mkdirSync(join(projDir, "renders"), { recursive: true });
    mkdirSync(join(projDir, "checks"), { recursive: true });
    writeFileSync(join(projDir, "edit.json"), JSON.stringify({ title: "T", style: "custom", shots: [] }));
    writeFileSync(join(projDir, "renders/final.mp4"), "vid");
    writeFileSync(join(projDir, "checks/export-check.json"), JSON.stringify({ issues: [], packHash: firstHash }));

    const fresh = approvalFacts(projDir, root);
    expect(fresh.plan).toBeLessThanOrEqual(fresh.video!);

    // Edit pack.yaml without touching edit.json -> fingerprint changes and plan becomes newer than video.
    writeFileSync(join(root, "styles/custom/pack.yaml"), "id: custom\nname: Custom\ncolors:\n  light:\n    accent: '#990000'\n");
    expect(packFingerprint("custom", root)).not.toBe(firstHash);
    const stale = approvalFacts(projDir, root);
    expect(stale.plan).toBeGreaterThan(stale.video!);
  });
});
