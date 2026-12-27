import { layoutOf, weight, type Ratings } from "./reel-library.ts";
import { z } from "zod";
import type { Beat } from "./reel.ts";
import type { Decision } from "./reel-sequences.ts";

const term = z
  .string()
  .trim()
  .min(1)
  .max(65)
  .regex(/[\p{L}\p{N}]/u);
const filename = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,90}\.(mp4|png)$/);
export const Source = z.object({
  // Describes a reusable library asset. No scripts, shot numbers or edit timings.
  file: filename,
  // A filmed action can include its consequence and a camera cut.
  // Each companion must also be a registered local source.
  result: filename.optional(),
  angle: filename.refine((name) => name.endsWith(".mp4")).optional(),
  // A factual callout from the recorded example, only on its exact cue.
  reveal: z.object({ cue: term, value: term.refine((v) => v.length <= 24) }).optional(),
  topic: z.array(term).min(1).max(16),
  tags: z.array(term).min(1).max(30),
  title: term.refine((s) => s.length <= 32),
  credit: term.refine((s) => s.length <= 44),
  url: z
    .string()
    .url()
    .regex(/^https:\/\//)
    .optional(),
  point: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]).optional(),
  kind: z.enum(["page", "demo", "figure", "example", "take", "support"]),
});
export type Source = z.infer<typeof Source>;

