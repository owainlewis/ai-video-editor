// Pick a single worked example across a passage. Illustration data belongs to
// the renderer, never to the transcript, captions or an alleged product demo.
import type { Beat } from "./reel.ts";
import type { Cue } from "./reel-art.ts";
import { generalFootage } from "./reel-director.ts";
import type { Panel } from "./reel-storyboard.ts";
import { cueTime, type Decision } from "./reel-sequences.ts";

type View =
  | "bridge"
  | "recap"
  | "cover"
  | "pause"
  | "thread"
  | "brief"
  | "send"
  | "repeat"
  | "calendar"
  | "wait"
  | "count"
  | "average"
  | "sort"
  | "changes"
  | "route"
  | "check"
  | "orbit";
export type Example = {
  view: View;
  anchor: string;
  copy?: [string, string];
  step?: number;
};
type Rule = [View, RegExp, number?];
type Story = {
  subject: RegExp;
  exclude?: RegExp;
  cover: (script: string) => [string, string] | undefined;
  rules: Rule[];
};

// A subject alone cannot earn a demonstration. Require two different
// operations in separate beats, independent of paragraph count or order.
const stories: Story[] = [
  {
    subject: /\b(delegat\w*|hand\w* off|hand (?:it|that) off|micromanag\w*)\b/i,
    cover: (s) =>
      /\b(agents?|ai)\b/i.test(s)
        ? /micromanag/i.test(s)
          ? ["Micromanaging", "your agent?"]
          : ["Delegating", "to AI"]
        : ["How to", "delegate"],
    rules: [
      ["pause", /\bmicromanagement\b/i],
      ["repeat", /\b(repeatedly|every (?:monday|week|friday)|next time|reus\w*)\b/i],
      ["send", /\b(hand (?:it |that |this )?off|hand over|send (?:it|the task))\b/i],
      ["brief", /\b(write (?:down|it|a|the)|instructions|written brief|document the)\b/i, 1],
      ["brief", /\bdelegat(?:e|ing)\b/i, 0],
      ["thread", /\b(correcting|waiting for (?:them|it|the agent)|follow.up questions)\b/i, 2],
      ["thread", /\b(back and forth|conversation|chatting)\b/i, 1],
      ["thread", /\b(do some work|a request|ask (?:it|them)|give (?:it|them) a task)\b/i, 0],
    ],
  },
  {
    // Never substitute the sample week for a speaker's own delivery figures.
    exclude: /\d|\b(zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|[a-z]+teen|[a-z]+ty|hundred|thousand|dozen)\b[ -]+(?:working |business )?(?:projects?|releases?|features?|changes?|days?|hours?|weeks?|minutes?)\b/i,
    subject: /\b(ship(?:ped|ping)?|engineering|delivery|throughput|cycle time)\b/i,
    cover: (s) =>
      /\bAI\b/i.test(s) && /\b(spend\w*|money|cost|roi|paying)\b/i.test(s)
        ? ["Is AI", "paying off?"]
        : ["Measuring", "delivery"],
    rules: [
      ["average", /\b(average (?:delivery|time to ship|cycle time)|cycle time|time to ship|lead time)\b/i],
      ["calendar", /\b(engineering team|software team)\b/i, 0],
      ["wait", /\b(waits? (?:in|for) review|review (?:delay|time|wait)|waiting for review)\b/i],
      ["count", /\b(how many (?:projects|features|releases)|throughput|projects shipped)\b/i],
      ["calendar", /\b(per week|every week|weekly delivery|each week)\b/i, 1],
    ],
  },
  {
    subject: /\b(project manage\w*|triage|prioriti[sz]\w*|task management)\b/i,
    cover: (s) => {
      const name = s.match(/\b(Grok Bot|Claude Code|Claude|ChatGPT|Codex)\b/i)?.[0];
      return name && /project manager\b/i.test(s) ? [name, "Project manager"] : ["Project", "triage"];
    },
    rules: [
      ["route", /\b((?:auto[ -])?close (?:the )?low[ -]risk (?:changes|pull requests|prs))\b/i],
      ["changes", /\b(open changes|pull requests|review changes)\b/i],
      ["sort", /\b(prioriti[sz]\w*|sort tasks|rank tasks)\b/i],
      ["check", /\b(improve (?:the )?quality|quality checks?|check each project)\b/i],
      ["orbit", /\b(three (?:specific )?loops|three passes|three routines)\b/i],
    ],
  },
];

