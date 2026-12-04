import React, { useId } from "react";
import { easeInOut } from "./motion";
import { interpolate } from "remotion";
import { usePal, type V } from "./soft";
import { look } from "./style";
import { constraintGeom } from "./cards";
import { clamp, ease, t } from "./theme";
import type { ResolvedShot } from "../engine/schema";

// Data and structure graphics, so a reel is not only text on cards. Minimal: thin lines, mono
// numbers, one accent for the thing being said, and things arrive on their spoken words.

type Props = { shot: ResolvedShot; time: number; w: number; h: number };

// An element that never arrives (at = Infinity) stays at 0.
const prog = (time: number, at: number, dur = 0.28) => (isFinite(at) ? interpolate(time, [at, at + dur], [0, 1], { ...clamp, easing: ease }) : 0);
// A value as the source wrote it, never rounded into a different number ($2.95 once showed as $3):
// as many decimals as `exact` has, up to two; money with cents always shows both digits.
const decimals = (x: number) => (Number.isInteger(x) ? 0 : Math.min(2, (String(x).split(".")[1] ?? "").length));
export const fmt = (n: number, unit = "", exact = n) => {
  const d = unit === "$" && !Number.isInteger(exact) ? 2 : decimals(exact);
  return `${unit === "$" ? "$" : ""}${n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d })}${unit && unit !== "$" ? unit : ""}`;
};

