// Editorial decisions must survive a change of subject and a new read. Model
// output only points into the transcript. It cannot supply copy or media.
import type {Ratings} from "./reel-library.ts";
import { percentageRange, type Beat } from "./reel.ts";
import type { Cue } from "./reel-art.ts";
import { generalFootage } from "./reel-director.ts";
import type { Panel } from "./reel-storyboard.ts";
import { cueTime, type Decision } from "./reel-sequences.ts";

export type Example = {
  // Older saved edits may still reference the original illustration views.
  view: string;
  anchor: string;
  copy?: [string, string];
  lines?: string[];
  step?: number;
  join?: string;
  range?: number[];
};
export type Choice = Decision & { example?: Example };
const negative = /\b(?:never|no|nothing|neither|not|without|cannot|\w+n['’]t)\b/i;
const dangling =
  /^(?:in|on|and|or|with|the|a|an|to|from|into|this|it|its|my|your|our|is|are|of|that|by|for|as|at|if|but|so|then|than|which|when|who|how|why|what|where|they|we|i|you|he|she|can|could|should|was|has|have|will|do|be|s|re|ve|ll|d)$/i;
const clean = (s: string) => s.trim().replace(/[.,!?;:]+$/, "");
const words = (s: string) => [...s.matchAll(/[\p{L}\p{N}]+(?:['’._-][\p{L}\p{N}]+)*/gu)];
const norm = (s: string) => s.toLowerCase().replaceAll("’", "'");

// Validate token boundaries, order, uniqueness and punctuation. One missed
// row must never move a later selection onto an unrelated sentence.
function spans(text: string, candidates: string[]) {
  const tokens = words(text);
  let next = 0;
  const found: string[] = [];
  for (const raw of candidates) {
    const part = clean(raw);
    const target = words(part);
    if (!target.length || target.length > 7 || part.length > 39) return;
    const indexes = tokens.flatMap((w, i) =>
      norm(w[0]) === norm(target[0][0]) && target.every((t, j) => norm(tokens[i + j]?.[0] ?? "") === norm(t[0]))
        ? [i]
        : [],
    );
    const i = indexes[0];
    if (indexes.length !== 1 || i < next || dangling.test(target.at(-1)![0])) return;
    next = i + target.length;
    const last = tokens[next - 1];
    const excerpt = text.slice(tokens[i].index, last.index! + last[0].length);
    if (norm(excerpt) !== norm(part) || /\d/.test(excerpt) || (negative.test(text) && !negative.test(excerpt)))
      return;
    found.push(excerpt);
  }
  return found;
}

// A span describes a phrase in the current sentence. These offsets are UTF-16
// in both JS and Swift. Keep the optional tagger outside the engine.
type Token = { start: number; end: number; kind: string };
type Group = { text: string; start: number; end: number };
export type Syntax = { groups: Group[]; verbs: Group[] };

export function structure(beats: Beat[], response: string): Syntax[] {
  let data: unknown;
  try {
    data = JSON.parse(response);
  } catch {
    return [];
  }
  if (!Array.isArray(data) || data.length !== beats.length) return [];
  return data.map((row: Token[], i) => {
    const groups: Group[] = [],
      verbs: Group[] = [];
    const { text } = beats[i];
    let start = -1,
      last = 0;
    if (!Array.isArray(row)) return { groups, verbs };
    for (const token of row) {
      if (
        !token ||
        !Number.isInteger(token.start) ||
        !Number.isInteger(token.end) ||
        token.start < last ||
        token.end > text.length ||
        token.end <= token.start
      )
        return { groups: [], verbs: [] };
      last = token.end;
      const part = text.slice(token.start, token.end);
      if (token.kind === "Verb") verbs.push({ text: part, start: token.start, end: last });
      if (token.kind === "Dash" && start !== -1) continue;
      if (!["Noun", "Adjective"].includes(token.kind) || dangling.test(part)) {
        start = -1;
        continue;
      }
      if (start === -1) start = token.start;
      if (token.kind === "Noun") {
        const phrase = { text: text.slice(start, last), start, end: last };
        if (groups.at(-1)?.start === start) groups.pop();
        groups.push(phrase);
      }
    }
    return { groups: groups.filter((g) => g.text.length <= 32 && g.text.length >= 2), verbs };
  });
}

function topic(text: string, syntax?: Syntax) {
  const groups = syntax?.groups ?? [];
  const named = text.match(/\b(?:called|named)\s+([\w-]+(?: [\w-]+){0,3})(?=[.!?,]|$)/i)?.[1];
  if (named) return named;
  // Prefer the object of a sentence over a person's attribution. Keep product names intact.
  const first = syntax?.verbs[0]?.start ?? Infinity;
  const score = (g: Group) =>
    (g.start > first ? 3 : 0) +
    (/^[A-Z][a-z]+[A-Z]|^[A-Z]{2}| [A-Z]/.test(g.text) ? 4 : 0) +
    (g.text.includes(" ") ? 4 : 0) +
    (text[g.end] === "," ? 4 : 0) -
    g.start / 30;
  return [...groups]
    .filter((g) => !/^(?:default|otherwise|today|time|way|thing|things|now|example)$/i.test(g.text))
    .sort((x, y) => score(y) - score(x))[0]?.text;
}

// Use a continuous, literal clause. The middle is a relationship label,
// not an inferred causal arrow. Preserve the auxiliaries and qualifiers.
function relation(text: string, syntax?: Syntax) {
  if (
    !syntax ||
    negative.test(text) ||
    /[?;"“”]|\b(?:if|unless|except|instead|although|only|before|after|until|would|might|could|should)\b/i.test(
      text,
    )
  )
    return;
  for (let i = 1; i < syntax.groups.length; i++) {
    const a = syntax.groups[i - 1],
      b = syntax.groups[i];
    const between = text.slice(a.end, b.start).trim();
    if (
      !between ||
      between.length > 23 ||
      /[,.:]|\b(?:he|she|we|you|they|it|their|its|them|who|what|which|that|and|or)\b/i.test(between)
    )
      continue;
    if (!syntax.verbs.some((v) => v.start >= a.end && v.end <= b.start)) continue;
    if (a.start > 0 && !/^(?:(?:an?|the|every|each|then|so|now|and|but)\s+)*$/i.test(text.slice(0, a.start)))
      continue;
    if (
      /\b(?:once|when|while|since)\b/i.test(between) ||
      /^\s+(?:to|that|who|which|if|until|when|while|once)\b/i.test(text.slice(b.end))
    )
      continue;
    if (a.text === b.text || a.text.length > 23 || b.text.length > 25) continue;
    return [a.text, between, b.text];
  }
}

function coordinated(text: string, syntax?: Syntax) {
  if (!syntax || negative.test(text)) return;
  const groups = syntax.groups;
  for (let i = 0; i < groups.length - 1; i++) {
    if (/,\s*$/.test(text.slice(0, groups[i].start)) || groups[i].text.includes(",")) continue;
    // Avoid abbreviated labels in shared-head constructions such as
    // “fresh fruit and vegetable juice”. Retain the complete utterance.
    const items = [groups[i].text];
    for (let j = i + 1; j < groups.length && items.length < 5; j++) {
      const sep = text.slice(groups[j - 1].end, groups[j].start).trim();
      if (!/^(?:,|,?\s*(?:and|or))(?:\s+(?:an?|the))?$/i.test(sep)) break;
      if (
        groups[j].text.includes(",") ||
        (/,/.test(sep) && syntax.verbs.some((v) => v.start === groups[j].end + 1))
      )
        break;
      items.push(groups[j].text);
      const conjunction = sep.match(/and|or/i)?.[0];
      if (
        conjunction &&
        !items.some(
          (v, index) =>
            index < items.length - 1 && v.includes(" ") && !v.endsWith("s") && items.at(-1)!.includes(" "),
        ) &&
        items.length <= 4 &&
        items.every((x) => x.length <= 23) &&
        new Set(items.map(norm)).size === items.length
      ) {
        return { view: "branches", lines: items, anchor: items[0], join: conjunction };
      }
    }
  }
}
function headline(text: string, options: (string | undefined)[]) {
  if (negative.test(text)) return;
  const candidates = options.flatMap((s) => (s ? (spans(text, [s]) ?? []) : []));
  // Proper names also work offline. Never split a word or a contraction.
  const names = text.match(/\b(?:[A-Z][\w.-]* ){1,3}[A-Z][\w-]*\b/g) ?? [];
  const safe = [...candidates, ...names, clean(text)].filter((s) => {
    const w = s.split(/\s+/);
    return (
      w.length >= 2 &&
      w.length <= 6 &&
      s.length <= 39 &&
      !dangling.test(w[0]) &&
      !dangling.test(w.at(-1)!) &&
      !/[,;:”“"\d]/.test(s) &&
      !/^\w+['’](s|re|ve|ll|d)\b/i.test(s)
    );
  });
  const line = safe[0];
  if (!line) {
    const single = candidates.find((s) => /^[A-Z][\w.-]{2,20}$/.test(s) && !dangling.test(s));
    if (single) return { view: "cover", anchor: single, copy: [single, ""] } satisfies Example;
    return;
  }
  const breaks = [...line.matchAll(/ /g)].map((m) => m.index!);
  const cost = (i: number) =>
    Math.abs(line.length / 2 - i) + (dangling.test(line.slice(0, i).split(" ").at(-1)!) ? 10 : 0);
  const split = breaks.sort((a, b) => cost(a) - cost(b))[0];
  if (split === undefined) return;
  return { view: "cover", anchor: line, copy: [line.slice(0, split), line.slice(split + 1)] } satisfies Example;
}

// A conjunction alone is not a sequence. Only draw a collection when the
// selected spans are adjacent members of the same enumeration.
function collection(text: string) {
  if (/\b(or|except|instead|versus|unless)\b/i.test(text) || negative.test(text)) return;
  const parts = clean(text).split(/,\s*(?:and\s+)?|\s+and\s+/i);
  const list =
    parts.length >= 3 && /\band\b/i.test(text)
      ? spans(
          text,
          parts.map((p, i) => (i ? p : p.split(":").at(-1)!)),
        )
      : undefined;
  if (!list || list.length > 4 || list.some((v) => v.length > 25 || words(v).length > 4)) return;
  let end = 0;
  for (const [i, line] of list.entries()) {
    const start = text.indexOf(line, end);
    if (start < 0 || (i && !/^\s*(?:,\s*(?:and\s+)?|and\s+)(?:(?:the|an?)\s+)?$/i.test(text.slice(end, start))))
      return;
    end = start + line.length;
  }
  return list;
}

function instruction(text: string) {
  if (negative.test(text) || /[?;"“”]|\b(if|unless|or|instead|might|may|before|after)\b/i.test(text)) return;
  const raw = clean(text.replace(/^(?:first|then|next|finally|lastly|and then)[,:]?\s+/i, ""));
  if (
    !/^(?:add|ask|bring|build|change|check|choose|click|close|connect|copy|create|drag|drop|enter|find|give|go|install|make|move|open|paste|pick|place|press|put|read|remove|run|save|select|send|set|start|take|turn|type|use|write)\b/i.test(
      raw,
    )
  )
    return;
  const line = raw.length <= 30 ? raw : undefined;
  if (
    line &&
    line.length <= 31 &&
    words(line).length >= 2 &&
    !/[,\d]/.test(line) &&
    !dangling.test(line.split(" ").at(-1)!)
  )
    return line;
}

export function examples(
  beats: Beat[],
  panels: Panel[],
  choices: Choice[],
  locks: ReadonlyMap<number, unknown>,
  footage: string[],
  syntax: Syntax[] = [],
  ratings: Ratings = {},
): Choice[] {
  const rating=(view:string)=>ratings["component:"+view];
  const keep=(view:string)=>rating(view)==="keep";
  // A flagged illustration yields to the next applicable treatment. The
  // underlying storyboard is always available if no treatment remains.
  const enabled=(view:string)=>!rating(view)||keep(view);
  const result = choices.slice();
  const available = beats.map(
    (b, i) =>
      !locks.has(i) &&
      !b.emphasized &&
      !b.capture &&
      !b.change &&
      (!b.population || panels[i].kind === "passage") &&
      !b.continuation &&
      (!b.focus ||
        b.focus === "?" ||
        (b.kind === "stat" && b.focus.endsWith("%") && panels[i].kind === "passage")) &&
      !choices[i].sequence &&
      choices[i].insert?.kind !== "proof" &&
      ["caption", "title", "quote", "stat"].includes(b.kind) &&
      ["title", "illustration", "passage", "quote", "action", "tools"].includes(panels[i].kind),
  );
  const used = new Set(choices.flatMap((c) => [c.insert?.asset, c.sequence?.backdrop]));
  const plates = footage.filter((f) => !used.has(f) && generalFootage(f));
  function assign(i: number, example: Example, photo = false) {
    const asset = photo ? (choices[i].insert?.asset ?? plates.shift()) : undefined;
    result[i] = { example, insert: asset ? { kind: "location", asset, label: "", match: [] } : undefined };
    available[i] = false;
  }
  if (available[0] && enabled("cover")) {
    const cover = headline(beats[0].text, [
      topic(beats[0].text, syntax[0]),
      panels[0].title,
      choices[0].insert?.label,
    ]);
    if (cover) assign(0, cover, true);
  }
  let pause = false;
  const steps = beats.map((b, i) => (available[i] ? instruction(b.text) : undefined));
  for (let i = 0; i < beats.length; i++) {
    if (!available[i]) continue;
    const { text } = beats[i];
    const focus = topic(text, syntax[i]);
    const branches = coordinated(text, syntax[i]);
    if (branches && (keep("branches") || result[i - 1]?.example?.view !== "branches")) {
      // A small pair of nouns inside a long explanation loses the point.
      const fragment = words(branches.lines.join(" ")).length * 5 < words(text).length;
      if(enabled(fragment?"selection":"branches")){
        assign(i, fragment ? { view: "selection", anchor: text } : branches);
        continue;
      }
    }
    const list = syntax[i] ? undefined : collection(text);
    if (list && enabled("collection")) {
      assign(i, { view: "collection", lines: list, anchor: list[0] });
      continue;
    }
    if (enabled("steps") && steps[i] && steps[i + 1]) {
      let stop = i + 2;
      while (stop < i + 4 && steps[stop]) stop++;
      const lines = steps.slice(i, stop) as string[];
      if (new Set(lines.map(norm)).size === lines.length) {
        lines.forEach((anchor, step) => assign(i + step, { view: "steps", lines, step, anchor }));
        i = stop - 1;
        continue;
      }
    }
    const pivot = /^(?:but|however|yet|except|instead|until|the catch|here['’]s the catch)\b/i.test(text);
    if (i && i < beats.length - 1 && enabled("pause") && (!pause || keep("pause")) && (pivot || negative.test(text)) && words(text).length <= 10) {
      assign(i, { view: "pause", anchor: text.match(negative)?.[0] ?? text.split(" ").at(-1)! });
      pause = true;
      continue;
    }
    // Magnify the speaker's actual line on paper. No attributed quotation,
    // generated example values, product UI or unrelated stock footage.
    const clause = relation(text, syntax[i]);
    if (clause && enabled("relation") && (keep("relation") || result[i - 1]?.example?.view !== "relation")) {
      assign(i, { view: "relation", anchor: clause[1], lines: clause });
      continue;
    }
    // Keep qualifiers, units and the complete claim. A measured interval
    // is a band, never a single reported value or a before/after delta.
    const range = text.match(percentageRange);
    if (
      range && enabled("range") &&
      !/\b(from|rose|fell|increased|decreased|dropped|grew)\b/i.test(text) &&
      Number.isInteger(+range[1]) &&
      Number.isInteger(+range[2]) &&
      +range[1] < +range[2] &&
      +range[2] <= 100 &&
      !negative.test(text)
    ) {
      assign(i, { view: "range", anchor: range[0], range: [+range[1], +range[2]], lines: [text] });
      continue;
    }
    const phrase = focus ?? spans(text, [panels[i].title])?.[0];
    const branded = panels[i].kind === "tools";
    // An icon with a guessed label can omit the verb or the qualifier.
    // Read the entire line when there's no footage to illustrate it.
    if (
      i &&
      (!choices[i].insert || choices[i].insert?.kind === "location") &&
      words(text).length >= 6 &&
      (panels[i].kind === "illustration" ||
        (panels[i].kind === "passage" && !phrase && words(text).length >= 10) ||
        (branded && /\d/.test(text))) &&
      enabled("selection") && (keep("selection") || result[i - 1]?.example?.view !== "selection")
    ) {
      assign(i, { view: "selection", anchor: text });
      continue;
    }
    if (enabled("focus") && branded && !negative.test(text) && phrase && !/\d/.test(text)) {
      assign(i, { view: "focus", anchor: phrase, lines: [phrase] }, true);
      continue;
    }
    if (
      panels[i].kind === "passage" &&
      !negative.test(text) &&
      phrase &&
      enabled("focus") && phrase.length >= 5 &&
      !/\d/.test(text) &&
      (keep("focus") || result[i - 1]?.example?.view === "excerpt")
    ) {
      assign(i, { view: "focus", anchor: phrase, lines: [phrase] }, true);
      continue;
    }
    if (choices[i].insert && phrase && !negative.test(text) && !/\d/.test(text)) {
      result[i] = { insert: { ...choices[i].insert!, label: phrase } };
    }
    if (i && enabled("pause") && result[i - 1]?.example?.view === "excerpt" && negative.test(text) && !/\d/.test(text)) {
      assign(i, { view: "pause", anchor: text.match(negative)![0] });
      continue;
    }
    if (
      i &&
      (phrase || negative.test(text) || /\d/.test(text)) &&
      enabled("excerpt") && text.length <= 78 &&
      text.length > (phrase?.length ?? 0) + 8 &&
      !/[\x60\n]/.test(text) &&
      words(text).length >= 6 &&
      (branded ||
        panels[i].kind === "illustration" ||
        panels[i].kind === "passage" ||
        negative.test(text) ||
        /\d/.test(text) ||
        keep("excerpt") || !result.slice(Math.max(0, i - 3), i).some((d) => d.example?.view === "excerpt")) &&
      (!choices[i].insert || panels[i].kind === "passage" || negative.test(text))
    ) {
      assign(
        i,
        {
          view: "excerpt",
          lines: [text],
          anchor:
            text.match(negative)?.[0] ??
            text.match(/\b(?:over |up to |about )?\d[\d,.]*\s*\w+/i)?.[0] ??
            phrase ??
            text,
        },
        true,
      );
    }
  }
  // A neutral desk is a palate cleanser. Don't use it as wallpaper on
  // every title or passage. Explicitly assigned footage stays untouched.
  let lastPlate = -4;
  for (const [i, c] of result.entries()) {
    if (!c.insert || c.insert.kind === "proof" || c.sequence || locks.has(i) || beats[i].capture) continue;
    if (i - lastPlate < 4 || !c.example || !["cover", "focus"].includes(c.example.view)) {
      result[i] = { ...c, insert: undefined };
    } else lastPlate = i;
  }
  return result;
}

export function timeExample(example: Example, cues: Cue[]) {
  return {
    ...example,
    cue: cueTime(example.anchor, cues) ?? 0,
    points: ["collection", "branches", "relation"].includes(example.view)
      ? example.lines?.map((line) => cueTime(line, cues) ?? 0)
      : undefined,
  };
}
