// logostage: real logos on a stage with depth (motion lab, 2026-11-27). The first logo is the hero:
// it rises out of soft focus onto a white tile, lifts its shadow and catches one sweep of light. The
// others are dealt out from behind it on their names, smaller and set back, so the frame says "this
// one, against those" without a word of text. Drawn from the real marks only (library/logos).
//
// props: { items: [{ logo: "logo:<name>", name: string, sub?: string, wide?: true }] }   // two to four
//   `wide` gives a wordmark (Anthropic, OpenAI's full mark) a tile twice as wide, so it reads at size.
// at: one beat per item, the hero first. With `mark: true`, the second beat marks the hero (its
//   tile edge turns the accent and the light sweeps it) and the others follow.
import React from "react";
import { Img } from "remotion";
import { at, k, lerp, move, SANS, usePalette } from "../clean/kit";
import { cardTone } from "../clean/flow";
import type { CustomProps } from "./index";

type Item = { logo: string; name: string; sub?: string; wide?: boolean };

export const LogoStage: React.FC<CustomProps> = ({ shot, time: t, props, times, width: w, height: h }) => {
  const c = cardTone(usePalette());
  const items = ((props.items as Item[]) ?? []).slice(0, 4);
  const u = Math.min(w / 1080, h / 770);
  const t0 = at(times, 0, shot.start);
  const marked = props.mark === true;
  const when = items.map((_, i) => at(times, i === 0 ? 0 : i + (marked ? 1 : 0), t0 + i * 0.9));
  const markT = marked ? at(times, 1, t0 + 0.9) : -1;
  const rest = items.length - 1;
  // A slow push across the whole shot: the stage is alive while the parts hold.
  const push = lerp(1, 1.045, Math.min(1, Math.max(0, (t - shot.start) / Math.max(1, shot.end - shot.start))));
  // Once the others arrive the hero steps up a little to make room below the line of them.
  const dealt = rest > 0 ? move(t, when[1], 0.7) : 0;
  const cx = w / 2;
  const heroY = lerp(h * 0.44, h * 0.3, dealt);
  const heroS = 300 * u;
  const sideS = 190 * u;
  // The others sit on one line below the hero, evenly spread.
  const sideY = h * 0.76;
  const spread = Math.min(w - 2 * 200 * u, rest * 340 * u);
  const sideX = (i: number) => (rest === 1 ? cx + 250 * u : cx - spread / 2 + (spread * (i - 1)) / Math.max(1, rest - 1));

  return (
    <div style={{ position: "absolute", inset: 0, transform: `scale(${push})`, transformOrigin: "50% 45%" }}>
      {/* A soft pool of light on the stage behind the hero. */}
      <div data-qc="ambient" style={{ position: "absolute", left: cx - 420 * u, top: heroY - 360 * u, width: 840 * u, height: 720 * u, borderRadius: "50%", background: `radial-gradient(closest-side, ${c.accentFill}, rgba(255,255,255,0))`, opacity: k(t, when[0], 0.8) }} />
      {items.slice(1).map((it, j) => {
        const i = j + 1;
        const p = move(t, when[i], 0.7);
        if (p <= 0) return null;
        // Dealt from behind the hero: start at its centre, small and blurred, slide out to the place.
        const x = lerp(cx, sideX(i), p);
        const y = lerp(heroY, sideY, p);
        const s = lerp(0.55, 1, p);
        return <Tile key={i} it={it} x={x} y={y} size={sideS * s} blur={lerp(10, 0, p)} opacity={Math.min(1, p * 1.6)} lift={p} shine={-1} t={t} u={u} c={c} small />;
      })}
      {items[0] && (() => {
        const p = k(t, when[0], 0.65);
        return <Tile it={items[0]} x={cx} y={heroY + lerp(70, 0, p) * u} size={heroS * lerp(0.88, 1, p)} blur={lerp(14, 0, p)} opacity={p} lift={p} shine={marked ? markT : when[0] + 0.35} mark={marked ? k(t, markT, 0.3) : 0} t={t} u={u} c={c} />;
      })()}
    </div>
  );
};

type Tone = ReturnType<typeof cardTone>;

const Tile: React.FC<{ it: Item; x: number; y: number; size: number; blur: number; opacity: number; lift: number; shine: number; mark?: number; t: number; u: number; c: Tone; small?: boolean }> = ({ it, x, y, size, blur, opacity, lift, shine, mark = 0, t, u, c, small }) => {
  const r = size * 0.24;
  const tw = it.wide ? size * 2 : size;
  const sweep = shine >= 0 ? move(t, shine, 0.9) : 0;
  const nameSize = (small ? 30 : 46) * u;
  return (
    <div style={{ position: "absolute", left: x - tw / 2, top: y - size / 2, width: tw, opacity, filter: blur > 0.3 ? `blur(${blur}px)` : undefined }}>
      <div
        data-qc="mark"
        style={{
          position: "relative",
          width: tw,
          height: size,
          borderRadius: r,
          background: "#FFFFFF",
          border: mark > 0 ? `${lerp(1.5, 4, mark) * u}px solid ${c.accent}` : `1.5px solid ${c.line}`,
          // The shadow lengthens as the tile lifts off the stage.
          boxShadow: `0 ${lerp(4, small ? 22 : 40, lift) * u}px ${lerp(10, small ? 40 : 70, lift) * u}px -${lerp(4, small ? 16 : 26, lift) * u}px rgba(17,17,17,${small ? 0.22 : 0.3}), 0 2px 6px rgba(17,17,17,0.05)`,
          overflow: "hidden",
        }}
      >
        {it.logo.startsWith("data:") && <Img src={it.logo} style={{ position: "absolute", left: tw * (it.wide ? 0.14 : 0.22), top: size * 0.22, width: tw * (it.wide ? 0.72 : 0.56), height: size * 0.56, objectFit: "contain" }} />}
        {/* One sweep of light across the hero as it lands. */}
        {sweep > 0 && sweep < 1 && (
          <div data-qc="ambient" style={{ position: "absolute", top: -size * 0.5, height: size * 2, width: size * 0.42, left: lerp(-size * 0.7, tw + size * 0.25, sweep), transform: "rotate(22deg)", background: "linear-gradient(90deg, rgba(255,255,255,0), rgba(255,255,255,0.75), rgba(255,255,255,0))", mixBlendMode: "screen" }} />
        )}
      </div>
      <div style={{ position: "absolute", left: tw / 2 - size * 1.5, width: size * 3, top: size + (small ? 22 : 34) * u, textAlign: "center", fontFamily: SANS, fontWeight: 700, fontSize: nameSize, letterSpacing: "-0.02em", color: c.text, whiteSpace: "nowrap" }}>{it.name}</div>
      {it.sub && <div style={{ position: "absolute", left: tw / 2 - size * 1.5, width: size * 3, top: size + (small ? 22 : 34) * u + nameSize * 1.2, textAlign: "center", fontFamily: SANS, fontWeight: 500, fontSize: nameSize * 0.6, color: mark > 0.5 ? c.accent : c.sub, whiteSpace: "nowrap" }}>{it.sub}</div>}
    </div>
  );
};
