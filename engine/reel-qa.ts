import type { Beat } from "./reel.ts";
import type { Cue } from "./reel-art.ts";

export type Shot = Beat & {
  at: number;
  captions: Cue[];
  graphic: string;
  support: string;
  subjects: { name: string }[];
  source?: string;
  example?: { view: string };
  insert?: { kind: string };
  clip?: string;
  wide?: boolean;
  screen?: { size: number[] };
};
export type Finding = { at: number; code: string; message: string };
export type Audit = { issues: Finding[]; lufs: number; peak: number };
export type Review = { first?: string; original?: Audit; selected: Audit; rejected?: Audit[]; fallback?: string };

// Sample both pictures, excluding the caption band and the outgoing fade.
// Test a sustained hold against its starting frame, so slow pushes count as motion.
export const fps = 4;
// One eighth scale keeps the 24-row caption band exact for both split layouts.
export const width = 135,
  height = 240;
export const pixels = width * height;
export function inspectFrames(frames: Uint8Array, duration: number, layout: boolean | Pick<Shot, "at" | "wide" | "graphic" | "support" | "clip">[] = false): Finding[] {
  if (!frames.length || frames.length % pixels || Math.abs(frames.length / pixels / fps - duration) > 0.3)
    throw new Error("Incomplete video in the review pass.");
  const issues: Finding[] = [];
  let still = 0,
    blankTop = 0,
    blankBottom = 0,
    mirrored = 0;
  let index = 0, previousRows = 0;
  for (let i = 0; i < frames.length / pixels; i++) {
    const at = i / fps;
    if (at >= duration - 0.2) break;
    const shots = typeof layout === "boolean" ? undefined : layout;
    while (shots?.[index + 1] && shots[index + 1].at <= at) index++;
    const shot = shots?.[index];
    const portrait = layout === true || shot?.graphic === "cutaway" || (shot?.support === "canvas" && !shot.clip);
    // Compare equal areas of each panel, entirely outside the caption band.
    const rows = portrait ? 182 : shot?.wide ? 87 : 108;
    const panel = width * rows;
    const offset = !portrait && shot?.wide ? 21 * width : 0;
    if (rows !== previousRows) {
      still = i;
      blankTop = blankBottom = mirrored = 0;
      previousRows = rows;
    }
    const base = i * pixels,
      ref = still * pixels;
    let movement = 0,
      difference = 0,
      upper = 0,
      lower = 0;
    for (let j = width; j < panel - width; j++) {
      const k = portrait ? j : pixels - panel + j;
      const a = frames[base + offset + j],
        b = frames[base + k];
      movement += Math.abs(a - frames[ref + offset + j]) + Math.abs(b - frames[ref + k]);
      difference += Math.abs(a - b);
      upper += Math.abs(a - frames[base + offset + j - 1]);
      lower += Math.abs(b - frames[base + k - 1]);
    }
    if (movement > panel * 3) still = i;
    if (i - still === fps * 3)
      issues.push({ at: still / fps, code: "hold", message: "The picture holds for three seconds. Check the reveal." });
    blankTop = upper < panel * 0.35 ? blankTop + 1 : 0;
    blankBottom = lower < panel * 0.35 ? blankBottom + 1 : 0;
    mirrored = !portrait && difference < panel * 1.5 && !blankTop && !blankBottom ? mirrored + 1 : 0;
    if (blankTop === fps || blankBottom === fps)
      issues.push({
        at: at - 0.75,
        code: "blank",
        message: "A panel has no visible detail for a second. Check the sources.",
      });
    if (mirrored === fps)
      issues.push({ at: at - 0.75, code: "mirror", message: "Both halves look alike. Check the split." });
  }
  return issues;
}

