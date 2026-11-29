// morph: a table that turns into its own chart (motion lab, 2026-11-27). From the Augment
// "Artifacts" reel (research/reels/pe188mn6z8q2, 0:24 to 0:28): a table lies tilted in space, a
// line sweeps it, the columns that matter light up, and their cells fly into bars. The numbers never
// leave the screen: each bar is the cell it came from, so the eye follows the data, not a cut.
//
// Every value is from the source page (`source`), copied, never rounded into something new.
//
// props: {
//   title: string, sub?: string, source: string,
//   columns: [{ label: string, unit?: string }],          // the columns that become bars, 1 to 3
//   rows: [{ logo?: "logo:<name>", name: string, sub?: string, label?: string, values: number[], accent?: true }]  // 2 or 3
//     `name` as the page sets it (mono); `label` names it in the chart's legend.
// }
// at: [card lands, rows land, line sweeps, table turns flat, cells fly into bars, the ≈ marks land]
//   Any beat left off falls back a little after the one before.
import React from "react";
import { Img } from "remotion";
import { cardTone } from "../clean/flow";
import { at, k, lerp, move, SANS, usePalette } from "../clean/kit";
import type { CustomProps } from "./index";

type Row = { logo?: string; name: string; sub?: string; label?: string; values: number[]; accent?: boolean };
type Col = { label: string; unit?: string };
const MONO = '"SF Mono", Menlo, Consolas, monospace';