// A bar or line chart. Each point grows or draws on its word; the last (or `highlight`) point takes
// the accent and a large value label. `source` prints small under the chart: charts say where
// their numbers come from, or "Illustration" when they are only a shape.
export const ChartVisual: React.FC<Props & { v: V<"chart"> }> = ({ shot, time, w, h, v }) => {
  const c = usePal(shot.tone);
  const clipId = `chart-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const n = v.points.length;
  if (n < 2) return null;
  const times = v.times ?? v.points.map((_, i) => shot.start + 0.2 + i * 0.25);
  const hi = Math.min(n - 1, Math.max(0, v.highlight ?? n - 1));
  const max = Math.max(...v.points.map((p) => p.value)) || 1;
  const titleH = v.title ? 40 : 0;
  const foot = 58;
  const top = titleH + 70;
  const plotH = h - top - foot - 40;
  const plotW = w - 40;
  // The frame (title, axes, source) is there on the cut; only the data animates (Owain, 2026-10-24).
  const enter = 1;
  const y = (val: number) => top + plotH - (val / max) * plotH;
  const p = (i: number) => prog(time, times[i], 0.7);

  return (
    <div style={{ position: "relative", width: w, height: h, opacity: enter, filter: `blur(${(1 - enter) * 8}px)` }}>
      {v.title && (
        <div style={{ position: "absolute", left: 20, top: 0, fontFamily: t.label, fontWeight: 500, fontSize: 26, letterSpacing: 5, textTransform: "uppercase", color: c.muted }}>{v.title}</div>
      )}
      {/* Framed: a baseline and two faint guides. Bare (Ivory): only the two axes, as thin lines. */}
      {look.chart === "bare" ? (
        <>
          <div data-qc="mark" style={{ position: "absolute", left: 20, width: plotW, top: top + plotH, height: 2, background: c.ink, opacity: 0.7 }} />
          <div data-qc="mark" style={{ position: "absolute", left: 20, width: 2, top: top - 20, height: plotH + 20, background: c.ink, opacity: 0.7 }} />
        </>
      ) : (
        [0, 0.5, 1].map((g) => (
          <div key={g} style={{ position: "absolute", left: 20, width: plotW, top: top + plotH * (1 - g), height: g === 0 ? 2 : 1, background: g === 0 ? c.ink : c.line }} />
        ))
      )}
      {v.type === "bar"
        ? v.points.map((pt, i) => {
            const slot = plotW / n;
            const bw = Math.min(150, slot * 0.56);
            const x = 20 + slot * i + (slot - bw) / 2;
            const grow = p(i);
            const bh = Math.max(pt.value > 0 ? 6 : 0, (pt.value / max) * plotH * grow);
            const on = i === hi;
            return (
              <React.Fragment key={i}>
                {/* An upper bound is a dashed outline, not a filled bar: a limit, not a result. */}
                <div style={{ position: "absolute", left: x, width: bw, top: top + plotH - bh, height: bh, background: pt.bound ? "transparent" : on ? c.accent : c.ink, border: pt.bound ? `3px dashed ${on ? c.accent : c.ink}` : "none", borderBottom: "none", boxSizing: "border-box", opacity: on ? 1 : 0.85, borderRadius: "6px 6px 0 0" }} />
                <div style={{ position: "absolute", left: x - 30, width: bw + 60, top: top + plotH - bh - 66, textAlign: "center", fontFamily: t.label, fontSize: on ? 46 : 38, fontWeight: 600, color: on ? c.accentText : c.ink, opacity: grow }}>
                  {pt.bound ? "≤" : ""}
                  {fmt(Number.isInteger(pt.value) ? Math.round(pt.value * grow) : pt.value * grow, v.unit, pt.value)}
                </div>
                <div style={{ position: "absolute", left: x - 40, width: bw + 80, top: top + plotH + 16, textAlign: "center", fontFamily: t.sans, fontWeight: 700, fontSize: 30, color: c.muted }}>{pt.label}</div>
              </React.Fragment>
            );
          })
        : (() => {
            // Room on the left for the start value, which sits beside its point, clear of line and axes.
            const xs = v.points.map((_, i) => 20 + 150 + ((plotW - 180 - 260) * i) / Math.max(1, n - 1));
            const pts = v.points.map((pt, i) => `${xs[i]},${y(pt.value)}`).join(" ");
            // Bare charts draw a smooth curve through the points (Catmull-Rom as cubic Beziers).
            const P = v.points.map((pt, i) => ({ x: xs[i], y: y(pt.value) }));
            const smooth = P.map((q, i) => {
              if (i === 0) return `M${q.x} ${q.y}`;
              const a = P[i - 2] ?? P[i - 1], b = P[i - 1], d = P[i + 1] ?? q;
              return `C${b.x + (q.x - a.x) / 6} ${b.y + (q.y - a.y) / 6} ${q.x - (d.x - b.x) / 6} ${q.y - (d.y - b.y) / 6} ${q.x} ${q.y}`;
            }).join(" ");
            const draw = interpolate(time, [times[0], Math.max(times[0] + 0.1, times[n - 1] + 0.7)], [0, 1], { ...clamp, easing: ease });
            const lastOn = p(hi);
            // The head of the line: a dot that climbs with it, and a faint fill under the drawn part.
            const headX = xs[0] + (xs[n - 1] - xs[0]) * draw;
            const seg = Math.min(n - 2, Math.max(0, xs.findIndex((x, i) => i > 0 && headX <= x) - 1));
            const f = (headX - xs[seg]) / Math.max(1, xs[seg + 1] - xs[seg]);
            const headY = y(v.points[seg].value) + (y(v.points[seg + 1].value) - y(v.points[seg].value)) * f;
            const base = top + plotH;
            return (
              <>
                <svg width={w} height={h} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
                  <defs>
                    <clipPath id={clipId}><rect x={0} y={0} width={headX} height={h} /></clipPath>
                    <linearGradient id={`${clipId}-fill`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor={c.accent} stopOpacity={0.16} />
                      <stop offset="1" stopColor={c.accent} stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <path d={`${look.chart === "bare" ? smooth : `M${pts.replace(/ /g, " L")}`} L${xs[n - 1]} ${base} L${xs[0]} ${base} Z`} fill={`url(#${clipId}-fill)`} clipPath={`url(#${clipId})`} />
                  {look.chart === "bare" ? (
                    <path d={smooth} fill="none" stroke={c.accent} strokeWidth={5} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - draw} />
                  ) : (
                    <polyline points={pts} fill="none" stroke={c.accent} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - draw} />
                  )}
                  {v.points.map((pt, i) => (
                    <circle data-qc="mark" key={i} cx={xs[i]} cy={y(pt.value)} r={i === hi ? 13 : 9} fill={i === hi ? c.accent : c.card} stroke={c.accent} strokeWidth={4} opacity={p(i)} />
                  ))}
                  {draw > 0 && draw < 1 && <circle cx={headX} cy={headY} r={9} fill={c.accent} />}
                </svg>
                {/* The other points' values, small to the left of them; the highlight gets the big label. */}
                {v.points.map((pt, i) =>
                  i === hi ? null : (
                    <div key={i} style={{ position: "absolute", left: xs[i] - 160, width: 136, textAlign: "right", top: y(pt.value) - 20, fontFamily: t.label, fontWeight: 600, fontSize: 30, color: c.ink, opacity: p(i) }}>{fmt(pt.value, v.unit)}</div>
                  ),
                )}
                {v.points.map((pt, i) => (
                  <div key={i} style={{ position: "absolute", left: xs[i] - 70, width: 140, top: top + plotH + 16, textAlign: "center", fontFamily: t.label, fontWeight: 500, fontSize: 26, color: c.muted, opacity: p(i) }}>{pt.label}</div>
                ))}
                <div style={{ position: "absolute", left: xs[hi] + 30, top: y(v.points[hi].value) - 40, opacity: lastOn, filter: `blur(${(1 - lastOn) * 6}px)` }}>
                  <div style={{ fontFamily: t.label, fontWeight: 600, fontSize: 64, letterSpacing: -2, color: c.accentText, lineHeight: 1 }}>{fmt(v.points[hi].value, v.unit)}</div>
                  {v.points[hi].note && <div style={{ fontFamily: t.sans, fontWeight: 500, fontSize: 26, color: c.muted, marginTop: 8 }}>{v.points[hi].note}</div>}
                </div>
              </>
            );
          })()}
      {v.source && (
        <div style={{ position: "absolute", left: 20, bottom: 0, fontFamily: t.label, fontWeight: 500, fontSize: 22, letterSpacing: 0.5, color: c.muted, opacity: enter }}>{v.source}</div>
      )}
    </div>
  );
};

