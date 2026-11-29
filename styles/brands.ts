// Client brands: another look over the house graphics, for a client's own videos only (Owain,
// 2026-11-28). A plan opts in with `"brand"`; without it nothing here applies. A brand swaps colours
// and type. Layouts, motion and the card catalog stay the house's, so QC and the kit work unchanged.

import type { ToneTokens } from "./catalog";

export type Brand = {
  name: string;
  // The graphics' two tones, in the house's token shape (styles/catalog.ts).
  light: ToneTokens;
  dark: ToneTokens;
  // The laid-out kit kinds (flow, doc, prompt, code) on the light tone. See effects/clean/kit.tsx.
  kit: { stage: string; diagram: string; card: string; text: string; line: string; accent: string; dim: string; faint: string; node: { fill: string; sub: string; accentFill: string } };
  // Replaces Helvetica and the Signifier accent. The accent word keeps its colour, set upright.
  font: string;
};

// EM Accelerator (Ryan), from emaccelerator.com on 2026-11-28: a lilac-white wash, deep plum type,
// one violet accent, plum for the dark cards. Inter, as the site sets it.
const INK = "#1B0B2A";
const PLUM = "#35174D";
const VIOLET = "#8604E1";
const LILAC = "#E0B6FF";
const WASH = "#FCF8FF";

export const BRANDS = {
  emaccelerator: {
    name: "EM Accelerator",
    light: {
      bg: WASH,
      card: "#FFFFFF",
      chip: "#F2E4FE",
      ink: INK,
      muted: "#6B5C7A",
      faint: "#EAD9F8",
      line: "rgba(27,11,42,0.12)",
      accent: VIOLET,
      accentText: VIOLET,
      shadow: "none",
    },
    dark: {
      bg: PLUM,
      card: PLUM,
      chip: "#4A2468",
      ink: "#FFFFFF",
      muted: "#CDB8E0",
      faint: "#4F2C6B",
      line: "rgba(255,255,255,0.16)",
      accent: LILAC,
      accentText: LILAC,
      shadow: "none",
    },
    kit: { stage: WASH, diagram: WASH, card: PLUM, text: INK, line: PLUM, accent: VIOLET, dim: "rgba(27,11,42,0.45)", faint: "rgba(27,11,42,0.12)", node: { fill: "#FFFFFF", sub: "#6B5C7A", accentFill: "#F2E4FE" } },
    font: 'Inter, "Helvetica Neue", Helvetica, Arial, sans-serif',
  },
} satisfies Record<string, Brand>;

export type BrandId = keyof typeof BRANDS;
