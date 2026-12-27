import type { Beat } from "./reel.ts";
import type { Panel } from "./reel-storyboard.ts";

export type Insert = {
  kind: "proof" | "location" | "cutaway";
  asset: string;
  label: string;
  match: string[];
};
export type History = { opening: string; assets: string[] };

const filler = new Set(
  "the and that this those what found studied problem here first other myself particular default all helpful your our with when from into how why can have has are was all would will should there their about get use using need what make for which they you just more very every one not some also then than who here any like know only doing want take these agent agents tool tools work working team new look thing things".split(
    " ",
  ),
);
function terms(text: string) {
  const words = text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  return [
    ...new Set(
      words
        .filter((w) => w.length > 2 && !filler.has(w))
        .map((w) => (specific.test(w) ? w : w.replace(/([^s])s$/, "$1"))),
    ),
  ];
}
const specific =
  /^(?:chrome|chatgpt|grok|gemini|github|notion|gmail|linear|slack|claude|codex|figma|jira|outlook|stripe|postgres|zoom|devtools|obsidian|browser|youtube|docker|kubernetes|dns|mcp|typescript)$/;

const negative = /\b(?:no|never|nothing|not|without|cannot|\w+n['’]t)\b/i;

// Prefer a complete thought on the opener. Negative phrases must stay intact.
function headline(text: string, panel: Panel) {
  const line = text.replace(/^(?:so |and |but )/i, "").replace(/[.,]$/, "");
  if (negative.test(line)) return line.length <= 45 ? line : "";
  if (
    panel.title &&
    terms(panel.title).length &&
    panel.title.length <= 36 &&
    !/^(?:and|which|it|so|on|when|that|if|is|the other|what|very|first|to)\b/i.test(panel.title)
  )
    return panel.title;
  const phrases = line
    .split(
      /(?:\b(?:my|an?|the|your|that|is|are|as|for|be|this|on|to|it's|of|we|you|and|in|have|it|our|can|so|with|from|at|there|but|could|will|use|need|you|very|just|studied|when|how)\b|[,;:])/i,
    )
    .map((s) => s.trim())
    .filter((s) => /^[\p{L}\p{N}]/u.test(s) && s.length <= 30 && terms(s).length);
  return phrases.sort((a, b) => b.length - a.length)[0] ?? "";
}

// A neutral photographic background must never place an unrelated
// named product in a worked example.
export function generalFootage(asset: string) {
  const neutral = /^(?:atmosphere\/)|(?:^|[-_ /])(?:desk|laptop|office|keyboard|typing|b[-_ ]?roll)(?:[-_. /]|$)|^[\d _-]+\./i;
  return neutral.test(asset) && !describe(asset).keys.some(k => specific.test(k));
}

function describe(asset: string) {
  const [name, tags] = asset
    .split("/")
    .at(-1)!
    .replace(/\.[^.]+$/, "")
    .split("--");
  const label = name.replace(/[-_]+/g, " ").trim();
  return { asset, label, keys: terms(tags || label) };
}

// Rank actual actions before decoration. An editor can tag the same detail
// for several scripts without tying it to a project, timecode or shot number.
export function direct(
  beats: Beat[],
  panels: Panel[],
  locked: ReadonlyMap<number, unknown>,
  evidence: string[],
  footage: string[],
  recent: History[] = [],
) {
  const inserts: (Insert | undefined)[] = beats.map(() => undefined);
  const spoken = beats.map((b) => terms(b.text));
  const used = new Set<string>();
  const prior = recent.flatMap((h) => h.assets);
  const openings = recent.map((h) => h.opening);
  const available = beats.map(
    (b, i) =>
      !locked.has(i) &&
      !b.capture &&
      !b.change &&
      !b.population &&
      b.kind !== "cta" &&
      ["title", "passage", "illustration", "tools", "action", "repo", "file", "quote"].includes(panels[i].kind),
  );
  const details = evidence.map(describe);
  const ranked = spoken.flatMap((words, i) =>
    !available[i]
      ? []
      : details.flatMap(({ asset, label, keys }) => {
          const match = keys.filter((k) => words.includes(k));
          if (!match.length || !label || label.length > 36) return [];
          // A product name alone must not substitute for a specific action.
          if (match.length < 2 && !(keys.length === 1 && specific.test(match[0]))) return [];
          const brands = keys.filter((k) => specific.test(k));
          if (brands.length && !brands.some((k) => words.includes(k))) return [];
          const score =
            match.length * 4 + match.length / keys.length + (i === 0 ? 0.5 : 0) - (prior.includes(asset) ? 1 : 0);
          return [
            {
              score,
              i,
              insert: { kind: "proof" as const, asset, label: negative.test(beats[i].text) ? "" : label, match },
            },
          ];
        }),
  );
  // Reserve a clip for its strongest line, even when an earlier line mentions the topic.
  for (const { i, insert } of ranked.sort((a, b) => b.score - a.score)) {
    if (inserts[i] || used.has(insert.asset)) continue;
    inserts[i] = insert;
    used.add(insert.asset);
  }

  // When a second demonstration follows immediately, avoid opening three
  // successive stories with a screen. Identify the first subject over footage instead.
  const lead = inserts[0];
  if (
    lead &&
    openings.slice(0, 2).some((k) => k === "proof" || k === "print") &&
    footage.length &&
    inserts.slice(1, 3).some(Boolean) &&
    ["passage", "title", "illustration"].includes(panels[0].kind)
  ) {
    inserts[0] = undefined;
  }
  // Spend the limited desk shots on long transcript panels before short linking lines.
  const wordy = (i: number) => panels[i]?.kind === "passage" && beats[i].text.split(/\s+/).length >= 10;
  const pool = footage.map(describe);
  let count = 0;
  for (const [i, panel] of panels.entries()) {
    if (!available[i] || inserts[i] || !["title", "passage", "illustration", "quote"].includes(panel.kind)) continue;
    if (i && wordy(i + 1) && available[i + 1] && !inserts[i + 1] && !wordy(i)) continue;
    if (i && inserts[i - 1] && inserts[i - 1]?.kind !== "proof") continue;
    const text = (j: number) => ["title", "passage"].includes(panels[j]?.kind);
    const repeat = (text(i - 1) && !inserts[i - 1]) || (text(i + 1) && !inserts[i + 1]);
    const choices = pool
      .filter((f) => !used.has(f.asset))
      .map(({ asset, keys }) => {
        const match = keys.filter((k) => spoken[i].includes(k));
        // An unrelated product demo is worse than a plain panel. Only generic
        // coverage can stand in for a missing photographed action.
        const general = generalFootage(asset);
        const products = keys.filter((k) => specific.test(k));
        const eligible = products.length ? products.every((k) => match.includes(k)) : general || match.length > 0;
        return { asset, match, eligible, weight: match.length * 4 - prior.filter((f) => f === asset).length };
      })
      .filter((f) => f.eligible)
      .sort((a, b) => b.weight - a.weight);
    const best = choices[0];
    if (!best || count >= Math.ceil(beats.length / 3)) {
      if (!i) inserts[i] = lead;
      continue;
    }
    if (i && !wordy(i) && !repeat && !best.match.length && (panel.kind !== "passage" || i < 2)) continue;
    let kind: Insert["kind"] = "location";
    if (!i) {
      // Prefer another treatment to a repeated opening. Retain the original when alternatives run out.
      const candidates = ["location", "cutaway", ...(wordy(i) ? [] : [panel.kind])];
      const score = (k: string) => openings.reduce((sum, v, j) => sum + (k === v ? 1 / (j + 1) : 0), 0);
      const opening = candidates.sort((a, b) => score(a) - score(b))[0];
      if (opening === panel.kind) {
        inserts[i] = lead;
        continue;
      }
      kind = opening === "location" ? "location" : "cutaway";
    } else if (i >= 2 && inserts[i - 2]?.kind === "location") kind = "cutaway";
    let label = headline(beats[i].text, panel);
    if (!/[\p{L}\p{N}]/u.test(label)) label = "";
    if (!i && lead?.label) label = lead.label;
    if (!i && (!label || label.split(/\s+/).length < 2) && !negative.test(beats[0].text)) {
      // A weak introductory clause can borrow the subject of the upcoming demonstration.
      label = inserts.find((s) => s?.kind === "proof")?.label ?? label;
    }
    inserts[i] = { kind, asset: best.asset, label, match: best.match };
    count++;
    used.add(best.asset);
  }
  return inserts;
}
