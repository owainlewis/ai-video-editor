import { alignTake, scriptBeats, type Beat } from "./reel.ts";
import { captionGroups } from "./reel-art.ts";
import type { Decision } from "./reel-sequences.ts";

// Divide an automatic camera edit at spoken phrase boundaries. Never invent a
// word onset if Whisper cannot align a line. Keep a demonstration and result
// together, and leave deliberate typography and diagrams intact.
export function paceRecording(
  beats: Beat[],
  starts: number[],
  words: { text: string; start: number }[],
  duration: number,
  sources: Decision[] = [],
) {
  const out: Beat[] = [],
    times: number[] = [];
  for (let i = 0; i < beats.length; i++) {
    const b = beats[i],
      start = starts[i];
    // The text layout can wrap one sentence at 84 characters. Rebalance
    // a very short tail so it doesn't flash as a separate card.
    const next = beats[i + 1];
    const joinTail =
      next?.continuation &&
      next.kind === "caption" &&
      !next.capture &&
      !next.change &&
      !next.emphasized &&
      !sources[i + 1]?.sequence &&
      (starts[i + 2] ?? duration) - starts[i + 1] < 1;
    const text = joinTail ? b.text + " " + next.text : b.text;
    const end = starts[i + (joinTail ? 2 : 1)] ?? duration;
    const shot = sources[i]?.sequence;
    const keep = () => {
      out.push(b);
      times.push(start);
    };
    if (
      end - start <= 2.05 ||
      out.length + beats.length - i >= 100 ||
      b.emphasized ||
      b.change ||
      b.capture ||
      !["caption", "title"].includes(b.kind) ||
      shot?.source?.result ||
      shot?.source?.reveal
    ) {
      keep();
      continue;
    }
    const groups = captionGroups(text, end - start);
    if (groups.length < 2 || groups.map((g) => g.text).join(" ") !== text) {
      keep();
      continue;
    }
    const heard = words
      .filter((w) => w.start >= start && w.start < end)
      .map((w) => ({ ...w, start: w.start - start }));
    let cues: number[];
    try {
      cues = alignTake(groups, heard, end - start);
    } catch {
      keep();
      continue;
    }
    const cuts = [0];
    while (end - start - cues[cuts.at(-1)!] > 2.05 && out.length + beats.length - i + cuts.length <= 100) {
      const last = cuts.at(-1)!;
      const here = cues[last],
        remaining = end - start - here;
      const target = remaining / Math.max(2, Math.round(remaining / 1.65));
      let best = -1,
        score = Infinity;
      for (let k = last + 1; k < groups.length; k++) {
        const elapsed = cues[k] - here;
        const left = groups
          .slice(last, k)
          .map((g) => g.text)
          .join(" ");
        const right = groups
          .slice(k)
          .map((g) => g.text)
          .join(" ");
        if (
          !heard.some((w) => Math.abs(w.start - cues[k]) < 1e-5) ||
          elapsed < 0.98 ||
          elapsed > 2.2 ||
          remaining - elapsed < 0.98 ||
          !left.includes(" ") ||
          !right.includes(" ")
        )
          continue;
        if (/\b(?:the|a|an|in|of|for|to|your|my|its|and|or|with|at|that|this|from|by)$/i.test(left)) continue;
        if (
          shot?.anchor &&
          text.includes(shot.anchor) &&
          !left.includes(shot.anchor) &&
          !right.includes(shot.anchor) &&
          last === 0
        )
          continue;
        const cost =
          Math.abs(elapsed - target) -
          (/[,;:]$/.test(left) || /^(?:and|but|so|then|because|when|instead|that)\b/i.test(right) ? 0.24 : 0);
        if (cost < score) {
          score = cost;
          best = k;
        }
      }
      if (best < 0) break;
      cuts.push(best);
    }
    if (cuts.length === 1) {
      keep();
      continue;
    }
    const pieces = cuts.map((first, j) =>
      groups
        .slice(first, cuts[j + 1])
        .map((g) => g.text)
        .join(" "),
    );
    const offset = i === 0 ? 0 : 1;
    const parsed = scriptBeats((offset ? "Intro.\n" : "") + pieces.join("\n")).slice(offset);
    if (
      parsed.length !== pieces.length ||
      parsed.some((p, j) => p.text !== pieces[j]) ||
      (shot?.anchor && !pieces.some((p) => p.toLowerCase().includes(shot.anchor!.toLowerCase())))
    ) {
      keep();
      continue;
    }
    if (joinTail) i++;
    out.push(...parsed);
    times.push(...cuts.map((k) => start + cues[k]));
  }
  return { beats: out, starts: times };
}
