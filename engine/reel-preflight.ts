import { z } from "zod";
import { ReelInput, scriptBeats, reelCaption } from "./reel.ts";
import { splitScripts } from "./reel-art.ts";
import { attachDirections } from "./reel-direction.ts";
import { storyboard } from "./reel-storyboard.ts";

// References are a person's or agent's proposed evidence, not proof the
// asset exists, that the claims are true, or that the media is licensed.
const Evidence = z.object({
  on: z.string().trim().min(1).max(84),
  kind: z.enum(["capture", "source", "example"]),
  reference: z.string().trim().min(1).max(512),
}).strict();

export const ReelPreflightInput = ReelInput.extend({
  evidence: z.array(Evidence).max(100).default([]),
});

type EvidenceNote = z.output<typeof Evidence>;

// This deliberately does not estimate spoken timestamps or call the optional
// phrase selector. The preview is a shot list, not an encoded or timed cut.
export function planReel(input: unknown) {
  const parsed = ReelPreflightInput.parse(input);
  if (splitScripts(parsed.script).length !== 1 || /^\s*---\s*$/m.test(parsed.script))
    throw new Error("Plan one reel at a time.");
  const beats = scriptBeats(parsed.script);
  const directions = attachDirections(beats, parsed.visuals);
  const evidence = new Map<number, EvidenceNote>();
  for (const note of parsed.evidence) {
    const matches = beats.flatMap((beat, i) => beat.text.includes(note.on) ? [i] : []);
    const text = beats[matches[0]]?.text;
    if (matches.length !== 1 || !text || evidence.has(matches[0]) ||
        text.indexOf(note.on) !== text.lastIndexOf(note.on))
      throw new Error("Choose one unique spoken phrase per evidence note: " + note.on);
    evidence.set(matches[0], note);
  }

  const panels = storyboard(beats, beats.map(() => []), directions);
  const shots = beats.map((beat, i) => {
    // Timing is unknowable until narration or A-roll has been aligned.
    const { reveal: _reveal, ...visual } = panels[i];
    const source = evidence.get(i);
    return {
      beat: i + 1,
      spoken: beat.text,
      visual,
      direction: directions.get(i) ?? null,
      capture: beat.capture ?? null,
      change: beat.change ?? null,
      evidence: source ?? null,
      evidenceStatus: source || beat.capture ? "unverified" as const : "not supplied" as const,
    };
  });
  const warnings: { beat: number; message: string }[] = [];
  if (["title", "passage", "tools", "illustration"].includes(shots[0].visual.kind))
    warnings.push({ beat: 1, message: "Check whether the opening shows the actual problem or result rather than just a label." });
  for (const shot of shots) {
    if (["bars", "stat", "tally", "capture", "compare"].includes(shot.visual.kind) &&
        shot.evidenceStatus === "not supplied")
      warnings.push({ beat: shot.beat, message: "Supply or check the source for this visual claim before recording." });
  }
  return {
    version: 1 as const,
    timing: "unmeasured" as const,
    input: parsed,
    shots,
    caption: reelCaption(beats),
    warnings,
  };
}

export type ReelPreflight = ReturnType<typeof planReel>;

// A deterministic snapshot for a future approval gate. This is not an
// authorization token: only the actual approval surface can record consent.
// Recompute from the submitted input before rendering; any material change
// creates a different snapshot and requires a fresh review.
export function preflightSnapshot(input: unknown) {
  return JSON.stringify(planReel(input));
}

export function matchesPreflight(input: unknown, approvedSnapshot: string) {
  return preflightSnapshot(input) === approvedSnapshot;
}