// A process as a row of numbered stages joined by a track. The track fills to each stage as it is
// named and the current stage takes the accent; unnamed stages wait as dim numbers, an open loop.
export const PipelineVisual: React.FC<Props & { v: V<"pipeline"> }> = ({ shot, time, w, h, v }) => {
  const c = usePal(shot.tone);
  const n = v.stages.length;
  // A stage with neither a label nor a word is never reached: it waits as a dim number.
  const times = (v.times ?? v.stages.map((_, i) => shot.start + 0.3 + i * 0.4)).map((x, i) => (v.stages[i].label || v.stages[i].at ? x : Infinity));
  const enter = prog(time, shot.start, 0.5);
  const reached = times.filter((x) => time >= x - 0.05).length;
  const current = reached - 1;
  if (n > 4) return <PipelineColumn {...{ shot, time, w, h, v, times, reached, current, enter }} />;
  // Labels sit under their stage, so the end stages are inset by half the widest label: nothing runs
  // off the frame (Owain, 2026-10-25, the evals card: "graphic is at the top and dead space below").
  // All labels on one line under the stages: the type steps down until they fit side by side.
  const longest = Math.max(1, ...v.stages.map((st) => (st.label ?? "").length));
  let labelSize = 38;
  const fit = (size: number) => {
    const widest = longest * size * 0.55;
    const pad = Math.max(70, widest / 2 + 20);
    return { widest, pad, step: (w - pad * 2) / Math.max(1, n - 1) };
  };
  while (labelSize > 24 && fit(labelSize).widest + 30 > fit(labelSize).step) labelSize -= 2;
  const { widest, pad, step } = fit(labelSize);
  const dot = Math.min(84, step * 0.5);
  const alternate = widest + 30 > step;
  // The whole block (title, stages, labels) is centred in the frame.
  const above = v.title ? 150 : alternate ? 92 : 0;
  const below = 26 + labelSize * 1.2;
  const cy = h / 2 + (above - below) / 2;
  // The track draws out to each stage so it arrives as the stage lands, with a dot riding its tip
  // (2026-10-25 motion lab: "flow with a traveller").
  const fill = times.reduce((acc, at, i) => (i === 0 || !isFinite(at) ? acc : acc + (isFinite(at) ? interpolate(time, [at - 0.45, at], [0, 1], { ...clamp, easing: easeInOut }) : 0)), 0);
  const travelling = fill % 1 > 0.01 && fill % 1 < 0.99;
  return (
    <div style={{ position: "relative", width: w, height: h, opacity: enter }}>
      {v.title && (
        <div style={{ position: "absolute", left: 0, right: 0, top: cy - dot / 2 - 150, textAlign: "center", fontFamily: t.label, fontWeight: 500, fontSize: 28, letterSpacing: 6, textTransform: "uppercase", color: c.muted }}>{v.title}</div>
      )}
      <div style={{ position: "absolute", left: pad, width: w - pad * 2, top: cy - 1.5, height: 3, background: c.line }} />
      <div style={{ position: "absolute", left: pad, width: step * fill, top: cy - 1.5, height: 3, background: c.ink }} />
      {travelling && <div style={{ position: "absolute", left: pad + step * fill - 9, top: cy - 9, width: 18, height: 18, borderRadius: 9, background: c.accent, boxShadow: `0 0 22px ${c.accent}` }} />}
      {v.stages.map((st, i) => {
        const x = pad + step * i;
        const on = i === current;
        const done = i < reached;
        const q = prog(time, times[i], 0.45);
        const named = !!st.label;
        return (
          <React.Fragment key={i}>
            <div
              style={{
                position: "absolute",
                left: x - dot / 2,
                top: cy - dot / 2,
                width: dot,
                height: dot,
                borderRadius: dot,
                background: on ? c.accent : done ? c.ink : c.card,
                border: `2px solid ${on ? c.accent : done ? c.ink : c.faint}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: t.label,
                fontWeight: 600,
                fontSize: dot * 0.36,
                color: on || done ? c.card : c.muted,
                scale: String(on ? 1 + 0.12 * (1 - Math.abs(q - 0.5) * 2) + 0.06 : 1),
              }}
            >
              {String(i + 1).padStart(2, "0")}
            </div>
            {named && (
              <div
                style={{
                  position: "absolute",
                  left: x - step / 2 - 20,
                  width: step + 40,
                  top: alternate && i % 2 ? cy - dot / 2 - 92 : cy + dot / 2 + 26,
                  textAlign: "center",
                  fontFamily: t.sans,
                  fontWeight: 700,
                  fontSize: Math.min(labelSize, step * 0.24),
                  lineHeight: 1.1,
                  letterSpacing: -0.6,
                  color: on ? c.ink : c.muted,
                  opacity: q,
                  filter: `blur(${(1 - q) * 6}px)`,
                  translate: `0 ${(1 - q) * (i % 2 ? -14 : 14)}px`,
                }}
              >
                {st.label}
              </div>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};

// More than four stages stack vertically: numbers on a track at the left, big labels to the right.
const PipelineColumn: React.FC<Props & { v: V<"pipeline">; times: number[]; reached: number; current: number; enter: number }> = ({ shot, time, w, h, v, times, reached, current, enter }) => {
  const c = usePal(shot.tone);
  const n = v.stages.length;
  const head = v.title ? 56 : 0;
  const gap = Math.min(150, (h - head - 20) / n);
  const dot = Math.min(76, gap * 0.62);
  const top = head + (h - head - gap * n) / 2 + gap / 2;
  const x = Math.max(40, w * 0.16);
  const fill = times.reduce((acc, at, i) => (i === 0 || !isFinite(at) ? acc : acc + prog(time, at, 0.6)), 0);
  return (
    <div style={{ position: "relative", width: w, height: h, opacity: enter }}>
      {v.title && <div style={{ position: "absolute", left: x - dot / 2, top: 0, fontFamily: t.label, fontWeight: 500, fontSize: 26, letterSpacing: 5, textTransform: "uppercase", color: c.muted }}>{v.title}</div>}
      <div style={{ position: "absolute", left: x - 1.5, top, width: 3, height: gap * (n - 1), background: c.line }} />
      <div style={{ position: "absolute", left: x - 1.5, top, width: 3, height: gap * fill, background: c.ink }} />
      {v.stages.map((st, i) => {
        const y = top + gap * i;
        const on = i === current;
        const done = i < reached;
        const q = prog(time, times[i], 0.45);
        return (
          <React.Fragment key={i}>
            <div style={{ position: "absolute", left: x - dot / 2, top: y - dot / 2, width: dot, height: dot, borderRadius: dot, background: on ? c.accent : done ? c.ink : c.card, border: `2px solid ${on ? c.accent : done ? c.ink : c.faint}`, display: "flex", alignItems: "center", justifyContent: "center", fontFamily: t.label, fontWeight: 600, fontSize: dot * 0.36, color: on || done ? c.card : c.muted }}>
              {String(i + 1).padStart(2, "0")}
            </div>
            {st.label && (
              <div style={{ position: "absolute", left: x + dot / 2 + 36, top: y, translate: `${(1 - q) * 24}px -50%`, fontFamily: t.sans, fontWeight: 700, fontSize: Math.min(58, gap * 0.42), letterSpacing: -1.2, color: on ? c.ink : c.muted, opacity: q, filter: `blur(${(1 - q) * 6}px)`, whiteSpace: "nowrap" }}>
                {st.label}
              </div>
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
};

// The theory of constraints as a picture: work flows left to right as dots through a row of
// circles. One stage is narrow, the bottleneck: dots arrive faster than it lets them through, so
// a queue piles up in front of it and only a trickle reaches the output. Stages land on their
// words; the bottleneck tightens and takes the accent on `at`. Every dot is a pure function of
// time, so frames render the same every time.
export const ConstraintVisual: React.FC<Props & { v: V<"constraint"> }> = ({ shot, time, w, h, v }) => {
  const c = usePal(shot.tone);
  const n = v.stages.length;
  const times = v.times ?? [];
  const stageT = v.stages.map((_, i) => times[i] ?? shot.start + 0.15 + i * 0.2);
  const tightT = times[n] ?? stageT[v.bottleneck] + 0.4;
  const g = constraintGeom(v, w, h);
  const { step, cy, big } = g;
  const tight = prog(time, tightT, 0.7);
  const r = (i: number) => (i === v.bottleneck ? big - (big - big * 0.42) * tight : big);
  const x = g.x;
  const bx = x(v.bottleneck);
  const flowStart = stageT[0] + 0.3;
  // Dots: evenly spaced on the line, at a calm pace (Owain, 2026-10-24: "the dots were a bit messy
  // and too fast"). Before the bottleneck tightens every dot passes; after it, one in four does and
  // the rest join the queue in front of it. A dot is hidden while it is inside a stage.
  const speed = step * 0.9;
  const every = 0.24;
  const count = Math.max(0, Math.floor((time - flowStart) / every) + 1);
  const dots: { x: number; y: number; o: number; queued: boolean }[] = [];
  let queued = 0;
  for (let k = Math.max(0, count - 160); k < count; k++) {
    const born = flowStart + k * every;
    const travelled = (time - born) * speed;
    const arrive = born + (bx - r(v.bottleneck) - x(0)) / speed;
    const blocked = arrive >= tightT && k % 4 !== 0;
    const px = x(0) + travelled;
    if (blocked && px >= bx - r(v.bottleneck) - 14) {
      // Queue: rows stack back from the bottleneck's mouth, up to the space before the last stage.
      const slot = queued++;
      const col = Math.floor(slot / g.queueRows);
      if (col >= g.queueCols) continue;
      const row = slot % g.queueRows;
      dots.push({ x: bx - r(v.bottleneck) - 18 - col * g.qx, y: cy + (row - (g.queueRows - 1) / 2) * g.qy, o: 0.9, queued: true });
      continue;
    }
    // Dots end inside the last stage.
    if (px > x(n - 1)) continue;
    if (v.stages.some((_, i) => Math.abs(px - x(i)) < r(i) - g.dot)) continue;
    dots.push({ x: px, y: cy, o: Math.min(1, (time - born) * 2), queued: false });
  }
  const enter = prog(time, shot.start, 0.5);
  return (
    <div style={{ position: "relative", width: w, height: h, opacity: enter }}>
      {v.title && <div style={{ position: "absolute", left: 0, right: 0, top: g.top - 66, textAlign: "center", fontFamily: t.label, fontWeight: 500, fontSize: 26, letterSpacing: 5, textTransform: "uppercase", color: c.muted }}>{v.title}</div>}
      <svg width={w} height={h} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        {/* The pipe between stages. */}
        <line x1={x(0)} y1={cy} x2={x(n - 1)} y2={cy} stroke={c.line} strokeWidth={2} />
        {v.stages.map((_, i) => {
          const q = prog(time, stageT[i], 0.5);
          const neck = i === v.bottleneck;
          return (
            <circle key={i} cx={x(i)} cy={cy} r={r(i) * (0.85 + 0.15 * q)} fill={c.card} stroke={neck && tight > 0.05 ? c.accent : c.ink} strokeWidth={neck ? 3 + tight * 2 : 2} opacity={q} />
          );
        })}
        {dots.map((d, i) => (
          <circle key={i} cx={d.x} cy={d.y} r={d.queued ? g.dot * 1.1 : g.dot} fill={d.queued ? c.accent : c.ink} opacity={d.o * (d.queued ? 0.85 : 0.75)} />
        ))}
      </svg>
      {v.stages.map((st, i) => {
        const q = prog(time, stageT[i], 0.5);
        const neck = i === v.bottleneck;
        return (
          <div key={i} style={{ position: "absolute", left: x(i) - step / 2, width: step, top: cy + big + 26, textAlign: "center", opacity: q, filter: `blur(${(1 - q) * 6}px)` }}>
            <div style={{ fontFamily: t.sans, fontWeight: 700, fontSize: g.label, lineHeight: 1.2, letterSpacing: -0.6, whiteSpace: "nowrap", color: neck && tight > 0.5 ? c.accentText : c.ink }}>{st.label}</div>
            {neck && <div style={{ marginTop: 8, fontFamily: t.label, fontWeight: 500, fontSize: g.note, letterSpacing: 3, whiteSpace: "nowrap", textTransform: "uppercase", color: c.muted, opacity: tight }}>{v.note ?? "bottleneck"}</div>}
          </div>
        );
      })}
    </div>
  );
};