// Keep matching local. Recognition of a product opens its library, not every
// shot in that library. A second match in this sentence chooses the detail.
const tokens = (v: string) => v.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
function locate(text: string[], label: string) {
  const parts = tokens(label);
  return parts.length && text.some((_, i) => parts.every((word, j) => word === text[i + j]));
}
export function sourcePlan(
  beats: Beat[],
  sources: Source[],
  locks: ReadonlyMap<number, unknown>,
  ratings: Ratings = {},
  hasCamera = false,
): Decision[] {
  const spoken = beats.map((b) => tokens(b.text)),
    plan: Decision[] = beats.map(() => ({}));
  const footage = (file: string) => weight(ratings["footage:" + file]);
  const support = new Set(sources.filter((s) => s.kind === "support" && footage(s.file) >= 0).map((s) => s.file));
  sources = sources.filter((s) => s.kind !== "support");
  const topics = [...new Set(sources.flatMap((source) => source.topic))];
  const named = spoken.map((row) => topics.filter((topic) => locate(row, topic)));
  const candidates = sources.flatMap((source) => {
    const scene = weight(ratings["scene:" + source.file]);
    if (scene === -Infinity || footage(source.file) === -Infinity) return [];
    const result = source.result && support.has(source.result) ? source.result : undefined;
    const angle = !hasCamera && source.angle && support.has(source.angle) ? source.angle : undefined;
    const layout = layoutOf({ kind: source.kind, result, angle }, hasCamera);
    // Preferences rank otherwise eligible matches. The topic, exact cue and manual locks still win.
    const component = weight(ratings["component:" + layout]);
    const preference =
      scene +
      footage(source.file) +
      (Number.isFinite(component) ? component : 0) +
      (result ? footage(result) * 0.5 : 0) +
      (angle ? footage(angle) * 0.5 : 0);
    const topic = source.topic.filter((t) => spoken.some((row) => locate(row, t)));
    if (!topic.length) return [];
    return beats.flatMap((b, i) => {
      if (
        locks.has(i) ||
        b.emphasized ||
        b.capture ||
        b.population ||
        b.change ||
        b.continuation ||
        ["chapter", "flow", "cta", "terminal"].includes(b.kind)
      )
        return [];
      const matches = source.tags
        .filter((tag) => locate(spoken[i], tag))
        .sort((a, b) => tokens(b).length - tokens(a).length || b.length - a.length);
      if (!matches.length) return [];
      // A new subject takes priority. Allow its short name within a
      // recognized longer topic, or a phrase the source explicitly tags.
      if (
        named[i].length &&
        !named[i].some((t) => topic.some((label) => locate(tokens(label), t)) || matches.includes(t))
      )
        return [];
      // Never place a benchmark or range using a vague tag alone.
      if (source.tags.some((tag) => /\d/.test(tag)) && !matches.some((tag) => /\d/.test(tag))) return [];
      const negative = /\b(no|not|never|cannot|without|\w+n['’]t)\b/i;
      if (negative.test(b.text) && !matches.some((m) => negative.test(m))) return [];
      const anchor = matches[0],
        name = topic.some((t) => locate(spoken[i], t));
      if (
        source.kind === "example" &&
        (i === 0 || /\b(?:her|his|their|demo|reports?|percent|says)\b/i.test(b.text))
      )
        return [];
      const specific =
        tokens(anchor).length > 1 ||
        (anchor.length >= 5 &&
          !/^(?:agent|agents|model|skill|review|change|access|checks|files|rules|thread|project|actions|tests|coding|phone|computer|needs|types|code)$/i.test(
            anchor,
          ));
      if (!specific && matches.length === 1 && !name && source.kind !== "example") return [];

      if (b.kind === "stat" && !specific) return [];
      const score =
        preference * 24 +
        (/\d/.test(anchor) ? 4 : 0) +
        (name ? 2 : 0) +
        Math.min(matches.length, 4) +
        tokens(anchor).length * 2 +
        (source.kind === "take" ? 18 : source.kind === "page" ? 0 : 2) +
        (i === 0 ? 6 : 0) +
        Math.min(anchor.length, 18) * 0.03;
      return [{ source, i, anchor, score }];
    });
  });
  const used = new Set<string>();
  const documentAt = (i: number) => plan[i]?.sequence?.source?.kind === "page";
  const full = (i: number) => !!plan[i]?.sequence && plan[i].sequence?.source?.kind !== "take";
  for (const { source, i, anchor } of candidates.sort(
    (a, b) => b.score - a.score || a.i - b.i || a.source.file.localeCompare(b.source.file),
  )) {
    if (plan[i].sequence || used.has(source.file)) continue;
    if (source.kind === "page" && (documentAt(i - 1) || documentAt(i + 1))) continue;
    if (
      source.kind !== "take" &&
      ((full(i - 2) && full(i - 1)) || (full(i - 1) && full(i + 1)) || (full(i + 1) && full(i + 2)))
    )
      continue;
    // Disable a layout before claiming any assets. A retired split can
    // still show its action on its own without the camera.
    const possible = (file?: string) => (file && support.has(file) && !used.has(file) ? file : undefined);
    const result = possible(source.result);
    let angle = hasCamera ? undefined : possible(source.angle);
    const rank = (camera?: string) =>
      weight(ratings["component:" + layoutOf({ kind: source.kind, result, angle: camera }, hasCamera)]);
    if (angle && rank(angle) < rank()) angle = undefined;
    if (rank(angle) === -Infinity) continue;
    used.add(source.file);
    const partners: Partial<Source> = {};
    if (source.kind === "take") {
      for (const key of ["result", "angle"] as const) {
        const file = key === "angle" ? angle : result;
        if (!file || used.has(file) || !support.has(file)) continue;
        partners[key] = file;
        if (key === "result") used.add(file);
      }
    }
    const reveal =
      source.kind === "take" && source.reveal && locate(spoken[i], source.reveal.cue) ? source.reveal : undefined;
    plan[i] = {
      sequence: {
        layout: "print",
        title: source.title,
        lines: [],
        anchor: reveal?.cue ?? anchor,
        light: !!reveal || source.kind === "figure" || source.kind === "demo",
        source: { ...source, reveal, result: partners.result, angle: partners.angle },
      },
      insert: {
        kind: "proof",
        asset: "captures/sources/" + source.file,
        label: source.title,
        match: tokens(anchor),
      },
    };
  }
  // Give a second full-width demonstration space between operator shots.
  // A deliberate three-panel comparison can still use the operator.
  let lastAngle = -2;
  for (const [i, shot] of plan.entries()) {
    const source = shot.sequence?.source;
    if (!source?.angle) continue;
    if (
      used.has(source.angle) ||
      (i === lastAngle + 1 &&
        !source.result &&
        ratings["component:solo"] !== "retire" &&
        ratings["component:split"] !== "keep")
    ) {
      delete source.angle;
      if (ratings["component:" + layoutOf(source)] === "retire") plan[i] = {};
    } else {
      used.add(source.angle);
      lastAngle = i;
    }
  }
  return plan;
}
