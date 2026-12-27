// Reusable visual decisions live with the local library. A cue must match real
// words in the current beat, and can require additional context in the script.
import { z } from "zod";
import type { Beat } from "./reel.ts";
import type { Panel } from "./reel-storyboard.ts";
import type { Cue } from "./reel-art.ts";
import type { Insert } from "./reel-director.ts";

const phrase = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .regex(/[\p{L}\p{N}]/u);
const path = z
  .string()
  .trim()
  .min(1)
  .max(180)
  .refine((s) => !s.includes("\\") && s.split("/").every((part) => part.length > 0 && !part.startsWith(".")));
const item = z.string().trim().min(1).max(28);
export const Motif = z
  .object({
    on: z.array(phrase).min(1).max(20),
    topic: z.array(phrase).max(12).default([]),
    title: item,
    layout: z.enum(["print", "sheet", "ports", "index", "flow", "queue", "terminal", "prompt", "folder"]),
    lines: z.array(item).max(5).default([]),
    backdrop: path.optional(),
    screen: path.optional(),
    light: z.boolean().default(false),
    focus: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]).optional(),
    opening: z.boolean().default(false),
  })
  .strict()
  .refine((m) => {
    if (m.backdrop && m.light) return false;
    if (m.layout === "print")
      return (
        !!m.screen &&
        m.lines.length <= 2 &&
        (!m.focus || !m.lines.length) &&
        (!m.focus || m.focus[1] - m.focus[0] >= 0.05)
      );
    if (m.screen || m.focus) return false;
    if (m.layout === "ports" || m.layout === "sheet")
      return !m.backdrop && m.light && m.lines.length === (m.layout === "ports" ? 2 : 4);
    if (m.layout === "folder") return m.lines.length >= 2 && m.lines.length <= 4;
    if (m.layout === "index") return m.lines.length >= 2;
    if (m.layout === "prompt") return m.lines.length > 0 && m.lines.length <= 3;
    if (m.layout === "terminal") return m.lines.length > 0;
    return m.lines.length === 3;
  });
export type Motif = z.infer<typeof Motif>;
export type Sequence = Pick<Motif, "title" | "layout" | "lines" | "light" | "focus" | "backdrop"> & { anchor: string; source?: import("./reel-sources.ts").Source };
export type Decision = { sequence?: Sequence; insert?: Insert };

const words = (s: string): string[] => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
function find(text: string[], phrase: string) {
  const parts = words(phrase);
  if (!parts.length) return -1;
  return text.findIndex((_, i) => parts.every((word, j) => text[i + j] === word));
}

// Recalculate the reveal when a new voice changes the timing. Anchors may
// span two caption groups, e.g. "project" / "status updates".
export function cueTime(anchor: string, cues: Cue[]) {
  const tokens = cues.flatMap((c) => words(c.text).map((word) => ({ word, at: c.at })));
  const i = find(
    tokens.map((t) => t.word),
    anchor,
  );
  return i < 0 ? undefined : tokens[i].at;
}

// Lead on the actual backdrop, then clear it for the explanation. Keep
// explicitly timed rows visible and never delay a moving demonstration.
export function openingTitle(seq: ReturnType<typeof timeSequence>, cues: Cue[], length: number, still: boolean) {
  if (!seq.backdrop || seq.light || !["queue", "folder", "index", "flow", "print"].includes(seq.layout))
    return;
  const print = seq.layout === "print";
  if (print ? !still || !!seq.lines.length : !!seq.points) return;
  const hold = seq.layout === "folder" ? 1.2 : seq.layout === "index" ? 0.85 + 0.2 * seq.lines.length : 1.4;
  const last = Math.min(2.4, seq.cue, length - hold);
  const at = cues.filter(c => c.at >= 1 && c.at <= last).at(-1)?.at;
  if (at === undefined) return;

  const words = seq.title.split(/\s+/);
  if (words.length < 2 || words.length > 7) return;
  // Keep clauses together, then prefer a short top line and a balanced base.
  let best = -Infinity;
  let lines: string[] = [];
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(" ");
    const b = words.slice(i).join(" ");
    const score = (/[.?!:]$/.test(a) ? 30 : 0)
      - (/^(a|the|to|of|and|in|your|with|for)$/i.test(words[i-1]) ? 15 : 0)
      - Math.abs(a.length - b.length * 0.85);
    if (score > best) {
      best = score;
      lines = [a, b];
    }
  }
  return { lines, at };
}

export function timeSequence(motif: Sequence, captions: Cue[]) {
  const times = motif.lines.map((line) => cueTime(line, captions));
  const matched = times.filter((t): t is number => t !== undefined);
  const points =
    matched.length && matched.length === times.length && matched.every((t, j) => j === 0 || t > matched[j - 1])
      ? matched
      : undefined;
  return { ...motif, cue: cueTime(motif.anchor, captions) ?? 0, points };
}

