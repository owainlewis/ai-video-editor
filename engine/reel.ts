import { Visual } from "./reel-direction.ts";
import { z } from "zod";

export const Brief = z.object({
  article: z.string().max(50000),
  notes: z.string().max(6000),
  url: z.union([z.literal(""), z.string().url().max(2048).regex(/^https?:\/\//i)]),
  prompt: z.string().max(6000),
  reading: z.enum(["prompt", "notes"]).optional(),
}).strict();
export type Brief = z.infer<typeof Brief>;

export const ReelInput = z
  .object({
    script: z
      .string()
      .trim()
      .min(1)
      .max(6000)
      .regex(/[a-z0-9]/i, "Enter a spoken English script."),
    visuals: z.array(Visual).max(100).optional(),
    music: z.string().min(1).max(255).optional(),
    musicStart: z.number().min(0).max(3600).optional(),
    speed: z.number().min(0.9).max(1.4).default(1.12),
  })
  .strict();

export type Draft = z.infer<typeof ReelInput> & {
  style?: "editorial" | "split";
  slug: string;
  title: string;
  original?: string;
  recordingFirst?: boolean;
  voiceFirst?: boolean;
  step?: "script" | "record" | "upload";
  stagedTake?: { kind: "voice" | "camera"; file: string; name: string };
  brief?: Brief;
  voiceFile?: string;
  edit?: import("./reel-director.ts").History;
  covers?: Record<string, string>;
  caption?: string;
  faceless?: string;
  camera?: string;
  review?: import("./reel-qa.ts").Review;
  takeReview?: import("./reel-qa.ts").Review;
  duration?: number;
};
// Free takes follow speech. Explicit shot cues need the original words to align.
export function recordingScript(draft: Draft) {
  if(draft.script || !draft.stagedTake || draft.brief?.reading === "notes") return draft.script;
  const prompt = draft.brief?.prompt ?? "";
  return draft.visuals?.length || /\[(?:show|change):|\*\*|`/i.test(prompt) ? prompt : "";
}

export type Beat = {
  emphasized?: boolean;
  continuation?: boolean;
  text: string;
  kind: "title" | "chapter" | "stat" | "terminal" | "flow" | "quote" | "cta" | "caption";
  capture?: string;
  change?: { name: string; before: string; after: string };
  population?: [number, number];
  focus: string;
  lines: string[];
};

// Spoken-only substitutions must leave captions and screenshot anchors intact.
export function narrationText(text: string) {
  return text
    .replaceAll("\x60", "")
    .replace(/\b([\w-]+)\.md\b/gi, (_, file: string) => file.toLowerCase() + " dot em dee")
    .replace(/\b([a-z0-9-]+)\.(com|org|net|dev|io|ai)\b/gi, "$1 dot $2")
    .replace(/→|->/g, " to ")
    .replace(/\/([a-z]+(?:-[a-z]+)+)\b/gi, (_, cmd: string) => " slash " + cmd.replaceAll("-", " "));
}

export function spokenScript(words: { text: string }[]) {
  const text = words.map((w) => w.text.trim()).filter((w) => !/^\[.*\]$/.test(w)).join(" ")
    .replace(/\s+([,.!?;:])/g, "$1").trim().replace(/^-\s+/, "");
  if (!ReelInput.shape.script.safeParse(text).success)
    throw new Error("Use a clear English take with up to 6,000 characters of speech.");
  return text;
}

export function reelCaption(beats: Beat[]) {
  const cta = beats.find((b) => b.kind === "cta");
  const body = beats.filter((b) => b !== cta).map((b) => b.text).join(" ").replace(/([.!?]) (?=[A-Z])/g, "$1\n\n");
  return (cta ? cta.text + "\n\n---\n\n" : "") + body + "\n";
}

const ordinals = ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
const number = /^(one|two|three|four|five|six|seven|eight|nine|ten|\d{1,2})[.):]\s+/i;

// Balance short phrases across rows, including identifiers wider than the column.
function wrap(text: string, width = 18) {
  const rows: string[] = [];
  let row = "";
  for (const word of text.split(/\s+/)) {
    if (row && row.length + word.length + 1 > width) {
      rows.push(row);
      row = "";
    }
    row = row ? row + " " + word : word;
  }
  if (row) rows.push(row);
  // Avoid leaving a single word on the last line when both can fit.
  if (rows.length > 1 && !rows.at(-1)!.includes(" ")) {
    const before = rows.at(-2)!.split(" ");
    const pair = before.at(-1) + " " + rows.at(-1);
    if (before.length > 1 && pair.length <= width) {
      rows[rows.length - 1] = pair;
      rows[rows.length - 2] = before.slice(0, -1).join(" ");
    }
  }
  return rows;
}

// Test the whole interval before either endpoint is eligible for a chart.
export const percentageRange = /(?<![.\d,+-])([0-9]{1,3}(?:\.\d+)?)\s*(?:%|percent\b)?\s*(?:to|–|-)\s*([0-9]{1,3}(?:\.\d+)?)\s*(?:%|percent\b)/i;

export function scriptBeats(script: string): Beat[] {
  const sentences = new Intl.Segmenter("en", { granularity: "sentence" });
  const lines: string[] = [];
  const changes = new Map<number, NonNullable<Beat["change"]>>();
  const captures = new Map<number, string>();
  const emphasis = new Map<number, string>();
  const continuations = new Set<number>();
  for (let para of script.split(/\n+/)) {
    // A silent editor cue for a before/after diff, attached to the first sentence.
    if (/\[change:/i.test(para)) {
      const cue = para.match(/\s*\[change:\s*([^\]|]+)\|([^\]|]+?)\s*->\s*([^\]|]+)\]\s*$/i);
      const [name, before, after] = cue?.slice(1).map((s) => s.trim()) ?? [];
      para = para.slice(0, cue?.index);
      if (
        /\[change:/i.test(para) ||
        !name ||
        !before ||
        !after ||
        before === after ||
        name.length > 27 ||
        Math.max(before.length, after.length) > 24 ||
        !/[a-z0-9]/i.test(para)
      )
        throw new Error("End a spoken line with [change: file | before -> after]. Use short, different values.");
      changes.set(lines.length, { name, before, after });
    }
    const show = para.trim().match(/^\[show:\s*([^\]]+)\]\s*/i);
    if (show) {
      if (
        !/\.(?:png|jpe?g|webp|mov|mp4|m4v|webm|mkv)$/i.test(show[1]) ||
        !/[a-z0-9]/i.test(para.trim().slice(show[0].length))
      )
        throw new Error("Add a capture filename and spoken text on the same line.");
      captures.set(lines.length, show[1].trim());
    } else if (/^\[show:/i.test(para.trim())) throw new Error("Use [show: filename] followed by a line of speech.");
    const marked = para.match(/\*\*([^*\n]{1,36})\*\*/)?.[1];
    const clean = para
      .trim()
      .slice(show?.[0].length ?? 0)
      .replace(/^(?:#+|[-*])\s+/, "")
      .replaceAll("**", "");
    const prefix = clean.match(number)?.[0] ?? "";
    const parts = Array.from(sentences.segment(clean.slice(prefix.length)), (s) => s.segment.trim());
    if (parts.length) parts[0] = prefix + parts[0];
    for (let part of parts) {
      if (!/[a-z0-9]/i.test(part)) continue;
      while (part.length > 84) {
        const space = part.lastIndexOf(" ", 80);
        if (space < 1) throw new Error("Break long words or URLs into speakable phrases.");
        const pause = Math.max(part.lastIndexOf(", ", 78), part.lastIndexOf(" and ", 78));
        const end = pause >= 36 ? pause + (part[pause] === "," ? 1 : 0) : space;
        if (marked && part.slice(0, end).includes(marked)) emphasis.set(lines.length, marked);
        lines.push(part.slice(0, end));
        continuations.add(lines.length);
        part = part.slice(end).trim();
      }
      if (marked && part.includes(marked)) emphasis.set(lines.length, marked);
      if (part) lines.push(part);
    }
  }
  if (!lines.length || lines.length > 100) throw new Error("Use between 1 and 100 short sentences for a reel.");
  return lines
    .map((text, i): Beat => {
      const chapter = text.match(number)?.[1]?.toLowerCase();
      const stat = text.match(/^(?:[$£€])?\d[\d,]*(?:\.\d+)?(?:%|x)?(?=\s)/i)?.[0];
      const code =
        text.match(/[\x60]([^\x60]{1,25})[\x60]/)?.[1] ??
        text.match(/^(?:git |npm |\/)[\w ./-]{1,20}(?=$|[.!?]$)/i)?.[0];
      const flow = text.replace(/[.!]$/, "").split(/\s+(?:→|->|becomes|turns into)\s+/i);
      const quote = text.match(/[“"]([^”"]+)[”"]/)?.[1];
      const reply = text.match(/^[Cc]omment\s+(?:[“"]([\w-]{1,16})[”"]|([A-Z][A-Z0-9_-]{1,15})\b)/);
      if (reply) return { text, kind: "cta", focus: reply[1] ?? reply[2], lines: ["Comment", reply[1] ?? reply[2]] };
      // Only illustrate lists and milestones that are explicit in the narration.
      const items = text.match(/^(?:It works with|It supports|Choose from|You can use) (.+?)[.!]?$/i);
      if (items) {
        const labels = items[1].split(/,\s*(?:(?:and|or) )?| (?:and|or) /i);
        if (labels.length >= 3 && labels.length <= 5 && labels.every((l) => l.length > 0 && l.length <= 19))
          return { text, kind: "quote", focus: "list", lines: labels };
      }
      const milestone = text.match(/\b(?:passed|reached|hit) (\d{1,3}(?:,\d{3})+)(?: (.+?))[.!]?$/i);
      if (milestone) return { text, kind: "stat", focus: milestone[1], lines: wrap(milestone[2]) };
      const slash = text.match(/\bslash command called ([a-z]+(?: [a-z]+){0,3})[.!]?$/i);
      if (slash && slash[1].length < 24)
        return { text, kind: "terminal", focus: "/" + slash[1].replaceAll(" ", "-"), lines: [] };
      const file = text.match(/\b[\w-]{1,18}\.(?:md|json|toml|yaml|txt)\b/i);
      if (file) return { text, kind: "quote", focus: file[0], lines: wrap(text, 21) };
      const percent = text.match(/(?<![\d.,+-])\b(\d{1,3}(?:\.\d+)?)\s*(?:percent\b|%)/i);
      if (!chapter && (percentageRange.test(text) || /\bbetween\s+\d+(?:\.\d+)?\s*(?:%|percent)?\s+and\s+\d+(?:\.\d+)?\s*(?:%|percent)/i.test(text)))
        return { text, kind: "caption", focus: "", lines: wrap(text) };
      if (!chapter && percent && +percent[1] <= 100) {
        const before = text.slice(0, percent.index).trim();
        const after = text.slice(percent.index! + percent[0].length).trim();
        const context =
          emphasis.get(i) ??
          (before && after.length > 1 ? text.replace(percent[0], percent[1] + "%") : before || after);
        if (context && context.length <= 80)
          return {
            text,
            kind: "stat",
            focus: percent[1] + "%",
            lines: wrap(context, 22),
            population: Number.isInteger(+percent[1]) ? [+percent[1], 100] : undefined,
          };
      }
      const marked = emphasis.get(i);
      if (chapter && text.replace(number, "").replace(/[.!]/g, "").trim()) {
        const label =
          marked ??
          text
            .replace(number, "")
            .replace(/[.!]$/, "")
            .replace(/^Ask \w+ to /i, "")
            .replace(/\s+(?:before|when|for|to review)\s+.+$/i, (end, at) => (at >= 12 ? "" : end));
        return {
          text,
          kind: "chapter",
          focus: String(Number(chapter) || ordinals.indexOf(chapter) + 1).padStart(2, "0"),
          lines: wrap(label[0].toUpperCase() + label.slice(1), 15),
        };
      }
      if (stat && stat.length <= 9) {
        const rest = text.slice(stat.length).trim();
        const total = Number(
          lines[i - 1]
            ?.match(/\b([\d,]+)\s+(?:people|users|testers|developers|customers|participants)\b/i)?.[1]
            .replaceAll(",", ""),
        );
        const part = Number(stat.replaceAll(",", ""));
        if (
          /^of them /i.test(rest) &&
          Number.isInteger(part) &&
          part <= total &&
          total >= 100 &&
          total <= 4000 &&
          rest.length < 40
        )
          return { text, kind: "stat", focus: stat, lines: wrap(rest.slice(8)), population: [part, total] };
        return { text, kind: "stat", focus: stat, lines: wrap(rest) };
      }
      if (code) {
        const rows = wrap(
          text
            .replaceAll("\x60", "")
            .replace(code, "")
            .replace(/\s+([.,!])/g, "$1")
            .replace(/^[.:,]\s*/, "")
            .trim(),
          26,
        );
        if (rows.length <= 3) return { text, kind: "terminal", focus: code, lines: rows };
      }
      const send = text.match(/\bsend (?:the |a |an )?([\w -]{2,20}?) (?:back )?to ([\w.-]{2,20})\b/i);
      if (send && !marked && !/^(it|them|that)\b/i.test(send[1]))
        return { text, kind: "flow", focus: send[1], lines: [send[2]] };
      if (flow.length === 2 && flow.every((x) => x.length <= 23))
        return { text, kind: "flow", focus: flow[0], lines: [flow[1]] };
      if (quote && !marked) return { text, kind: "quote", focus: "", lines: wrap(quote) };
      if (marked && marked.split(/\s+/).length >= 5 && text.endsWith("."))
        return { text, kind: "quote", focus: "excerpt", lines: wrap(marked, 18) };
      const subject = text.match(/\b(?:showed|gave|sent|offered) (.+?) to ([\d,]+ [\w-]+)\b/i);
      const list = text.match(/^here are (.+?) based on /i)?.[1];
      if (i > 0 && !marked && text.endsWith("?")) return { text, kind: "quote", focus: "?", lines: wrap(text, 20) };
      if (i === 0 || marked || list) {
        const label = marked ?? subject?.[1] ?? list ?? text;
        return {
          text,
          kind: "title",
          focus: subject?.[2] ?? "",
          lines: wrap(label.replace(/[.!]$/, "").toUpperCase(), 14),
        };
      }
      return { text, kind: "caption", focus: "", lines: wrap(text) };
    })
    .map((beat, i) => ({
      ...beat,
      ...(emphasis.has(i) && { emphasized: true }),
      ...(continuations.has(i) && { continuation: true }),
      ...(captures.has(i) && { capture: captures.get(i) }),
      ...(changes.has(i) && { change: changes.get(i) }),
    }));
}

// Keep short spoken phrases together. Caption breaks never change the narration.
export function phrases(text: string,maxWords=3) {
  return text
    .replaceAll("\x60", "")
    .replace(/\/[\w-]{14,}/g, (command) => command.replaceAll("-", " "))
    .split(/\s+(?=\d[\d,]*\s+(?:people|users|testers|developers|customers|participants)\b)/i)
    .flatMap((part) => {
      const rows: string[] = [];
      let row = "",
        units = 0;
      // Width budget in ems for fixed 78px Inter. Break long identifiers without shrinking the band.
      for (const word of part.split(/\s+/)) {
        const measure = (s: string) =>
          Array.from(s).reduce(
            (n, c) =>
              n +
              (/[MW@%mw]/.test(c)
                ? 1.06
                : /[ilI.,!':;|]/.test(c)
                  ? 0.35
                  : /[A-Z0-9]/.test(c)
                    ? 0.79
                    : /[a-z]/.test(c)
                      ? 0.65
                      : 1.1),
            0,
          );
        if (row && (units + measure(word) > 11.55 || row.split(" ").length >= maxWords)) {
          rows.push(row);
          row = "";
          units = 0;
        }
        if (row) {
          row += " ";
          units += 0.3;
        }
        for (const char of word) {
          if (units + measure(char) > 12) {
            rows.push(row);
            row = "";
            units = 0;
          }
          row += char;
          units += measure(char);
        }
      }
      if (row) rows.push(row);
      return rows;
    })
    .map((text) => ({ text }));
}

export function alignTake(beats: Pick<Beat, "text">[], words: { text: string; start: number }[], duration: number) {
  const tokens = (s: string) =>
    s
      .toLowerCase()
      .replace(/[’',]/g, "")
      .match(/[a-z0-9]+/g) ?? [];
  const offsets: number[] = [];
  const script: string[] = [];
  for (const beat of beats) {
    offsets.push(script.length);
    script.push(...tokens(beat.text));
  }
  const heard = words.flatMap((w) => tokens(w.text).map((word) => ({ word, start: w.start })));
  const n = script.length,
    m = heard.length;
  if (!n || !m || n * m > 8_000_000) throw new Error("Use one clear take of this script.");
  const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++)
      dp[i][j] = script[i - 1] === heard[j - 1].word ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
  if (dp[n][m] < Math.max(n, m) * 0.52)
    throw new Error("The recording differs from the script. Use one clean read of the same words.");
  const points = new Map<number, number>([[n, duration]]);
  for (let i = n, j = m; i && j; ) {
    if (script[i - 1] === heard[j - 1].word) {
      points.set(--i, heard[--j].start);
    } else if (dp[i][j - 1] >= dp[i - 1][j]) j--;
    else i--;
  }
  // A good overall match can still hide a completely missing claim.
  for (const [i, offset] of offsets.entries()) {
    const end = offsets[i + 1] ?? n;
    let found = false;
    for (let k = offset; k < end; k++)
      if (points.has(k)) {
        found = true;
        break;
      }
    if (!found) throw new Error("Could not match this line in the recording: " + beats[i].text);
  }
  points.set(0, 0);
  const starts = offsets.map((k) => {
    let a = k,
      b = k;
    while (!points.has(a)) a--;
    while (!points.has(b)) b++;
    return a === b ? points.get(a)! : points.get(a)! + ((points.get(b)! - points.get(a)!) * (k - a)) / (b - a);
  });
  if (starts.some((x, i) => !Number.isFinite(x) || x < 0 || (starts[i + 1] ?? duration) - x < 0.12))
    throw new Error("Could not separate the spoken lines. Try a cleaner take.");
  return starts;
}