const protectedText = /\b(never|no|not|without|cannot|\w+n['’]t)\b|\d/i;
function operation(rules: Rule[], beat: Beat): Example | undefined {
  if (protectedText.test(beat.text)) return;
  for (const [view, pattern, step] of rules) {
    const anchor = beat.text.match(pattern)?.[0];
    if (anchor) return { view, anchor, step };
  }
}

export type Choice = Decision & { example?: Example };

export function examples(
  beats: Beat[],
  panels: Panel[],
  choices: Decision[],
  locks: ReadonlyMap<number, unknown>,
  footage: string[],
): Choice[] {
  if (!beats.length) return [];
  const script = beats.map((b) => b.text).join(" ");
  const free = (i: number) => {
    const b = beats[i];
    return (
      !locks.has(i) &&
      !b.capture &&
      !b.change &&
      !b.population &&
      (!b.focus || b.focus === "?") &&
      !choices[i].sequence &&
      choices[i].insert?.kind !== "proof" &&
      ["caption", "title", "quote"].includes(b.kind) &&
      !/["“”`]/.test(b.text)
    );
  };
  const candidates = stories
    .filter((story) => story.subject.test(script) && !story.exclude?.test(script))
    .map((story) => {
      const actions = beats.map((b, i) => (free(i) ? operation(story.rules, b) : undefined));
      const count = new Set(actions.flatMap((a) => (a && a.view !== "pause" ? [a.view] : []))).size;
      return { story, actions, count };
    })
    .sort((a, b) => b.count - a.count);
  const best = candidates[0];
  const match = best && best.count >= 2 && best.count > (candidates[1]?.count ?? 0) ? best : undefined;
  const actions: (Example | undefined)[] = match?.actions ?? beats.map(() => undefined);
  const taken = new Set(choices.flatMap((d) => [d.insert?.asset, d.sequence?.backdrop]));
  const available = footage.filter((f) => !taken.has(f) && generalFootage(f));
  const plate = (i: number): Decision["insert"] => {
    const asset = choices[i].insert?.asset ?? available.shift();
    if (asset) return { kind: "location" as const, label: "", match: [], asset };
  };
  // On an unfamiliar subject only promote a short verbatim phrase. Never
  // drop a negative or let a clipped label such as "'re spending" run alone.
  if (free(0) && !actions[0]) {
    const b = beats[0];
    const line = choices[0].insert?.label || panels[0].title;
    const parts = line.trim().split(/\s+/);
    const intro =
      match &&
      match.actions.some((a, i) => a && i <= 4) &&
      !/\b(?:never|cannot|avoid|don['’]t|not)\b/i.test(b.text)
        ? match.story.cover(script)
        : undefined;
    if (intro) actions[0] = { view: "cover", copy: intro, anchor: b.text.split(/\s+/)[0] };
    else if (
      choices[0].insert &&
      !protectedText.test(b.text) &&
      b.text.includes(line) &&
      /^[\p{L}]/u.test(line) &&
      parts.length >= 2 &&
      parts.length <= 5 &&
      line.length <= 32 &&
      !/^(?:if|and|so|or|of|to|but|the|it|i|we|you|this|that|are|is)\b/i.test(line)
    ) {
      const mid = Math.ceil(parts.length / 2);
      actions[0] = {
        view: "cover",
        copy: [parts.slice(0, mid).join(" "), parts.slice(mid).join(" ")],
        anchor: line,
      };
    }
  }
  // Return to the demonstrated actions for a spoken offer. A throwaway
  // linking clause gets moving footage and the speaker's exact words.
  if (match) {
    const seen = new Set<View>();
    for (let i = 1; i < beats.length; i++) {
      const previous = actions[i - 1];
      if (previous) seen.add(previous.view);
      if (!free(i)) continue;
      const text = beats[i].text;
      if (actions[i]?.view === "brief" && actions[i - 1]?.view === "brief" && !actions[i]?.step)
        actions[i] = undefined;
      if (actions[i]) continue;
      const offer = text.match(/\b(guide|link|instructions)\b/i);
      if (seen.has("sort") && seen.has("changes") && seen.has("check") && beats[i + 1]?.kind === "cta" && offer) {
        actions[i] = { view: "recap", anchor: offer[0] };
      } else if (
        ["passage", "title", "quote", "illustration"].includes(panels[i].kind) &&
        actions[i - 1]?.view !== "bridge" &&
        (choices[i].insert || available.length)
      ) {
        actions[i] = { view: "bridge", anchor: text.split(/\s+/)[0] };
      }
    }
  }
  return choices.map((choice, i) => {
    const example = actions[i];
    if (!example) return choice;
    if (example.view === "pause" && (i === 0 || i === beats.length - 1 || beats[i].text.split(/\s+/).length > 9))
      return choice;
    const photo = ["cover", "bridge", "thread", "brief", "repeat", "orbit", "check", "count", "recap"].includes(
      example.view,
    );
    const insert = photo ? plate(i) : undefined;
    if (example.view === "bridge") {
      if (!insert) return choice;
      insert.kind = "cutaway";
    }
    return { example, insert };
  });
}

export function timeExample(example: Example, cues: Cue[]) {
  const at = cueTime(example.anchor, cues) ?? 0;
  return { ...example, cue: at };
}
