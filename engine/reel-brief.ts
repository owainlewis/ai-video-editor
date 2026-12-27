// Quote source sentences. Never put new claims or a first-person experience
// in the speaker's mouth. These are optional reading prompts, not narration.
export const spokenCopy = (input: string) =>
  input
    .replace(/\[(?:show|change):[^\]]*\]/gi, "")
    .replace(/\*\*|\x60/g, "")
    .trim();

function lines(input: string) {
  const segmenter = new Intl.Segmenter("en", { granularity: "sentence" });
  return spokenCopy(input)
    .split(/\n+/)
    .flatMap((row) => Array.from(segmenter.segment(row), (p) => p.segment.trim()))
    .map((s) => s.replace(/^(?:[-*•]|#+)\s+/, ""))
    .filter(Boolean);
}
const general =
  /^(?:(?:and|so|but)\s+)?(?:this (?:is|one|tool|thing|bug|feature|update|changes)|it\b|that\b|these\b|they\b|he\b|she\b|can you (?:see|spot|guess)|watch this|here['’]s (?:how|why|the)|you (?:won['’]t believe|need to see)|imagine (?:this|if))/i;
const concrete =
  /[$£€]\d|\d+(?:\.\d+)?%|\b(?:because|costs?|charges?|charged|saved|failed|broke|instead of|so you can|lets you|caught|fix(?:es|ed)?|stops?|reduces?|cut|found|missed|lost|without|mistake|every time)\b/i;
const noise =
  /^(?:https?:|subscribe|comment\b|follow me|read more|share this|sign up|cookie|table of contents|all rights reserved)/i;
const terms = (s: string) =>
  new Set(
    (s.toLowerCase().match(/[a-z0-9]{4,}/g) ?? []).filter(
      (w) =>
        !/^(?:that|they|your|what|with|than|this|will|from|about|there|when|have|their|some|were|then|into|just|these|which)$/.test(
          w,
        ),
    ),
  );
function overlap(a: Set<string>, b: Set<string>) {
  let n = 0;
  for (const v of a) if (b.has(v)) n++;
  return n;
}
export function talkingPoints(text: string) {
  const pool = lines(text)
    .filter((s) => s.length >= 18 && s.length <= 240 && !noise.test(s))
    .slice(0, 220);
  if (!pool.length) return [];
  const points = pool.map((line, i) => ({ line, i, terms: terms(line) }));
  const first = points.find((p) => !general.test(p.line) && p.terms.size > 1) ?? points[0];
  const picks = [first];
  // Prefer a connected explanation or observed result over narration about
  // setup. Whole sentences stay in source order with their qualifiers.
  const detail =
    /\b(?:tested|costs?|charges?|dollars?|cents?|minutes?|hours?|users?|twice|doubled|percent|example)\b|\d/i;
  const result =
    /\b(?:because|still|failed|fails|passed|turns out|saved|instead|caught|fixed|therefore|but|unless|only if|means|mistake)\b/i;
  const next = points.filter((p) => p.i > first.i && p.i - first.i <= 32 && !general.test(p.line));
  const ranked = next
    .map((p) => {
      const nearby = points.slice(Math.max(first.i, p.i - 4), p.i + 5);
      const links = nearby.filter((other) => other !== p && overlap(p.terms, other.terms) > 0).length;
      const evidence =
        Number(detail.test(p.line)) * 2 + Number(concrete.test(p.line)) * 2 + Number(result.test(p.line)) * 3;
      const score =
        evidence + Math.min(2, links) + Math.min(2, overlap(p.terms, first.terms)) * 2 - (p.i - first.i) / 7;
      return { ...p, score };
    })
    .sort((a, b) => b.score - a.score);
  for (const row of ranked) {
    if (picks.length >= 3) break;
    if (row.score <= 0) continue;
    if (picks.some((x) => x.line === row.line || overlap(x.terms, row.terms) >= Math.max(2, 0.8 * row.terms.size)))
      continue;
    if (picks.length === 2 && !picks.some((x) => overlap(x.terms, row.terms))) continue;
    picks.push(row);
  }
  return picks.sort((a, b) => a.i - b.i).map((x) => x.line);
}

export function openingCheck(text: string) {
  const [first, ...rest] = lines(text);
  if (!first) return;
  const tease = general.test(first) && !/\b(?:lets you|means|because|so you can)\b/i.test(first);
  const jargon = /^(?:\/\S+|[.$][a-z]|npm |git |curl |[a-z]+\.(?:md|json|yaml)\b)/i.test(first);
  const hype =
    /\b(?:game[ -]?changer|changes everything|mind[ -]?blowing|you need to know|revolutionary|next level)\b/i.test(
      first,
    );
  const news =
    /\b(?:announced|released|launched|introducing|unveiled|new feature)\b/i.test(first) && !concrete.test(first);
  const runsLong = first.split(/\s+/).length > 21 && !concrete.test(first.split(/\s+/).slice(0, 14).join(" "));
  if (!tease && !hype && !news && !jargon && !runsLong) return;
  const note = jargon
    ? "What does this let someone do? Say that before the command."
    : hype
      ? "What actually changed? Show a result the viewer can check."
      : tease
        ? "What’s happening, and who’s affected? Name it before asking people to guess."
        : news
          ? "What can someone do now that they couldn’t do before?"
          : "What would someone learn if they only heard the first five seconds?";
  const candidate = rest
    .slice(0, 8)
    .filter(
      (s) =>
        !general.test(s) &&
        !/^(?:now|then|next|finally|the second|but|so|instead)\b/i.test(s) &&
        !noise.test(s) &&
        concrete.test(s) &&
        s.length < 165,
    )
    .sort((a, b) => Number(/\d|dollars?|cents?/i.test(b)) - Number(/\d|dollars?|cents?/i.test(a)))[0];
  return { first, note, candidate };
}