// Preserve the speaker's list and order. Only concrete, fully enumerated
// lists qualify. Never interpret a disjunction or a sentence as file names.
function spokenList(text: string): Sequence | undefined {
  const list = text.match(
    /(?:^|\s)((?:[a-z0-9-]+ ){0,2}(?:files|inputs|outputs|prerequisites|dependencies|steps|requirements))\s*:\s*(.+?)[.!]?$/i,
  );
  if (!list || /\b(?:no|not|without|never|or|except|cannot|\w+n['’]t)\b/i.test(text)) return;
  const [, subject, items] = list;
  const lines = items.split(/,\s*(?:and )?|\s+and\s+/i).map((s) => s.trim());
  if (
    lines.length < 2 ||
    lines.length > 4 ||
    lines.some((s) => !s || s.length > 22 || words(s).length > 4) ||
    new Set(lines).size !== lines.length
  )
    return;
  const noun = subject.split(" ").at(-1)!;
  const count = subject.match(/\b(two|three|four|\d+)\b/i)?.[0].toLowerCase();
  if (/\b(?:one|five|six|seven|eight|nine|ten|eleven|twelve)\b/i.test(subject)) return;
  if (count && count !== String(lines.length) && count !== ["", "", "two", "three", "four"][lines.length]) return;
  const folder = noun.toLowerCase() === "files";
  if (folder && !lines.every((v) => /^[\w.-]+\.[a-z0-9]{1,8}$/i.test(v))) return;
  return {
    layout: folder ? "folder" : "index",
    lines,
    title: noun[0].toUpperCase() + noun.slice(1),
    anchor: lines[0],
    light: true,
  };
}

export function sequencePlan(
  beats: Beat[],
  panels: Panel[],
  locks: ReadonlyMap<number, unknown>,
  screens: string[],
  motifs: Motif[],
) {
  const script = beats.flatMap((b) => words(b.text));
  const spoken = beats.map((b) => words(b.text));
  const plan: Decision[] = beats.map(() => ({}));
  const eligible = beats.map(
    (b, i) =>
      !locks.has(i) &&
      !b.capture &&
      !b.change &&
      !b.population &&
      !["stat", "chapter", "cta", "terminal", "flow"].includes(b.kind) &&
      ["passage", "title", "illustration", "tools", "action", "file", "repo", "quote"].includes(panels[i].kind),
  );
  const candidates = motifs.flatMap((m, id) => {
    const asset = m.screen && "captures/auto/" + m.screen;
    if ((asset && !screens.includes(asset)) || (m.topic.length && !m.topic.some((t) => find(script, t) >= 0)))
      return [];
    return spoken.flatMap((text, i) => {
      if (!eligible[i] || (m.opening && i !== 0)) return [];
      const anchor = m.on.filter((a) => {
        if (find(text, a) < 0) return false;
        // Both disconnects must be explicitly authorised by the same phrase.
        // A shared first clause can precede a different (or positive) second one.
        if (m.layout !== "ports") return true;
        const clause = words(a);
        const first = find(clause, m.lines[0]);
        return first >= 0 && find(clause.slice(first + words(m.lines[0]).length), m.lines[1]) >= 0;
      }).sort((a, b) => words(b).length - words(a).length)[0];
      if (!anchor) return [];
      // Skip an illustrative request when the following captures demonstrate
      // the same subject. One shared product name alone is insufficient.
      if (m.layout === "prompt") {
        const upcoming = new Set(beats.slice(i + 1, i + 4).filter(b => b.capture).flatMap(b => words(b.text)));
        const overlap = new Set(m.lines.flatMap(words).filter(w => w.length >= 5 && upcoming.has(w)));
        if (overlap.size >= 2) return [];
      }
      // Avoid showing a positive demo over a warning. Negative anchors opt in explicitly.
      const neg = /\b(?:cannot|never|without|no|not|nothing|\w+n['’]t)\b/i;
      if (neg.test(beats[i].text) && !neg.test(anchor)) return [];
      const { title, layout, lines, light, focus, backdrop } = m;
      const score = words(anchor).length + (m.opening ? 10 : 0) + (m.topic.length ? 0.5 : 0);
      return [{ i, id, score, asset, anchor, sequence: { title, layout, lines, light, focus, anchor, backdrop } }];
    });
  });
  const used = new Set<number>(),
    reserved = new Set<string>();
  for (const { i, id, asset, anchor, sequence } of candidates.sort((a, b) => b.score - a.score)) {
    if (plan[i].sequence || used.has(id) || (asset && reserved.has(asset))) continue;
    used.add(id);
    plan[i].sequence = sequence;
    if (asset) {
      reserved.add(asset);
      plan[i].insert = { kind: "proof", label: sequence.title, asset, match: words(anchor) };
    }
  }
  for (const [i, beat] of beats.entries()) {
    if (!eligible[i] || plan[i].sequence) continue;
    const list = spokenList(beat.text);
    if (list) plan[i].sequence = list;
  }
  return plan;
}

// New libraries get a readable opener without needing to author cues. Screen
// labels come from the editor's filename. Preserve sparse or unlabelled shots.
export function mountScreens(decisions: Decision[], beats: Beat[]) {
  return decisions.map((choice, i) => {
    const asset = choice.insert;
    if (
      choice.sequence ||
      !asset ||
      asset.kind !== "proof" ||
      !asset.label ||
      asset.label.length > 28 ||
      decisions[i - 1]?.insert?.kind === "proof" ||
      !asset.match.length
    )
      return choice;
    const text = words(beats[i].text);
    const anchor = text.find((w) => asset.match.includes(w) || asset.match.includes(w.replace(/s$/, "")));
    if (!anchor) return choice;
    const sequence: Sequence = { title: asset.label, layout: "print", lines: [], light: false, anchor };
    return { ...choice, sequence };
  });
}

// Only an entire, short sentence can interrupt the picture. Keep the literal
// text on screen so a qualification or negation can never get lost.
export function isReversal({ text, continuation }: Pick<Beat, "text" | "continuation">, length: number) {
  if (continuation || !(length >= 0.9 && length <= 2.4)) return false;
  const line = text.trim().toLowerCase().replaceAll("’", "'").replace(/[.!]$/, "");
  return /^(it|that|the result|the output) (did(n't| not) (change|work|move|improve|help)|(had|has)(n't| not) (changed|worked|moved|improved)|failed|broke|stayed the same)$/.test(line)
    || /^nothing (changed|worked|happened|moved)$/.test(line);
}
