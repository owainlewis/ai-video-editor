import type { Beat } from "./reel.ts";
import { scene, type Direction } from "./reel-direction.ts";
import { pictures, type Cue } from "./reel-art.ts";

// The language model can point at words, never supply the text drawn on screen.
// Recover dropped articles only when both ends identify a single short span.
export function highlights(beats: Beat[], response: string) {
  const found: Record<number, string> = {};
  for (const line of response.split("\n")) {
    const match = line.match(/^\s*(\d+)[.:)]\s+(.+?)\s*$/);
    if (!match) continue;
    const i = Number(match[1]);
    if (!beats[i] || found[i]) continue;
    const raw = beats[i].text;
    const tokens = (s: string) => [...s.matchAll(/[\p{L}\p{N}'’_-]+/gu)];
    const target = tokens(match[2]);
    if (!target.length || target.length > 6) continue;
    const words = tokens(raw);
    const candidates: string[] = [];
    for (let start = 0; start < words.length; start++) {
      let j = 0;
      for (let k = start; k < Math.min(words.length, start + 7); k++) {
        if (words[k][0].toLowerCase() !== target[j][0].toLowerCase()) {
          if (j && /^(the|an?|my|on|in|of|your|our)$/i.test(words[k][0])) continue;
          break;
        }
        if (++j === target.length) {
          const text = raw.slice(words[start].index, words[k].index! + words[k][0].length);
          if (text.length <= 36 && text.length > 2 && !/[\x60]/.test(text) && !/[\d]/.test(text)) candidates.push(text);
          break;
        }
      }
    }
    if (candidates.length === 1) found[i] = candidates[0];
  }
  return found;
}

const negative = /\b(?:never|not|no|without|cannot|\w+n['’]t)\b/i;
const artWords: [string, RegExp][] = [
  [
    "calendar",
    /\b(?:today|tomorrow|yesterday|mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|saturdays?|sundays?|days?|weeks?|months?|years?|schedule|deadline|calendar)\b/i,
  ],
  ["clock", /\b(?:hours?|minutes?|seconds?|midnight|timeout|waiting|time|night)\b/i],
  ["screen", /\b(?:laptops?|computers?|screens?|monitors?|slides?|presentation|desktop|browsers?|websites?|pages?)\b/i],
  ["pencil", /\b(?:draw|drew|sketch\w*|notes?|pencil|napkins?|write|writing|draft|paper|wrote|rewrite)\b/i],
  ["database", /\b(?:data|databases?|tables?|rows?|sql|storage|cache[sd]?|backups?)\b/i],
  [
    "folder",
    /\b(?:folders?|director(?:y|ies)|repositor(?:y|ies)|repos?|project|files?|documents?|dependencies|downloads?|codebase)\b/i,
  ],
  ["chat", /\b(?:messages?|emails?|inbox|reply|feedback|asked|conversation|discussion|reviews?|comments?)\b/i],
  ["people", /\b(?:customers?|clients?|teams?|people|person|users?|developers?|colleagues?|friends?|family)\b/i],
  [
    "code",
    /\b(?:codes?|builds?|functions?|codebase|errors?|programming|bugs?|tests?|testing|logs?|scripts?|debug\w*|commands?|software)\b/i,
  ],
  ["lock", /\b(?:private|protect\w*|prevent\w*|lock\w*|secur\w+|privacy|permission\w*|passwords?|keys?|access)\b/i],
];
const clean = (s: string) =>
  s
    .replace(/[.!?,:;]+$/, "")
    .replaceAll("\x60", "")
    .trim();
const joiners =
  /^(?:and|or|but|as|a|the|then|that|to|for|of|is|on|in|it|when|there|this|if|be|within|which|are|with|from|into|so|at|your|you|i|my|by|an|can|our|how|did|its|about|was|do|really|has|had|they|have|will|just|any|every|their|would|could|should)$/i;

function focusPhrase(text: string, focus?: string) {
  const full = clean(text);
  if (focus && focus.length <= 34 && !joiners.test(focus)) return focus;
  if (full.length <= 29) return full;
  const phrases = full.split(/[,;:]?\s+/);
  const groups: string[][] = [[]];
  for (const word of phrases) {
    if (joiners.test(word)) {
      if (groups.at(-1)!.length) groups.push([]);
    } else groups.at(-1)!.push(word);
  }
  const score = (s: string) =>
    Math.min(s.length, 20) + (s.includes(" ") ? 6 : 0) + (artWords.some(([, re]) => re.test(s)) ? 7 : 0);
  const options = groups
    .map((g) => g.join(" "))
    .filter((s) => s && s.length <= 33 && full.includes(s))
    .sort((a, b) => score(b) - score(a));

  // A complete clause reads better than an arbitrary fragment when there is no clear subject.
  if (full.length <= 44 || !options[0] || !artWords.some(([, re]) => re.test(options[0]))) return full;
  return options[0];
}

// Both numbers must have matching units. Do not parse the first
// digit group of a price or a decimal as the final value.
function comparison(text: string) {
  const match = text.match(
    /\bfrom\s+([£€$]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)\s*(%|[a-z]+)?\s+to\s+([£€$]?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?)\s*(%|[a-z]+)?(?=$|[.,!?](?!\d)|\s)/i,
  );
  if (!match) return;
  const [, x, u = "", y, v = ""] = match;
  if (u.toLowerCase() !== v.toLowerCase() || x[0].match(/[£€$]/)?.[0] !== y[0].match(/[£€$]/)?.[0]) return;
  const values = [x, y].map((n) => Number(n.replace(/[£€$,]/g, "")));
  if (!values.every(Number.isFinite) || values[0] === values[1] || x.length > 10 || y.length > 10 || u.length > 12)
    return;
  return { title: u, lines: [x, y], values, on: y };
}

function route(text: string) {
  // Keep endpoints and payload separate. Only a directional verb licenses an arrow.
  const match = clean(text).match(
    /^(?:the |a |an )?([\w-]+(?: [\w-]+)?) (?:send|write|pass|forward|return|post|push|deliver)s? (?:a |an |the )?([\w-]+(?: [\w-]+){0,2}?) (?:back )?to (?:the |a |an )?([\w.-]+(?: [\w-]+)?)$/i,
  );
  if (
    !match ||
    match[1] === match[3] ||
    match.slice(1).some((v) => v.length > 18) ||
    /^(?:it|they|this|that)$/i.test(match[1])
  )
    return;
  return { title: match[2], lines: [match[1], match[3]] };
}

export type Panel = {
  kind: string;
  title: string;
  lines: string[];
  reveal: number;
  symbol?: string;
  values?: number[];
  nodes?: string[];
  link?: number[];
  target?: [number, number];
};
// A pair of short counts shares the same frame. Show only the first
// quantity until the second one is spoken. No total or causal link is inferred.
function pairedCounts(beats: Beat[], overrides: Map<number, Direction>) {
  const counts = new Map<number, Panel>();
  const count = (b: Beat, i: number) => {
    if (overrides.has(i) || b.change || b.capture || b.kind === "chapter" || b.text.includes("%")) return;
    const match = clean(b.text).match(/^(one|two|three|four|five|six|seven|eight|nine|[1-9]) ([a-z]+(?: [a-z]+)?)$/i);
    if (!match || match[2].length > 17) return;
    const n =
      Number(match[1]) || "one two three four five six seven eight nine".split(" ").indexOf(match[1].toLowerCase()) + 1;
    return { n, label: match[2] };
  };
  for (let i = 1; i < beats.length; i++) {
    const a = count(beats[i - 1], i - 1),
      b = count(beats[i], i);
    if (!a || !b) continue;
    const first: Panel = { kind: "tally", title: "", lines: [a.label], values: [a.n, 0], reveal: 0 };
    counts.set(i - 1, first);
    counts.set(i, { ...first, lines: [a.label, b.label], values: [a.n, b.n] });
    i++;
  }
  return counts;
}

export function storyboard(
  beats: Beat[],
  cues: Cue[][],
  overrides: Map<number, Direction>,
  picks: Record<number, string> = {},
) {
  const counts = pairedCounts(beats, overrides);
  const used: string[] = [];
  let file = "",
    last: Panel | undefined;
  return connect(
    beats.map((beat, i): Panel => {
      const art = pictures(beat, cues[i], i),
        explicit = overrides.get(i);
      const original = scene(beat, art, cues[i], explicit);
      const text = beat.text;
      const locate = (s: string) => {
        const norm = (x: string) => x.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
        const prefix = text.toLowerCase().lastIndexOf(s.toLowerCase());
        if (prefix < 0) return 0;
        let n = norm(text.slice(0, prefix)).length;
        for (const c of cues[i]) {
          n -= norm(c.text).length;
          if (n < 0) return c.at;
        }
        return 0;
      };
      const current = text.match(/\b[\w-]{1,18}\.(?:md|json|toml|ya?ml|txt|ts|tsx|js|py|rs|go)\b/i)?.[0];
      if (current) file = current;
      function choose(): Panel {
        if (
          explicit ||
          beat.capture ||
          beat.change ||
          ["chapter", "comment", "terminal", "repo"].includes(original.kind)
        )
          return original;
        // A clipped negation can reverse the meaning of a headline or diagram.
        const passage = { kind: "passage", title: "", lines: beat.lines, reveal: 0 };
        const pair = text.match(/\b([\w.-]+) branch,? (?:and )?not (?:your |the )?([\w.-]+) branch\b/i);
        if (pair && file && !negative.test(text.slice(0, pair.index)) && /\b(?:file|read\w*|rules?)\b/i.test(text))
          return { kind: "branches", title: file, lines: pair.slice(1), reveal: locate(pair[1] + " branch") };
        if (negative.test(text))
          return {
            ...passage,
            lines: clean(text)
              .match(/.{1,19}(?:\s+|$)|\S+/g)
              ?.map((v) => v.trim()) ?? [text],
          };
        const chart = comparison(text);
        if (chart)
          return {
            kind: "bars",
            title: chart.title,
            lines: chart.lines,
            values: chart.values,
            reveal: locate(chart.on),
          };
        const transfer = route(text);
        if (transfer) return { kind: "route", ...transfer, reveal: locate(transfer.lines[1]) };
        const rule = text.match(/\bapply\b.*\brules?\b.*\bto (?:the )?([\w-]+(?: [\w-]+)?)\s*(?:process)?[.!?]?$/i);
        if (file && rule && (current || last?.kind === "file" || last?.kind === "tree"))
          return { kind: "route", title: "rules", lines: [file, rule[1]], reveal: locate(rule[1]) };
        if (current) {
          const tree = /\b(?:repository|repo|root)\b/i.test(text);
          return { kind: tree ? "tree" : "file", title: current, lines: [], reveal: locate(current) };
        }
        if (original.kind === "stat" && original.title.endsWith("%")) {
          const detail = original.lines.join(" ");
          if (detail.includes(original.title)) {
            // Keep the claim intact unless its grammar separates a clear subject from the number.
            const subject = detail.match(
              /^(?:now |then )?(.+?)\s+(?:takes?|took|accounts? for|made up)\s+\d+(?:\.\d+)?%\s+of the (?:time|total|budget)[.!]?$/i,
            );
            if (!subject) return { ...passage, lines: original.lines };
            return { ...original, lines: [subject[1]] };
          }
        }
        if (original.kind === "action") return { ...original, title: original.title.replace(/\s+again$/i, "") };
        if (["sequence", "stat", "tools"].includes(original.kind)) return original;
        const quote = text.match(/[“"]([^”"]+)[”"]/);
        if (quote || beat.focus === "excerpt" || beat.focus === "?") return original;
        const emphasis =
          beat.kind === "title" && beat.lines.join(" ") !== clean(text).toUpperCase() ? original.title : undefined;
        const copy = clean(text);
        const ending = i === beats.length - 1 && copy.length <= 46;
        const phrase = ending && !emphasis ? copy : focusPhrase(text, emphasis || picks[i]);
        if (ending && !emphasis && last?.kind !== "title") return { kind: "title", title: copy, lines: [], reveal: 0 };
        const symbols = artWords.filter(([, re]) => re.test(text));
        const symbol =
          symbols.find(([id, re]) => !used.slice(-3).includes(id) && re.test(phrase)) ??
          symbols.find(([id]) => !used.slice(-3).includes(id));
        if (symbol && phrase.length <= 36)
          return { kind: "illustration", title: phrase, lines: [], symbol: symbol[0], reveal: locate(phrase) };
        if (last?.kind !== "title" && phrase.length <= 44)
          return { kind: "title", title: phrase, lines: [], reveal: locate(phrase) };
        return { kind: "passage", title: phrase, lines: beat.lines, reveal: locate(phrase) };
      }
      const panel = counts.get(i) ?? choose();
      used.push(panel.symbol ?? "");
      last = panel;
      return panel;
    }),
  );
}
// Give a connected sequence one set of positions. On the return trip the
// packet reverses direction, not the labels. Never combine unrelated steps.
function connect(panels: Panel[]) {
  for (let i = 0; i < panels.length; ) {
    const panel = panels[i];
    if (panel.kind !== "route") {
      i++;
      continue;
    }
    const names = [...panel.lines];
    let end = i + 1;
    for (; end < panels.length && panels[end].kind === "route"; end++) {
      const [from, to] = panels[end].lines;
      if (from !== panels[end - 1].lines[1]) break;
      if (!names.includes(to)) {
        if (names.length >= 3 || from !== names.at(-1)) break;
        names.push(to);
      } else if (Math.abs(names.indexOf(from) - names.indexOf(to)) !== 1) break;
    }
    for (let j = i; j < end; j++) {
      panels[j].nodes = names;
      panels[j].link = panels[j].lines.map((v) => names.indexOf(v));
    }
    i = end;
  }
  return panels;
}