export function audit(shots: Shot[], frames: Finding[], lufs: number, peak: number): Audit {
  if (!Number.isFinite(lufs) || !Number.isFinite(peak)) throw new Error("Missing or silent soundtrack.");
  const issues = frames.slice();
  if (peak > -1) issues.push({ at: 0, code: "peak", message: "True peak above −1 dBTP. Check the mix." });
  if (lufs < -18 || lufs > -11) issues.push({ at: 0, code: "level", message: "Check the voice and music balance." });
  const textOnly = (s?: Shot) => s?.support === "canvas" && (s.graphic === "title" || s.graphic === "passage");
  // Cut speed alone can hide a run of stock images and restated narration.
  // Suggest one concrete pickup at the action, with the existing jump control.
  const placeholder = (s: Shot) => s.support === "canvas" &&
    !s.change && !s.screen && !s.population && s.insert?.kind !== "proof" &&
    ["title", "passage", "quote", "tools", "action", "location", "illustration", "cover", "cutaway"].includes(s.graphic) &&
    (!s.example || s.example.view === "cover" || s.example.view === "bridge");
  const action = /\b(?:click|tap|open|type|select|paste|choose|upload|install|drag|press|run|enter)\b/i;
  for (const [i, s] of shots.entries()) {
    const add = (code: string, message: string) => issues.push({ at: s.at, code, message });
    if (
      /\b(?:game.changer|you (?:won't|won’t) believe|here.s the (?:crazy|wild|insane) part|changes everything|most (?:devs|developers) (?:still|don't|don’t)|in today.s fast.paced)\b/i.test(
        s.text,
      )
    )
      add("generic", "Replace the stock claim with a specific example.");
    if (
      /\b(?:changed my mind|blew my mind|I (?:couldn.t believe|was shocked|was blown away|never expected))\b/i.test(
        s.text,
      )
    )
      add("reaction", "Is this your reaction? Otherwise cut to the result.");
    if (placeholder(s) && action.test(s.text) && s.kind !== "cta" &&
        !issues.some(f => f.code === "pickup") &&
        (i === 0 || placeholder(shots[i-1])) && i + 1 < shots.length && placeholder(shots[i+1])) {
      add("pickup", "Show this action and its result. Add a screen recording with [show: clip.mp4] on this line.");
    }
    if (s.source && shots[i - 1]?.source && shots[i - 2]?.source && !shots[i - 3]?.source)
      add("stock", "Three B-roll shots in a row. Show the actual step or result.");
    if (s.graphic === "stat" && s.focus.endsWith("%") && s.lines.join(" ").includes(s.focus))
      add("stat", "The large percentage is repeated in the label. Shorten the label.");
    if (
      s.graphic === "capture" &&
      !s.change &&
      s.population &&
      s.support !== "population" &&
      s.support !== "sample" &&
      s.support !== "canvas" &&
      !s.clip
    )
      add("chart", "Use the lower half to show the count from this source.");
    if (!s.clip) {
      if (s.support === "title") add("echo", "The lower title repeats spoken words. Try a visual example.");
      if (s.support === "wave" || s.support === "footage")
        add("wave", "The waveform adds no evidence. Look for a relevant shot.");
    }
    if (textOnly(s) && textOnly(shots[i - 1]) && !textOnly(shots[i - 2]))
      add("titles", "Repeated text panels. Show what changes or add a capture.");
    if (s.graphic === "passage" && s.text.split(/\s+/).length >= 10)
      add("transcript", "Long passage duplicates the captions. Add a shorter focus or source.");
    if (s.graphic === "kinetic")
      add("transcript", "The top repeats the captions. Mark a short phrase or add a capture.");
    if (s.screen && (s.screen.size[0] < 900 || s.screen.size[1] < 540))
      add("small", "Capture fills less than 900 × 540. Check phone readability or recapture closer.");
    if (s.captions.some((c, i) => i > 0 && c.at - s.captions[i - 1].at < 0.32))
      add("fast", "Check these fast captions at playback speed.");
  }
  return { lufs, peak, issues: issues.sort((a, b) => a.at - b.at) };
}

// Prefer evidence already in the script. A recorded take always owns its panel.
function replacement(s: Shot, issues: Finding[], hasFootage: boolean) {
  if (s.clip || !issues.some((f) => f.at === s.at && ["echo", "wave", "chart"].includes(f.code))) return;

  if (s.graphic === "cta") return "comment";
  if (s.population) return "population";
  if (s.graphic === "capture" && s.subjects.length) return "tools";
  if (hasFootage) return "footage";
}

// Reserve room for presenter footage and avoid turning an entire reel into desk shots.
export function repairs(shots: Shot[], issues: Finding[], hasFootage: boolean) {
  const desk = shots.map((s) => !!s.source);
  return shots.map((s, i) => {
    const support = replacement(s, issues, hasFootage);
    // Reveal the study size before the counted result, using the same exact denominator.
    const total = shots[i + 1]?.population?.[1];
    if (
      !s.clip &&
      s.support === "title" &&
      s.kind === "title" &&
      total &&
      Number(s.focus.split(" ")[0].replaceAll(",", "")) === total &&
      issues.some((f) => f.at === s.at && f.code === "echo")
    )
      return "sample";
    if (support === "footage") {
      if ((desk[i - 2] && desk[i - 1]) || (desk[i - 1] && desk[i + 1]) || (desk[i + 1] && desk[i + 2])) return;
      desk[i] = true;
    }
    return support;
  });
}

export function regressions(before: Audit, after: Audit) {
  const remaining = [...before.issues];
  return after.issues.filter((f) => {
    const i = remaining.findIndex((b) => f.code === b.code && Math.abs(f.at - b.at) < 0.26);
    if (i < 0) return true;
    remaining.splice(i, 1);
    return false;
  });
}

export function restoreRegressions<T extends { at: number }>(first: T[], revision: T[], before: Audit, after: Audit) {
  const faults = regressions(before, after);
  if (!faults.length || faults.some((f) => f.code === "peak" || f.code === "level")) return;
  const retry = revision.map((shot, i) =>
    faults.some((f) => f.at >= shot.at - 0.25 && f.at < (revision[i + 1]?.at ?? Infinity)) ? first[i] : shot,
  );
  if (retry.some((s, i) => s !== first[i]) && retry.some((s, i) => s !== revision[i])) return retry;
}

export function improves(before: Audit, after: Audit) {
  return after.issues.length < before.issues.length && !regressions(before, after).length;
}
