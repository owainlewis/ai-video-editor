import { z } from "zod";
import type { Source } from "./reel-sources.ts";

export const verdict = z.enum(["keep", "improve", "retire"]);
export type Verdict = z.infer<typeof verdict>;
export type Ratings = Record<string, Verdict>;
export const ratingChange = z.object({ key: z.string().max(140), rating: verdict.nullable() }).strict();
export const layouts: Record<string, string> = {
  split: "Screen & camera",
  pair: "Action & result",
  triple: "Three screens",
  solo: "Single screen",
  demo: "Product demo",
  figure: "Technical figure",
  page: "Source excerpt",
  example: "Worked example",
  relation: "Flow diagram",
  range: "Range chart",
  focus: "Logo & title",
  excerpt: "Highlighted quote",
  selection: "Kinetic type",
  pause: "Serif pause",
  cover: "Opening title",
  branches: "Branches",
  collection: "Collection",
  steps: "Steps",
};
export function layoutOf(s: Pick<Source, "kind" | "angle" | "result">, hasCamera = false) {
  if (s.kind !== "take") return s.kind;
  const camera = hasCamera || s.angle;
  return s.result ? (camera ? "triple" : "pair") : camera ? "split" : "solo";
}
export function weight(value?: Verdict) {
  return value === "retire" ? -Infinity : value === "keep" ? 1 : value === "improve" ? -1 : 0;
}
export type ReelClip = {
  key: string;
  title: string;
  detail: string;
  keywords: string;
  src: string;
  slug?: string;
  start?: number;
  end?: number;
  line?: string;
  url?: string;
};
export type Shelf = { scenes: ReelClip[]; components: ReelClip[]; footage: ReelClip[]; ratings: Ratings };
