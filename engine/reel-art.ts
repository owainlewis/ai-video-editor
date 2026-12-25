import { alignTake, phrases, type Beat } from "./reel.ts";

export function splitScripts(input: string) {
  return input
    .split(/^\s*---\s*$/m)
    .map((s) => s.trim())
    .filter(Boolean);
}

export type Cue = { text: string; at: number };
export function captionCues(text: string, spoken: { text: string; start: number }[], length: number): Cue[] {
  const groups = phrases(text);
  let times: number[];
  try {
    times = alignTake(groups, spoken, length);
  } catch {
    times = groups.map((_, i) => (length * i) / groups.length);
  }
  // Keep a phrase readable even if Whisper stacks several starts on one syllable.
  const hold = Math.min(0.38, length / groups.length);
  return groups.reduce<Cue[]>((out, g, i) => {
    const at = i === 0 ? 0 : Math.max(out[i - 1].at + hold, Math.min(times[i], length - (groups.length - i) * hold));
    out.push({ ...g, at });
    return out;
  }, []);
}

const brands =
  /\b(Claude Code|Claude|GitHub|Chrome|Anthropic|OpenAI|Google|Codex|ChatGPT|Cursor|Gemini|Antigravity|DeepSeek|OpenCode|Grok|xAI)\b/gi;
const marks: Record<string, string> = {
  "claude code": "claude-code",
  claude: "claude",
  github: "github",
  chrome: "chrome",
  anthropic: "anthropic",
  openai: "openai",
  google: "google",
  codex: "openai",
  chatgpt: "openai",
  gemini: "google",
  deepseek: "deepseek",
  opencode: "opencode",
  grok: "grok",
  xai: "xai",
};
function logo(name: string) {
  const id = name.toLowerCase();
  const key = Object.hasOwn(marks, id) ? marks[id] : "";
  return !key ? "" : key === "chrome" ? key : key + ".png";
}
export type Subject = { name: string; mark: string; at: number };
function onWords(text: string, cues: Cue[]) {
  const needle = text.toLowerCase().split(/\s/)[0];
  if (/^\d+(?:\.\d+)?%$/.test(needle)) {
    const direct = cues.find((c) => c.text.match(/\d+(?:\.\d+)?%/g)?.includes(needle));
    return direct?.at ?? cues.find((c) => c.text.match(/\d+(?:\.\d+)?/g)?.includes(needle.slice(0, -1)))?.at ?? 0;
  }
  return cues.find((c) => c.text.toLowerCase().includes(needle))?.at ?? 0;
}
export function pictures(beat: Beat, cues: Cue[], index: number) {
  const items = beat.focus === "list" ? beat.lines : [...new Set(beat.text.match(brands) ?? [])].slice(0, 4);
  const subjects = items.map((name, i) => ({ name, mark: logo(name), at: i === 0 ? 0 : onWords(name, cues) }));
  const repo = beat.text.match(/\b(?:github\.com\/)?([\w.-]{1,25}\/[-\w.]{1,32})\b/i)?.[1];
  const action = beat.text.match(
    /\b(?:click|press|hit|tap|select|open|choose|turn on) (?:the )?([\w-]+(?: [\w-]+){0,2}?)(?= (?:in|to|and|on|for|from)\b|[.,!?]|$)/i,
  )?.[1];
  const command = beat.text.match(/\bslash inspect in devtools\b/i)
    ? "/inspect-in-devtools"
    : beat.text.match(/(?:^|\s)(\/[\w-]+)\b/)?.[1];
  function chooseGraphic() {
    if (beat.capture) return "capture";
    if (beat.kind === "terminal" || command) return "terminal";
    if (["cta", "stat", "flow", "chapter"].includes(beat.kind)) return beat.kind;
    if (repo && /github/i.test(beat.text)) return "repo";
    if (beat.focus === "list" || subjects.length > 1) return "tools";
    if (beat.kind === "quote") return "excerpt";
    if (action) return "action";
    if (subjects.length) return "brand";
    return beat.kind === "title" ? "title" : "kinetic";
  }
  const graphic = chooseGraphic();
  function chooseSupport() {
    if (beat.change) return "change";
    if (graphic === "capture") return beat.lines.length ? "title" : "wave";
    if (graphic === "stat" && beat.population) return "population";
    if (subjects.length && !["tools", "brand"].includes(graphic)) return "tools";
    if (graphic === "brand" || (graphic === "tools" && beat.focus !== "list")) return "title";
    if (
      graphic === "chapter" ||
      graphic === "terminal" ||
      /\b(type|run|terminal|write|typing|paste|keyboard|command)\b/i.test(beat.text)
    )
      return "footage";
    if (index % 3 === 1 && graphic === "kinetic") return "footage";
    return "wave";
  }
  const support = chooseSupport();
  const detail = ({ repo, action, terminal: command } as Record<string, string | undefined>)[graphic] ?? beat.focus;
  return {
    graphic,
    support,
    subjects,
    detail,
    reveal: onWords(graphic === "flow" ? beat.lines[0] : detail || subjects[0]?.name || beat.text, cues),
  };
}

// A cut is the default. Keep effects short and separate, even on quick reads.
export function transitions(shots: { at: number; graphic: string }[]) {
  let last = 0;
  return shots.map(({ at, graphic }) => {
    if (at - last < 3) return "cut";
    if (graphic === "chapter" || graphic === "terminal" || graphic === "repo") {
      last = at;
      return graphic === "chapter" ? "burn" : "glitch";
    }
    return "cut";
  });
}

export function fitCapture(width: number, height: number) {
  if (!Number.isFinite(width + height) || Math.min(width, height) < 2) throw new Error("Unreadable screen capture.");
  const ratio = Math.min(1, 1080 / width, 864 / height);
  return [width, height].map((v) => Math.floor((v * ratio) / 2) * 2) as [number, number];
}

// Retain the interval used in V1, including its last visible action on faster takes.
export function screenTiming(length: number, source: number, previous?: number) {
  if (!(source > 0 && Number.isFinite(source))) throw new Error("This screen recording has no duration.");
  const visible = Math.min(source, previous ?? length);
  const ratio = previous ? length / visible : 1;
  return { visible, ratio };
}
