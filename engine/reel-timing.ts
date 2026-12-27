import { alignTake } from "./reel.ts";

// whisper.cpp reports attention peaks in hundredths of a second. They fall
// inside the spoken word. Lead them slightly, without crossing a short word.
export type Segment = {
  text: string;
  offsets: { from: number };
  tokens?: { text: string; t_dtw?: number }[];
};
export function timedWords(segments: Segment[], duration: number) {
  const fallback = segments.map((s) => ({ text: s.text, start: s.offsets.from / 1000 }));
  const words = segments.filter((s) => /[\p{L}\p{N}]/u.test(s.text));
  if (!words.length) return fallback;
  const peaks = words.map(
    (w) => w.tokens?.find((t) => !t.text.startsWith("<|") && /[\p{L}\p{N}]/u.test(t.text))?.t_dtw ?? -1,
  );
  if (peaks.some((t, i) => !Number.isFinite(t) || t < 0 || t >= duration * 100 || (i > 0 && t <= peaks[i - 1])))
    return fallback;
  let i = 0,
    start = 0;
  return segments.map((w) => {
    if (w !== words[i]) return { text: w.text, start };
    const t = peaks[i] / 100;
    const lead = i ? Math.min(0.2, (t - peaks[i - 1] / 100) * 0.85) : 0.2;
    start = Math.max(0, t - lead);
    i++;
    return { text: w.text, start };
  });
}

export function matchTake(beats: { text: string }[], segments: Segment[], duration: number) {
  const words = timedWords(segments, duration);
  try {
    return { words, starts: alignTake(beats, words, duration) };
  } catch (error) {
    // Closely spaced peaks may not leave enough time to cut two short lines.
    const ordinary = segments.map((s) => ({ text: s.text, start: s.offsets.from / 1000 }));
    if (ordinary.every((w, i) => w.start === words[i].start)) throw error;
    return { words: ordinary, starts: alignTake(beats, ordinary, duration) };
  }
}
