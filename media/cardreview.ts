// The library review (2026-11-27, Owain: "Should we improve the quality of stuff in the gallery?").
// Owain marks each card in the gallery keep, improve or remove, with a line on why; Claude reads the
// marks and acts on them (a card removed from the library, a card's code improved, a lab piece
// promoted), and each reason becomes a rule or a check. Claude's own take sits beside his, pre-filled
// so he can agree with one click, and never counts as his.
//
// Data in styles/library-review.json, read on every request. Keys are library card ids
// (`blueprint.t2.chart.bar`) or a lab graphic (`custom:delta`).
import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./tools.ts";

export const VERDICTS = ["keep", "improve", "remove"] as const;
export type Verdict = (typeof VERDICTS)[number];
export type Mark = { verdict?: Verdict; note?: string; at?: string };
export type CardReview = { owain: Record<string, Mark>; claude: Record<string, { verdict: Verdict; note: string }> };

export const CARD_REVIEW = join(ROOT, "styles", "library-review.json");
const KEY = /^(blueprint\.[a-z0-9.-]+|custom:[a-z0-9-]+)$/;
export const NOTE_MAX = 500;

export function readCardReview(file = CARD_REVIEW): CardReview {
  if (!existsSync(file)) return { owain: {}, claude: {} };
  const raw = JSON.parse(readFileSync(file, "utf8")) as Partial<CardReview>;
  return { owain: raw.owain ?? {}, claude: raw.claude ?? {} };
}

// One of Owain's marks, merged into what is there: `verdict: null` clears the verdict, an empty note
// clears the note, and a mark left with neither is dropped.
export function setMark(review: CardReview, id: string, change: { verdict?: Verdict | null; note?: string }, now = new Date()): CardReview {
  const next: Mark = { ...review.owain[id] };
  if (change.verdict === null) delete next.verdict;
  else if (change.verdict) next.verdict = change.verdict;
  if (change.note !== undefined) {
    const note = change.note.trim();
    if (note) next.note = note;
    else delete next.note;
  }
  const owain = { ...review.owain };
  if (next.verdict || next.note) owain[id] = { ...next, at: now.toISOString() };
  else delete owain[id];
  return { ...review, owain };
}

export function saveMark(id: unknown, change: { verdict?: unknown; note?: unknown }, file = CARD_REVIEW): CardReview {
  if (typeof id !== "string" || !KEY.test(id)) throw Object.assign(new Error(`not a card: ${String(id)}`), { code: 400 });
  const v = change.verdict;
  if (v !== undefined && v !== null && !(VERDICTS as readonly unknown[]).includes(v)) throw Object.assign(new Error(`verdict is one of ${VERDICTS.join(", ")}`), { code: 400 });
  const n = change.note;
  if (n !== undefined && (typeof n !== "string" || n.length > NOTE_MAX)) throw Object.assign(new Error(`a note is text, ${NOTE_MAX} characters at most`), { code: 400 });
  const next = setMark(readCardReview(file), id, { verdict: v as Verdict | null | undefined, note: n as string | undefined });
  const part = `${file}.partial`;
  writeFileSync(part, `${JSON.stringify(next, null, 2)}\n`);
  renameSync(part, file);
  return next;
}
