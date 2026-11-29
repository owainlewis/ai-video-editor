// hero: the one number said, as the biggest thing on screen (motion lab, 2026-11-27). From the AIS
// reels (research/reels/6ilurjqpyptf, 0:01): the number lands huge on its word and holds. Each
// character rolls up into a mask, a beat behind the last, so it reads as one confident move; it never
// counts through numbers nobody said. Under it, optional meters make the number concrete: rows of
// ticks that fill left to right (24/7 as 24 hours and 7 days, "three agents" as three).
//
// props: { value: string, label?: string, meters?: [{ n: number, label: string }] }   // up to two meters
// at: [the number lands]. The meters sit faint from the cut and fill just after the number.
import React from "react";
import { cardTone } from "../clean/flow";
import { at, k, lerp, SANS, usePalette } from "../clean/kit";
import type { CustomProps } from "./index";

type Meter = { n: number; label: string };

export const Hero: React.FC<CustomProps> = ({ shot, time: t, props, times, width: w, height: h }) => {
  const c = cardTone(usePalette());
  const u = Math.min(w / 1080, h / 770);
  const t0 = at(times, 0, shot.start + 0.3);
  const value = String(props.value ?? "");
  const meters = ((props.meters as Meter[]) ?? []).slice(0, 2);
  const size = Math.min(330 * u, (w - 160 * u) / Math.max(1, value.length * 0.6));
  const meterH = meters.length ? 70 * u + meters.length * 92 * u : 0;
  const top = (h - size * 0.9 - meterH) / 2;
  // The slow push that keeps the frame alive while it holds.
  const push = lerp(1, 1.035, Math.min(1, Math.max(0, (t - shot.start) / Math.max(1, shot.end - shot.start))));

  return (
    <div style={{ position: "absolute", inset: 0, transform: `scale(${push})`, transformOrigin: "50% 50%" }}>
      {/* One group: the characters roll separately but read as one number. */}
      <div data-qc-group style={{ position: "absolute", left: 0, right: 0, top: top - size * 0.12, height: size * 1.04, paddingTop: size * 0.12, boxSizing: "border-box", overflow: "hidden", display: "flex", justifyContent: "center" }}>
        {[...value].map((ch, i) => {
          const p = k(t, t0 + i * 0.035, 0.38);
          return (
            <span key={i} style={{ display: "inline-block", fontFamily: SANS, fontWeight: 700, fontSize: size, lineHeight: 0.92, letterSpacing: "-0.06em", color: c.text, transform: `translateY(${lerp(size, 0, p)}px)`, filter: p < 0.98 ? `blur(${lerp(10, 0, p) * u}px)` : undefined }}>
              {ch}
            </span>
          );
        })}
      </div>
      {typeof props.label === "string" && <div style={{ position: "absolute", left: 0, right: 0, top: top + size * 0.95, textAlign: "center", fontFamily: SANS, fontWeight: 600, fontSize: 40 * u, color: c.sub, opacity: k(t, t0 + 0.3, 0.3) }}>{props.label}</div>}
      {meters.map((m, j) => {
        const y = top + size * 0.92 + 70 * u + j * 92 * u;
        const rowW = Math.min(w - 200 * u, 820 * u);
        const gap = m.n > 12 ? 8 * u : 16 * u;
        const tw = (rowW - gap * (m.n - 1)) / m.n;
        const start = t0 + 0.15 + j * 0.18;
        // Fill left to right over a fixed time, however many ticks.
        const fill = (i: number) => k(t, start + (i / Math.max(1, m.n)) * 0.35, 0.1);
        return (
          <React.Fragment key={j}>
            <div style={{ position: "absolute", left: (w - rowW) / 2, top: y, width: rowW, height: 34 * u, display: "flex", gap }}>
              {Array.from({ length: m.n }, (_, i) => (
                <div key={i} data-qc="mark" style={{ width: tw, height: "100%", borderRadius: Math.min(8 * u, tw / 2), background: c.accent, opacity: 0.14 + 0.86 * fill(i) }} />
              ))}
            </div>
            <div style={{ position: "absolute", left: (w - rowW) / 2, width: rowW, top: y + 42 * u, display: "flex", justifyContent: "space-between", fontFamily: SANS, fontWeight: 600, fontSize: 26 * u, color: c.sub }}>
              <span style={{ color: fill(m.n - 1) > 0.5 ? c.text : c.sub }}>
                {m.n} {m.label}
              </span>
            </div>
          </React.Fragment>
        );
      })}
    </div>
  );
};
