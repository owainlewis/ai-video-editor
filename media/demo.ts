// `studio demo`: a sample reel to try Studio with on a fresh clone, no footage of your own needed.
// macOS `say` reads a short script, ffmpeg puts it on a plain portrait picture, and the clip is
// imported like any other. Then the plan is replaced with one built from the reel kit, anchored to
// the script's words, so the editor opens on a finished edit.
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ingest } from "./ingest.ts";
import { resolveProject } from "./project.ts";
import { ffmpeg, type Log, run, writeJson } from "./tools.ts";

export const DEMO_SLUG = "demo";

export const DEMO_SCRIPT = [
  "If you want to edit reels with Claude, here's how.",
  "You record one take and drop it into Studio.",
  "Then you ask Claude Code for the edit.",
  "Claude writes the plan, and the editor shows it live.",
  "Every graphic lands on a word you say.",
  "When you're happy, you export once.",
  "If you want the code, it's free on GitHub.",
].join(" ");

// The sample plan: the reel kit's main parts, each on the script's words.
export const demoPlan = () => ({
  title: "Edit reels with Claude",
  canvas: "reel",
  style: "clean",
  format: "mixed",
  split: "half",
  hook: { text: "Edit reels *with Claude*." },
  cta: "If you want the code",
  captions: true,
  // No face in the sample picture; this is where a speaker's head would be.
  face: { x: 0.5, y: 0.3, h: 0.2 },
  accents: [],
  music: { mood: "focus", under: 11 },
  shots: [
    {
      at: "If you want to edit",
      layout: "split",
      visual: { kind: "cli", app: "claude-code", steps: [{ type: "prompt", text: "Add a hook and tighten the pauses", at: "here's how" }] },
    },
    {
      at: "You record one take",
      layout: "split",
      visual: {
        kind: "flow",
        shape: "row",
        nodes: [
          { label: "One take", icon: "user", at: "record" },
          { label: "Studio", icon: "folder", at: "drop it" },
          { label: "Claude", icon: "logo:claude", accent: true, at: "Studio" },
        ],
      },
    },
    {
      at: "Then you ask",
      layout: "split",
      visual: {
        kind: "cli",
        app: "claude-code",
        steps: [
          { type: "prompt", text: "Put a diagram on the second line", at: "Claude Code" },
          { type: "tool", name: "Update", text: "edit.json", at: "the edit" },
        ],
      },
    },
    {
      at: "Claude writes the plan",
      layout: "card",
      bg: "ink",
      visual: { kind: "beats", items: [{ text: "the plan", size: "mid", at: "the plan" }, { text: "live", size: "huge", at: "live" }] },
    },
    {
      at: "Every graphic lands",
      layout: "split",
      visual: {
        kind: "flow",
        shape: "row",
        nodes: [
          { label: "A word", icon: "chat", at: "a word" },
          { label: "A graphic", icon: "check", accent: true, at: "you say" },
        ],
      },
    },
    {
      at: "When you're happy",
      layout: "split",
      visual: {
        kind: "code",
        file: "edit.json",
        lang: "json",
        lines: [
          { text: '"at": "a word you say",', at: "happy" },
          { text: '"kind": "flow"', at: "export" },
        ],
      },
    },
    {
      at: "If you want the code",
      layout: "split",
      visual: { kind: "flow", shape: "row", nodes: [{ label: "Studio", icon: "code" }, { label: "GitHub", icon: "logo:github", accent: true, at: "the code" }] },
    },
    {
      at: "it's free on GitHub",
      layout: "card",
      bg: "ink",
      visual: { kind: "beats", items: [{ text: "free", size: "mid", at: "free" }, { text: "github", size: "huge", at: "GitHub" }] },
    },
  ],
});

// Make the clip: the script read by `say`, on a soft portrait gradient where the footage would be.
// `say` leaves a long silence at the end; trim it to half a second so the end card does not linger.
export function demoClip(dir: string, log?: Log): string {
  mkdirSync(dir, { recursive: true });
  const voice = join(dir, "voice.aiff");
  const clip = join(dir, "demo.mp4");
  run("say", ["-o", voice, DEMO_SCRIPT], { log });
  ffmpeg(["-f", "lavfi", "-i", "gradients=s=1080x1920:r=30:c0=0x2b3440:c1=0x4a5868:speed=0.004", "-i", voice, "-af", "areverse,silenceremove=start_periods=1:start_threshold=-50dB,areverse,apad=pad_dur=0.5", "-shortest", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", clip], log);
  return clip;
}

export async function makeDemo(projects: string, log: Log, opts: { force?: boolean } = {}): Promise<{ slug: string; errors: string[] }> {
  const dir = join(projects, DEMO_SLUG);
  if (existsSync(dir)) {
    if (!opts.force) throw new Error(`projects/${DEMO_SLUG} already exists. Open it in the editor, or run demo --force to make it again.`);
    rmSync(dir, { recursive: true, force: true });
  }
  const clip = demoClip(join(projects, ".demo-source"), log);
  await ingest(projects, clip, DEMO_SLUG, log, { canvas: "reel", title: "Edit reels with Claude" });
  writeJson(join(dir, "edit.json"), demoPlan());
  writeFileSync(join(dir, "caption.txt"), "A sample reel made with Studio: Claude edits the plan, the editor shows it live.\n");
  const { issues } = resolveProject(projects, DEMO_SLUG);
  const errors = issues.filter((i) => i.level === "error").map((i) => i.message);
  return { slug: DEMO_SLUG, errors };
}
