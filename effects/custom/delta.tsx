// delta: a living before-and-after chart (motion lab, 2026-11-27). One dashboard card holds still
// while its bars change state on the spoken words, the way the Augment "Artifacts" reel changes one
// chart on each instruction (research/reels/pe188mn6z8q2). Each metric is a Before bar and an After
// bar: the After bar starts level with Before, then grows or shrinks on its word, turning the accent,
// with a dashed line left at the old level and the change rolling in above it.
//
// Values are relative (Before = 1), so the card shows only the change that was said ("more than
// doubled" is 2, "over 40% lower" is 0.6), never invented raw counts.
//
// props: {
//   logo?: "logo:<name>", title: string, tag?: string, source: string,
//   metrics: [{ label: string, after: number, value: string, two?: true }]   // one or two
//   `two`: the metric takes two beats, the bar moving on the first and its value landing on the second.
// }
// at: one beat for the card, one for the bars to rise, then one per metric (two with `two`): the word
//   its change lands on.
import React from "react";
import { Img } from "remotion";
import { cardTone } from "../clean/flow";
import { at, k, lerp, move, SANS, usePalette } from "../clean/kit";
import type { CustomProps } from "./index";

type Metric = { label: string; after: number; value: string; two?: boolean };

export const Delta: React.FC<CustomProps> = ({ shot, time: t, props, times, width: w, height: h }) => {
  const c = cardTone(usePalette());
  const metrics = ((props.metrics as Metric[]) ?? []).slice(0, 2);
  const u = Math.min(w / 1080, h / 770);
  const t0 = at(times, 0, shot.start);
  const rise = at(times, 1, t0 + 0.3);
  // Each metric's beats: where its bar moves and where its value lands.
  const slots = metrics.reduce<number[]>((a, m, i) => [...a, i === 0 ? 2 : a[i - 1] + (metrics[i - 1].two ? 2 : 1)], []);
  const beat = (i: number) => at(times, slots[i], rise + 1 + i * 1.6);
  const landed = (i: number) => (metrics[i].two ? at(times, slots[i] + 1, beat(i) + 0.8) : beat(i) + 0.18);
  // The card rises into place on the cut; its parts settle a beat after.
  const lift = move(t, t0, 0.5);
  const mx = 60 * u, my = 30 * u;
  const cw = w - mx * 2, ch = h - my * 2;
  const pad = 48 * u;
  const head = 92 * u;
  // The metric the eye should be on: the latest one to change, the others resting a little back.
  const active = metrics.reduce((a, _, i) => (t >= beat(i) - 0.1 ? i : a), -1);
  const colW = (cw - pad * 2 - 56 * u * (metrics.length - 1)) / metrics.length;

  return (
    <div
      style={{
        position: "absolute",
        left: mx,
        top: my,
        width: cw,
        height: ch,
        borderRadius: 32 * u,
        background: c.fill,
        border: `${c.weight}px solid ${c.line}`,
        boxShadow: "0 30px 60px -30px rgba(17,17,17,0.28), 0 6px 18px rgba(17,17,17,0.05)",
        boxSizing: "border-box",
        opacity: k(t, t0, 0.2),
        transform: `translateY(${lerp(40, 0, lift) * u}px)`,
        overflow: "hidden",
      }}
    >
      {/* Header: the real logo, whose numbers these are, and a quiet tag on the right. */}
      <div style={{ position: "absolute", left: pad, right: pad, top: pad * 0.8, height: head, display: "flex", alignItems: "center", gap: 18 * u }}>
        {typeof props.logo === "string" && props.logo.startsWith("data:") && <Img src={props.logo} style={{ width: 46 * u, height: 46 * u, objectFit: "contain" }} />}
        <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 38 * u, letterSpacing: "-0.02em", color: c.text, whiteSpace: "nowrap" }}>{String(props.title ?? "")}</div>
        <div style={{ flex: 1 }} />
        {typeof props.tag === "string" && (
          <div style={{ fontFamily: SANS, fontWeight: 600, fontSize: 24 * u, color: c.accent, background: c.accentFill, borderRadius: 999, padding: `${10 * u}px ${20 * u}px`, whiteSpace: "nowrap" }}>{props.tag}</div>
        )}
      </div>
      <div style={{ position: "absolute", left: pad, right: pad, top: pad * 0.8 + head + 6 * u, height: 1.5, background: c.line }} />
      {metrics.map((m, i) => (
        <Column
          key={i}
          m={m}
          t={t}
          at={beat(i)}
          land={landed(i)}
          settle={rise + i * 0.12}
          // Eased back as another metric takes the eye, and forward again once the last has landed.
          dim={active >= 0 && active !== i ? k(t, beat(active) - 0.1, 0.3) * (1 - k(t, beat(metrics.length - 1) + 1.2, 0.4)) : 0}
          left={pad + i * (colW + 56 * u)}
          top={pad * 0.8 + head + 40 * u}
          w={colW}
          h={ch - (pad * 0.8 + head + 40 * u) - 70 * u}
          u={u}
          c={c}
        />
      ))}
      <div style={{ position: "absolute", left: pad, bottom: 26 * u, fontFamily: SANS, fontWeight: 500, fontSize: 26 * u, color: c.sub, whiteSpace: "nowrap" }}>{String(props.source ?? "")}</div>
    </div>
  );
};

