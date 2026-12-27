import type { Cue } from "./reel-art.ts";

export type WordBox = {
  text: string;
  line: string;
  confidence: number;
  x: number;
  y: number;
  w: number;
  h: number;
};
export type Detail = { at: number; box: number[] };
const token = (s: string) => s.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
const weak = new Set(
  "a i he she us me it can be at is in of by to or his on one but for all do get out see now if the my your our its there here's it's some other they that have show use using after before always never also go and for going into want then will about first need example where should just start this from with more does those you're would what when these their make which don't".split(
    " ",
  ),
);

// Match within a single OCR line. Never stitch together unrelated columns,
// store the rest of the screen text or render an OCR transcript.
export function details(boxes: WordBox[], captions: Cue[], length: number): Detail[] {
  const speech = captions.flatMap((c) => c.text.split(/\s+/).map((word) => ({ word: token(word), at: c.at })));
  const terms = boxes.map((b) => token(b.text));
  const candidates: { at: number; score: number; box: number[]; start: number; end: number }[] = [];
  for (const [start, first] of speech.entries()) {
    if (!first.word || weak.has(first.word)) continue;
    for (let n = 1; n <= 4 && start + n <= speech.length; n++) {
      const phrase = speech.slice(start, start + n).map((s) => s.word);
      if (
        speech[start + n - 1].at - first.at > 0.65 ||
        phrase.some((w) => !w) ||
        weak.has(phrase[n - 1]) ||
        phrase.join("").length < 5
      )
        continue;
      const hits = terms.flatMap((w, i) =>
        w === phrase[0] && phrase.every((part, k) => terms[i + k] === part && boxes[i + k].line === boxes[i].line)
          ? [i]
          : [],
      );
      if (hits.length !== 1) continue;
      const group = boxes.slice(hits[0], hits[0] + n);
      if (
        group.some(
          (w, i) =>
            w.confidence < 80 ||
            w.h < 12 ||
            (i > 0 && (w.x < group[i - 1].x || w.x - group[i - 1].x - group[i - 1].w > w.h * 1.6)),
        )
      )
        continue;
      const x = group[0].x,
        right = Math.max(...group.map((w) => w.x + w.w));
      const y = Math.min(...group.map((w) => w.y)),
        bottom = Math.max(...group.map((w) => w.y + w.h));
      if ((right - x) / (bottom - y) > 23) continue;
      candidates.push({
        at: first.at,
        score: phrase.join("").length + 3 * n,
        box: [x, y, right - x, bottom - y],
        start,
        end: start + n,
      });
    }
  }
  const selected: typeof candidates = [];
  for (const c of candidates.sort((a, b) => b.score - a.score)) {
    if (
      c.at > length - 0.45 ||
      selected.some(
        (s) =>
          Math.abs(c.at - s.at) < 0.72 ||
          (s.start < c.end && s.end > c.start) ||
          (s.box[0] === c.box[0] && s.box[1] === c.box[1]),
      )
    )
      continue;
    selected.push(c);
    if (selected.length === 3) break;
  }
  return selected.sort((a, b) => a.at - b.at).map(({ at, box }) => ({ at, box }));
}
