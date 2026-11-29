// The clean style's text hook (Owain, 2026-11-11; geometry in engine/resolve.ts, HOOK): one headline
// at the top of the frame from the first frame, set as written, with its one *marked* phrase set apart
// by tone, grey against black (Helvetica only, Owain 2026-11-13; neutral 2026-11-26). It cuts in and out with no fade. On a split it sits on the top of the panel,
// which starts again below it; over the speaker it sits in the top third on a soft scrim, its type
// sized to keep two lines above his brow.
import React from "react";
import { HOOK, HOOK_BAND, hookParts } from "../../engine/resolve";
import type { Resolved, ResolvedShot } from "../../engine/schema";
import { faceRect } from "../Speaker";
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
  const footage = shot.layout === "full" || shot.layout === "over" || shot.layout === "cutaway";
  const paper = shot.layout === "card" && shot.bg === "paper";
  // Neutral, not green (Owain, 2026-11-26: "I don't like the green colors on the visual hooks... lean
  // more into plainer black or white"). The marked phrase is set apart by tone alone: on a light ground
  // the words are a mid grey and the phrase near-black; on a dark one, soft white and full white.
  const pal = PALETTES[r.palette ?? "light"];
  const dark = footage || (shot.layout === "card" && !paper) || pal.name === "forest";
  const [color, accent] = dark ? [HOOK_TONE.dark.words, HOOK_TONE.dark.phrase] : [HOOK_TONE.light.words, HOOK_TONE.light.phrase];
  const head = shot.layout === "full" && !shot.picture && !faceless ? faceRect({ ...r, split: "half" }, shot, time, g?.h) : undefined;
  const face = head && { left: head.left, top: head.top + head.height * BROW, width: head.width, height: head.height * (1 - BROW) };
  const room = face ? face.top - 24 - top : Infinity;
  const size = Math.max(Math.min(56, max), Math.min(max, room / (HOOK.lines * HOOK.lineHeight)));
  return (
    <>
      {shot.layout === "split" && <div data-qc="hook-plate" style={{ position: "absolute", left: 0, top: 0, width: W, height: band, background: pal.stage }} />}
      {footage && <div data-qc="hook-plate" style={{ position: "absolute", left: 0, top: 0, width: W, height: band + 260, background: "linear-gradient(rgba(0,0,0,0.6), rgba(0,0,0,0.38) 55%, rgba(0,0,0,0))" }} />}
      {face && <div data-qc="face" style={{ position: "absolute", ...face }} />}
      <div
        data-qc="hook"
        style={{
          position: "absolute",
          left: (W - HOOK.width) / 2,
          width: HOOK.width,
          top,
          ...display(size),
          lineHeight: HOOK.lineHeight,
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
          if (i % 2) return <span key={i} style={{ color: accent }}>{p + tail(all[i + 1] ?? "")}</span>;
          return i > 0 ? p.slice(tail(p).length) : p;
        })}
      </div>
    </>
  );
};