type Tone = ReturnType<typeof cardTone>;

const Column: React.FC<{ m: Metric; t: number; at: number; land: number; settle: number; dim: number; left: number; top: number; w: number; h: number; u: number; c: Tone }> = ({ m, t, at: when, land, settle, dim, left, top, w, h, u, c }) => {
  const up = m.after >= 1;
  const change = move(t, when, 0.75);
  const value = k(t, land, 0.45);
  const valueH = 150 * u;
  const labelH = 52 * u;
  const base = h - labelH;
  const plotTop = valueH + 24 * u;
  const plotH = base - plotTop;
  // Before sits at a height that leaves room for the After bar either way.
  const max = Math.max(1, m.after);
  const unit = (plotH * 0.94) / max;
  const beforeH = unit * k(t, settle, 0.55, "out");
  const afterH = unit * lerp(1, m.after, change) * k(t, settle + 0.08, 0.55, "out");
  const bw = Math.min(150 * u, w * 0.3);
  const gap = w * 0.1;
  const x0 = (w - bw * 2 - gap) / 2;
  const grey = "#C9CCC8";
  // The After bar crosses from grey to the accent as it moves.
  const afterFill = change > 0.02 ? mix(grey, c.accent, Math.min(1, change * 1.6)) : grey;
  const old = base - unit;
  const arrow = up ? "M0 10 L8 0 L16 10" : "M0 0 L8 10 L16 0";

  return (
    <div style={{ position: "absolute", left, top, width: w, height: h, opacity: 1 - 0.58 * dim }}>
      {/* The change, rolling up into a mask on its word. */}
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: valueH, overflow: "hidden" }}>
        <div style={{ position: "absolute", left: 0, top: lerp(valueH, 0, value), display: "flex", alignItems: "center", gap: 14 * u, opacity: value }}>
          <svg width={46 * u} height={30 * u} viewBox="-2 -2 20 14" style={{ overflow: "visible", marginTop: 8 * u }}>
            <path d={arrow} fill="none" stroke={c.accent} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 128 * u, lineHeight: 1, letterSpacing: "-0.045em", color: c.accent, whiteSpace: "nowrap" }}>{m.value}</div>
        </div>
      </div>
      <div style={{ position: "absolute", left: 0, top: valueH - 6 * u, fontFamily: SANS, fontWeight: 600, fontSize: 30 * u, color: c.text, letterSpacing: "-0.01em", whiteSpace: "nowrap" }}>{m.label}</div>
      {/* Baseline and the dashed line left at the old level once the After bar moves off it. */}
      <svg width={w} height={h} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        <line data-qc="edge" x1={0} x2={w} y1={base} y2={base} stroke={c.wire} strokeWidth={2} />
        <line x1={x0 - 14 * u} x2={x0 + bw * 2 + gap + 14 * u} y1={old} y2={old} stroke={c.sub} strokeWidth={2} strokeDasharray="7 9" opacity={k(t, when + 0.1, 0.3) * 0.8} />
      </svg>
      <Bar x={x0} w={bw} base={base} h={beforeH} fill={grey} u={u} />
      {/* What was cut away stays as a ghost outline above a bar that shrank. */}
      {!up && change > 0 && <div style={{ position: "absolute", left: x0 + bw + gap, width: bw, top: old, height: base - afterH - old, boxSizing: "border-box", border: `2.5px dashed ${c.accent}`, borderBottom: "none", borderRadius: `${14 * u}px ${14 * u}px 0 0`, opacity: change * 0.55 }} />}
      <Bar x={x0 + bw + gap} w={bw} base={base} h={afterH} fill={afterFill} u={u} />
      {(["Before", "After"] as const).map((s, i) => (
        <div key={s} style={{ position: "absolute", left: x0 + i * (bw + gap) - 30 * u, width: bw + 60 * u, top: base + 14 * u, textAlign: "center", fontFamily: SANS, fontWeight: 500, fontSize: 26 * u, color: i === 1 && change > 0.5 ? c.text : c.sub, whiteSpace: "nowrap" }}>
          {s}
        </div>
      ))}
    </div>
  );
};

const Bar: React.FC<{ x: number; w: number; base: number; h: number; fill: string; u: number }> = ({ x, w, base, h, fill, u }) =>
  h <= 0.5 ? null : <div data-qc="mark" style={{ position: "absolute", left: x, width: w, top: base - h, height: h, background: fill, borderRadius: `${14 * u}px ${14 * u}px 0 0` }} />;

// Two #rrggbb colours mixed.
const mix = (a: string, b: string, x: number) => {
  const p = (s: string) => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
  const [A, B] = [p(a), p(b)];
  return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], x))).join(",")})`;
};
