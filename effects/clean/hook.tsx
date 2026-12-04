// The clean style's text hook (Owain, 2026-11-11; geometry in engine/resolve.ts, HOOK): one headline
// at the top of the frame from the first frame, set as written, with its one *marked* phrase set apart
// by tone, grey against black (Helvetica only, Owain 2026-11-13; neutral 2026-11-26). It cuts in and out with no fade. On a split it sits on the top of the panel,
// which starts again below it; over the speaker it sits in the top third on a soft scrim, its type
// sized to keep two lines above his brow.
import React from "react";
import { Easing, interpolate } from "remotion";
import { DEFAULT_PACK } from "../../engine/pack";
import { HOOK, HOOK_BAND, hookParts } from "../../engine/resolve";
import type { Resolved, ResolvedShot } from "../../engine/schema";
import { packToBrand, packToCleanPalette, SelectionBox } from "../pack";
import { faceRect } from "../Speaker";
import { clamp } from "../theme";
import { PALETTES, W } from "./kit";
import { display, INK, WHITE } from "./text";

export const HOOK_TONE = { light: { words: "#686B67", phrase: INK }, dark: { words: "rgba(255,255,255,0.68)", phrase: WHITE } };

// A shot the hook is on screen in. A split among them keeps its panel below the hook's band for the
// whole shot, so nothing jumps when the hook cuts out.
export const underHook = (r: Resolved, s: ResolvedShot) => !!r.hook && s.start < r.hook.until;

// The part of the head the hook keeps off: the brow down to the chin.
const BROW = 0.3;

// `g` is the hook's geometry in a frame other than the reel's (the 4:5 feed version).
export const Hook: React.FC<{ r: Resolved; shot: ResolvedShot; time: number; faceless: boolean; g?: { top: number; size: number; band: number; h: number } }> = ({ r, shot, time, faceless, g }) => {
  const top = g?.top ?? HOOK.top, band = g?.band ?? HOOK_BAND, max = g?.size ?? HOOK.size;
  if (!r.hook || time >= r.hook.until) return null;
  const pack = r.pack ?? DEFAULT_PACK;
  const isCustom = !!packToBrand(pack);
  const topPic = shot.layout === "split" && shot.picture?.place === "top";
  const footage = shot.layout === "full" || shot.layout === "over" || shot.layout === "cutaway" || topPic;
  const paper = shot.layout === "card" && shot.bg === "paper";
  const baseMode = r.palette ?? pack.layout.defaultPalette;
  const mode = isCustom && shot.tone ? (shot.tone === "dark" ? "forest" : "light") : baseMode;
  const pal = isCustom ? packToCleanPalette(pack, mode) : PALETTES[mode];
  const dark = footage || (shot.layout === "card" && !paper) || pal.name === "forest";
  const selection = pack.typography.accentStyle === "selection";
  const [color, accent] = isCustom
    ? dark
      ? [pack.colors.dark.muted, pack.colors.dark.ink]
      : [pack.colors.light.muted, pack.colors.light.ink]
    : dark
      ? [HOOK_TONE.dark.words, HOOK_TONE.dark.phrase]
      : [HOOK_TONE.light.words, HOOK_TONE.light.phrase];
  const boxAccent = dark ? pack.colors.dark.accent : pack.colors.light.accent;
  const head = shot.layout === "full" && !shot.picture && !faceless ? faceRect({ ...r, split: "half" }, shot, time, g?.h) : undefined;
  const face = head && { left: head.left, top: head.top + head.height * BROW, width: head.width, height: head.height * (1 - BROW) };
  const room = face ? face.top - 24 - top : Infinity;
  const size = Math.max(Math.min(56, max), Math.min(max, room / (HOOK.lines * HOOK.lineHeight)));
  const tracking = pack.typography.displayTracking !== DEFAULT_PACK.typography.displayTracking ? `${pack.typography.displayTracking}em` : undefined;
  return (
    <>
      {shot.layout === "split" && !topPic && <div data-qc="hook-plate" style={{ position: "absolute", left: 0, top: 0, width: W, height: band, background: pal.stage }} />}
      {footage && <div data-qc="hook-plate" style={{ position: "absolute", left: 0, top: 0, width: W, height: topPic ? band + 80 : band + 260, background: "linear-gradient(rgba(0,0,0,0.68), rgba(0,0,0,0.42) 60%, rgba(0,0,0,0))" }} />}
      {face && <div data-qc="face" style={{ position: "absolute", ...face }} />}
      <div
        data-qc="hook"
        style={{
          position: "absolute",
          left: (W - HOOK.width) / 2,
          width: HOOK.width,
          top: selection ? Math.max(88, top - 10) : top,
          ...display(selection ? Math.round(size * 0.94) : size),
          fontFamily: pack.typography.displayFamily,
          fontWeight: selection ? 500 : pack.typography.displayWeight,
          ...(tracking ? { letterSpacing: tracking } : {}),
          lineHeight: selection ? Math.min(HOOK.lineHeight, Math.max(1.06, pack.typography.displayLeading + 0.08)) : HOOK.lineHeight,
          textTransform: "none",
          textAlign: "center",
          textWrap: "balance",
          color,
          ...(footage ? { textShadow: "0 2px 22px rgba(0,0,0,0.55)" } : {}),
        }}
      >
        {hookParts(r.hook.text).map((p, i, all) => {
          // Punctuation straight after the phrase belongs to it: "manager." ends in black, not grey.
          const tail = (x: string) => /^[.,!?:;]+/.exec(x)?.[0] ?? "";
          if (i % 2) {
            const txt = p + tail(all[i + 1] ?? "");
            if (selection) {
              const boxP = interpolate(time, [0.1, 0.36], [0, 1], { ...clamp, easing: Easing.bezier(...pack.motion.ease) });
              return <SelectionBox key={i} accent={boxAccent} color={accent} dark={dark} p={boxP}>{txt}</SelectionBox>;
            }
            return <span key={i} style={{ color: accent, fontWeight: 700 }}>{txt}</span>;
          }
          return i > 0 ? p.slice(tail(p).length) : p;
        })}
      </div>
    </>
  );
};
