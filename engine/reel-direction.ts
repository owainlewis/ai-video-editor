import { z } from "zod";
import type { Beat } from "./reel.ts";
import type { Cue, pictures } from "./reel-art.ts";

const line = z
  .string()
  .trim()
  .min(1)
  .max(32)
  .regex(/^[^\r\n]+$/);
export const Visual = z
  .object({
    on: z.string().trim().min(1).max(84),
    kind: z.enum(["example", "title", "file", "branches", "terminal", "sequence", "quote", "compare", "capture"]),
    title: line,
    dropMusic: z.boolean().optional(),
    playThrough: z.boolean().optional(),
    lift: z.tuple([z.number().min(0), z.number().min(0), z.number().min(0.04), z.number().min(0.02)]).optional(),
    target: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]).optional(),
    lines: z.array(line).max(3).default([]),
  })
  .strict()
  .superRefine(({ kind, lines, target, title, lift, playThrough }, ctx) => {
    if ((lift || playThrough) && kind !== "capture")
      ctx.addIssue({ code: "custom", message: "Screen controls require a capture." });
    if (lift && (target || lift[0] + lift[2] > 1 || lift[1] + lift[3] > 1))
      ctx.addIssue({ code: "custom", message: "Use one rectangle inside the capture instead of a pointer." });
    if (kind === "compare" && title.length > 27)
      ctx.addIssue({ code: "custom", message: "Keep the diff title under 28 characters." });
    if (target && kind !== "capture") ctx.addIssue({ code: "custom", message: "A pointer needs a screen capture." });
    if (kind === "capture" && (lines.length > 1 || (lines.length && !target)))
      ctx.addIssue({ code: "custom", message: "Attach one callout line to a pointer target." });
    if (lines.length && kind === "terminal")
      ctx.addIssue({ code: "custom", message: "Put the command or headline in title." });
    if (
      (["branches", "compare", "example"].includes(kind) && lines.length !== 2) ||
      (kind === "sequence" && lines.length < 2)
    )
      ctx.addIssue({
        code: "custom",
        message: "Use two labels for branches, an example or a comparison, and two or three for a sequence.",
      });
  });
export type Direction = z.output<typeof Visual>;
export function attachDirections(beats: Beat[], input: Direction[] = []) {
  const out = new Map<number, Direction>();
  for (const v of input) {
    const at = beats.flatMap((b, i) => (b.text.includes(v.on) ? [i] : []));
    if (at.length !== 1 || out.has(at[0]) || beats[at[0]].text.indexOf(v.on) !== beats[at[0]].text.lastIndexOf(v.on))
      throw new Error("Choose one unique spoken phrase per visual: " + v.on);
    if (!!beats[at[0]].capture !== (v.kind === "capture") || beats[at[0]].change)
      throw new Error("Match a capture direction to a [show] line and leave diffs separate: " + v.on);
    if (v.playThrough && /\.(png|jpe?g|webp)$/i.test(beats[at[0]].capture!))
      throw new Error("Play through needs a screen recording: " + v.on);
    out.set(at[0], v);
  }
  return out;
}
type Art = ReturnType<typeof pictures>;
const stop =
  /^(?:an?|the|that|which|this|is|it|my|your|our|a|to|with|in|of|and|for|you|so|if|can|but|here.s|how|i|there.s|are|on|we|do|was|has|as|when|then|what|just|have|they|by)$/i;
function headline(b: Beat) {
  const phrase = b.lines.join(" ");
  if (b.kind === "title" && phrase.length <= 34) {
    const start = b.text.toUpperCase().indexOf(phrase);
    if (start >= 0) return b.text.slice(start, start + phrase.length);
  }
  if (b.kind === "chapter") return phrase;
  const words = b.text
    .replace(/[`*“”"?!,]/g, "")
    .replace(/\.$/, "")
    .split(/\s+/);
  // Use a contiguous phrase, never stitch separated words into a new claim.
  const key = words.reduce(
    (best, w, i) => (!stop.test(w) && (stop.test(words[best]) || w.length > words[best].length) ? i : best),
    0,
  );
  let lo = key,
    hi = key;
  while (hi + 1 < words.length && hi - lo < 3 && !stop.test(words[hi + 1])) hi++;
  while (lo > 0 && hi - lo < 3 && !stop.test(words[lo - 1])) lo--;
  return words.slice(lo, hi + 1).join(" ");
}
export function scene(beat: Beat, art: Art, captions: Cue[], override?: Direction) {
  const at = (anchor: string) => {
    const normal = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
    const start = beat.text.toLowerCase().indexOf(anchor.toLowerCase());
    if (start < 0) return 0;
    let remaining = normal(beat.text.slice(0, start)).length;
    for (const c of captions) {
      remaining -= normal(c.text).length;
      if (remaining < 0) return c.at;
    }
    return 0;
  };
  if (override) return { ...override, reveal: at(override.on) };
  const file = beat.text.match(/\b[\w-]{1,18}\.(?:md|json|toml|yaml|txt)\b/i)?.[0];
  const title = headline(beat);
  const make = (kind: string, title: string, lines: string[] = [], reveal = art.reveal) => ({
    kind,
    title,
    lines,
    reveal,
  });
  if (beat.capture) return make("capture", beat.kind === "title" && !beat.population && !beat.change ? title : "");
  if (beat.change) return make("compare", beat.change.name, [beat.change.before, beat.change.after]);
  if (art.graphic === "terminal") return make("terminal", art.detail);
  if (file) return make("file", file, [], at(file));
  if (beat.kind === "stat") return make("stat", beat.focus, beat.lines);
  if (beat.kind === "chapter") return make("chapter", title, [beat.focus]);
  if (beat.kind === "flow") return make("sequence", "", [beat.focus, beat.lines[0]]);
  if (beat.kind === "cta") return make("comment", beat.focus);
  if (art.graphic === "excerpt" && beat.focus === "?") return make("quote", "?", beat.lines);
  if (art.graphic === "excerpt") return make("quote", "", beat.lines);
  if (art.graphic === "repo") return make("repo", art.detail);
  if (art.graphic === "action") return make("action", art.detail);
  if (art.subjects.length)
    return make(
      "tools",
      beat.kind === "title" && !art.subjects.some((x) => title.toLowerCase().includes(x.name.toLowerCase()))
        ? title
        : "",
    );
  return make("title", title, [], at(title));
}