export const Morph: React.FC<CustomProps> = ({ shot, time: t, props, times, width: w, height: h }) => {
  const c = cardTone(usePalette());
  const cols = ((props.columns as Col[]) ?? []).slice(0, 3);
  const rows = ((props.rows as Row[]) ?? []).slice(0, 3);
  const u = Math.min(w / 1080, h / 770);
  const b: number[] = [];
  for (let i = 0; i < 6; i++) b[i] = at(times, i, (b[i - 1] ?? shot.start - 0.6) + 0.6);
  const [tCard, tRows, tSweep, tFlat, tFly, tEq] = b;

  const mx = 60 * u, my = 52 * u;
  const cw = w - mx * 2, ch = h - my * 2;
  const pad = 44 * u;
  // The camera: tilted in space until the table turns to face us.
  const flat = move(t, tFlat, 0.8);
  const rise = move(t, tCard, 0.6);
  const fly = move(t, tFly, 0.85);
  const tilt = `perspective(${1800 * u}px) rotateX(${lerp(24, 0, flat)}deg) rotateZ(${lerp(-4, 0, flat)}deg) scale(${lerp(0.9, 1, flat)})`;

  // The table's layout, sized to fill the card's upper two thirds.
  const headY = pad + 130 * u;
  const rowY0 = headY + 70 * u;
  const rowH = 150 * u;
  const nameW = cw * 0.5;
  const colW = (cw - pad * 2 - nameW) / Math.max(1, cols.length);
  const colX = (j: number) => pad + nameW + colW * j + colW / 2;
  const cellW = Math.min(190 * u, colW * 0.86), cellH = 76 * u;
  // The chart's layout: the columns spread across the card, each a group of bars over its name.
  const base = ch - pad - 84 * u;
  const plotTop = headY + 110 * u;
  const max = Math.max(...cols.map((col, j) => (col.unit === "%" ? 100 : Math.max(...rows.map((r) => r.values[j] ?? 0)))));
  const gap = 44 * u;
  const groupX = (j: number) => pad + ((cw - pad * 2) * (j + 0.5)) / Math.max(1, cols.length);
  const bw = Math.min(130 * u, ((cw - pad * 2) / Math.max(1, cols.length) * 0.62 - gap * (rows.length - 1)) / rows.length);
  const groupW = bw * rows.length + gap * (rows.length - 1);

  const sweep = Math.min(1, Math.max(0, (t - tSweep) / 1.1));
  const sweepX = lerp(pad, cw - pad, move(t, tSweep, 1.1));
  const lit = (j: number) => k(t, tFly - 0.35 + j * 0.08, 0.25);
  const tableText = 1 - k(t, tFly + 0.1, 0.4);

  return (
    <div style={{ position: "absolute", left: mx, top: my, width: cw, height: ch, transform: `translateY(${lerp(50, 0, rise) * u}px) ${tilt}`, transformOrigin: "50% 60%", opacity: k(t, tCard, 0.25) }}>
      <div style={{ position: "absolute", inset: 0, borderRadius: 32 * u, background: c.fill, border: `${c.weight}px solid ${c.line}`, boxShadow: `0 ${lerp(60, 30, flat) * u}px ${lerp(90, 60, flat) * u}px -${30 * u}px rgba(17,17,17,${lerp(0.34, 0.24, flat)})` }} />
      <div style={{ position: "absolute", left: pad, top: pad, fontFamily: SANS, fontWeight: 700, fontSize: 42 * u, letterSpacing: "-0.02em", color: c.text, whiteSpace: "nowrap" }}>{String(props.title ?? "")}</div>
      {typeof props.sub === "string" && <div style={{ position: "absolute", left: pad, top: pad + 56 * u, fontFamily: SANS, fontWeight: 500, fontSize: 28 * u, color: c.sub, whiteSpace: "nowrap" }}>{props.sub}</div>}

      {/* Column heads: the ones that matter darken as they light. */}
      {cols.map((col, j) => (
        <div key={j} style={{ position: "absolute", left: lerp(colX(j), groupX(j), fly) - 200 * u, width: 400 * u, top: lerp(headY, base + 18 * u, fly), textAlign: "center", fontFamily: SANS, fontWeight: 600, fontSize: lerp(30, 34, fly) * u, color: lit(j) > 0.5 ? c.text : c.sub, opacity: fly < 0.5 ? 1 - fly * 2 : fly * 2 - 1, whiteSpace: "nowrap" }}>
          {col.label}
        </div>
      ))}
      <div style={{ position: "absolute", left: pad, right: pad, top: headY + 46 * u, height: 1.5, background: c.line, opacity: tableText }} />

      {rows.map((r, i) => {
        const y = rowY0 + rowH * i;
        const p = k(t, tRows + i * 0.12, 0.35);
        return (
          <React.Fragment key={i}>
            <div style={{ position: "absolute", left: pad, top: y + lerp(24, 0, p) * u, height: rowH, display: "flex", alignItems: "center", gap: 20 * u, opacity: p * tableText }}>
              {r.logo?.startsWith("data:") && <Img src={r.logo} style={{ width: 52 * u, height: 52 * u, objectFit: "contain" }} />}
              <div>
                <div style={{ fontFamily: MONO, fontWeight: 500, fontSize: 34 * u, color: c.text, whiteSpace: "nowrap" }}>{r.name}</div>
                {r.sub && <div style={{ fontFamily: SANS, fontWeight: 500, fontSize: 28 * u, color: c.sub, marginTop: 4 * u, whiteSpace: "nowrap" }}>{r.sub}</div>}
              </div>
            </div>
            {i < rows.length - 1 && <div style={{ position: "absolute", left: pad, right: pad, top: y + rowH, height: 1.5, background: c.line, opacity: p * tableText }} />}
            {cols.map((col, j) => {
              const v = r.values[j] ?? 0;
              // The cell, then the bar it becomes.
              const cx0 = colX(j) - cellW / 2, cy0 = y + (rowH - cellH) / 2;
              const bh = Math.max(6 * u, ((base - plotTop) * v) / max);
              const bx = groupX(j) - groupW / 2 + i * (bw + gap);
              const x = lerp(cx0, bx, fly), top = lerp(cy0, base - bh, fly);
              const width = lerp(cellW, bw, fly), height = lerp(cellH, bh, fly);
              const on = lit(j);
              const fill = r.accent ? c.accent : "#9EA3A0";
              return (
                <React.Fragment key={j}>
                  <div
                    data-qc={fly > 0.5 ? "mark" : undefined}
                    style={{
                      position: "absolute",
                      left: x,
                      top,
                      width,
                      height,
                      opacity: p,
                      borderRadius: lerp(16, 12, fly) * u,
                      borderBottomLeftRadius: lerp(16, 0, fly) * u,
                      borderBottomRightRadius: lerp(16, 0, fly) * u,
                      background: fly > 0.02 ? fill : on > 0 ? `rgba(47,117,80,${0.1 * on})` : "transparent",
                      boxShadow: on > 0 && fly < 0.98 ? `inset 0 0 0 ${2 * u}px rgba(47,117,80,${on * (1 - fly)})` : "none",
                    }}
                  />
                  {/* The value rides on top of its cell, then of its bar. */}
                  <div style={{ position: "absolute", left: x - 40 * u, width: width + 80 * u, top: lerp(cy0 + (cellH - 44 * u) / 2, base - bh - 54 * u, fly), textAlign: "center", fontFamily: SANS, fontWeight: 700, fontSize: lerp(38, 34, fly) * u, letterSpacing: "-0.02em", color: fly > 0.5 && r.accent ? c.accent : c.text, opacity: p, whiteSpace: "nowrap" }}>
                    {v}
                    {col.unit ?? ""}
                  </div>
                </React.Fragment>
              );
            })}
          </React.Fragment>
        );
      })}

      {/* The sweep: one bright line across the table, reading it. */}
      {sweep > 0 && sweep < 1 && <div data-qc="ambient" style={{ position: "absolute", left: sweepX, top: headY - 10 * u, width: 3 * u, height: rowH * rows.length + 80 * u, background: c.accent, boxShadow: `0 0 ${24 * u}px ${c.accent}`, opacity: Math.sin(sweep * Math.PI) }} />}

      {/* The chart's baseline and legend, once the bars stand. */}
      <svg width={cw} height={ch} style={{ position: "absolute", inset: 0, overflow: "visible", opacity: fly }}>
        <line data-qc="edge" x1={pad} x2={cw - pad} y1={base} y2={base} stroke={c.wire} strokeWidth={2} />
      </svg>
      <div style={{ position: "absolute", right: pad, top: pad + 60 * u, display: "flex", gap: 30 * u, opacity: k(t, tFly + 0.5, 0.3) }}>
        {rows.map((r, i) => (
          <div key={i} style={{ display: "flex", alignItems: "center", gap: 12 * u }}>
            <div style={{ width: 22 * u, height: 22 * u, borderRadius: 6 * u, background: r.accent ? c.accent : "#9EA3A0" }} />
            <div style={{ fontFamily: SANS, fontWeight: 600, fontSize: 26 * u, color: c.text, whiteSpace: "nowrap" }}>{r.label ?? r.name}</div>
          </div>
        ))}
      </div>
      {/* "About the same": an ≈ lands over each group. */}
      {cols.map((_, j) => {
        const p = k(t, tEq + j * 0.1, 0.3);
        return p <= 0 ? null : (
          <div key={j} style={{ position: "absolute", left: groupX(j) - 60 * u, width: 120 * u, top: plotTop - 130 * u + lerp(16, 0, p) * u, textAlign: "center", fontFamily: SANS, fontWeight: 700, fontSize: 64 * u, color: c.accent, opacity: p }}>
            ≈
          </div>
        );
      })}
      <div style={{ position: "absolute", left: pad, bottom: 22 * u, fontFamily: SANS, fontWeight: 500, fontSize: 24 * u, color: c.sub, whiteSpace: "nowrap", opacity: k(t, tFly + 0.5, 0.3) }}>{String(props.source ?? "")}</div>
    </div>
  );
};
