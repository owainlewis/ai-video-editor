// voicesignal: minimalist Cobalt Editorial live two-way voice bridge card linking
// Browser Voice <-> Gemini Live API with deterministic animated voice waveform bars
// and bi-directional signal packets.
//
// props: {
//   logo?: "logo:<name>",
//   leftLabel?: string,
//   rightLabel?: string
// }
// at: [voiceActive, browserLive]
import React from "react";
import { Img } from "remotion";
import { cardTone, Icon } from "../clean/flow";
import { at, k, lerp, move, SANS, usePalette } from "../clean/kit";
import type { CustomProps } from "./index";

const MONO = '"SF Mono", "JetBrains Mono", Menlo, monospace';

export const VoiceSignal: React.FC<CustomProps> = ({ shot, time: t, props, times, width: w, height: h }) => {
  const pal = usePalette();
  const dark = pal.name === "forest";
  const c = cardTone(pal);
  const u = Math.min(w / 1080, h / 760);

  const leftLabel = String(props.leftLabel ?? "Browser Voice");
  const rightLabel = String(props.rightLabel ?? "Gemini Live");
  const logo = typeof props.logo === "string" && props.logo.startsWith("data:") ? props.logo : undefined;

  const t0 = shot.start;
  const tVoice = at(times, 0, t0 + 0.35);
  const tRight = at(times, 1, tVoice + 1.2);

  const enter = move(t, t0, 0.35);
  const voiceK = move(t, tVoice, 0.4);
  const rightK = move(t, tRight, 0.4);

  const mx = Math.round(54 * u);
  const cw = w - mx * 2;
  const ch = Math.min(h - Math.round(36 * u), Math.round(440 * u));
  const my = Math.max(h < 680 ? 12 : 96, Math.round((h - ch) / 2));

  const pad = Math.round(36 * u);
  const rule = dark ? "rgba(255,255,255,0.10)" : "rgba(17,18,20,0.10)";
  const innerBg = dark ? "#1A1D24" : "#F5F3EE";
  const green = dark ? "#34D399" : "#15803D";
  const greenBg = dark ? "rgba(52,211,153,0.16)" : "rgba(22,163,74,0.12)";

  const nodeW = Math.round(280 * u);
  const nodeH = Math.round(210 * u);
  const nodeY = Math.round((ch - nodeH) / 2) + Math.round(22 * u);
  const leftX = pad;
  const rightX = cw - pad - nodeW;
  const waveX1 = leftX + nodeW + Math.round(22 * u);
  const waveX2 = rightX - Math.round(22 * u);
  const waveW = waveX2 - waveX1;

  const barCount = 13;

  return (
    <div
      style={{
        position: "absolute",
        left: mx,
        top: my,
        width: cw,
        height: ch,
        borderRadius: Math.round(26 * u),
        background: c.fill,
        border: `1.5px solid ${c.line}`,
        boxShadow: dark
          ? "0 28px 64px -24px rgba(0,0,0,0.68)"
          : "0 24px 56px -22px rgba(17,18,20,0.14), 0 4px 14px rgba(17,18,20,0.05)",
        boxSizing: "border-box",
        overflow: "hidden",
        opacity: k(t, t0, 0.16),
        transform: `translateY(${lerp(20, 0, enter) * u}px)`,
      }}
    >
      {/* Top strip */}
      <div
        style={{
          position: "absolute",
          left: pad,
          right: pad,
          top: Math.round(26 * u),
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <span style={{ fontFamily: SANS, fontWeight: 700, fontSize: Math.round(28 * u), letterSpacing: "-0.025em", color: c.text }}>
          Two-Way Audio Stream
        </span>
        <div
          style={{
            padding: `${Math.round(6 * u)}px ${Math.round(16 * u)}px`,
            borderRadius: 999,
            background: greenBg,
            color: green,
            fontFamily: MONO,
            fontWeight: 600,
            fontSize: Math.round(21 * u),
          }}
        >
          WebSocket Live
        </div>
      </div>

      {/* Left Browser Voice node */}
      <div
        style={{
          position: "absolute",
          left: leftX,
          top: nodeY,
          width: nodeW,
          height: nodeH,
          borderRadius: Math.round(20 * u),
          background: innerBg,
          border: `1.5px solid ${voiceK > 0.2 ? c.accent : rule}`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: Math.round(14 * u),
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            width: Math.round(64 * u),
            height: Math.round(64 * u),
            borderRadius: Math.round(16 * u),
            background: c.fill,
            border: `1px solid ${rule}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon src="chat" size={Math.round(34 * u)} color={c.accent} />
        </div>
        <span style={{ fontFamily: SANS, fontWeight: 700, fontSize: Math.round(26 * u), color: c.text }}>{leftLabel}</span>
        <span style={{ fontFamily: MONO, fontWeight: 500, fontSize: Math.round(20 * u), color: c.sub }}>mic stream</span>
      </div>

      {/* Center live waveform */}
      <div
        data-qc="ambient"
        style={{
          position: "absolute",
          left: waveX1,
          top: nodeY,
          width: waveW,
          height: nodeH,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        {Array.from({ length: barCount }, (_, i) => {
          const mid = 1 - Math.abs(i - (barCount - 1) / 2) / ((barCount - 1) / 2);
          const wave = 0.25 + 0.75 * Math.abs(Math.sin(t * 7.2 + i * 0.65));
          const bh = Math.round((16 + 112 * (0.35 + 0.65 * mid) * wave * Math.max(0.25, voiceK)) * u);
          return (
            <div
              key={i}
              style={{
                width: Math.round(9 * u),
                height: bh,
                borderRadius: 99,
                background: i % 2 === 0 ? c.accent : green,
                opacity: 0.85,
              }}
            />
          );
        })}
      </div>

      {/* Right Gemini Live node */}
      <div
        style={{
          position: "absolute",
          left: rightX,
          top: nodeY,
          width: nodeW,
          height: nodeH,
          borderRadius: Math.round(20 * u),
          background: rightK > 0.2 ? c.accentFill : innerBg,
          border: `2px solid ${rightK > 0.2 ? c.accent : rule}`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: Math.round(14 * u),
          boxSizing: "border-box",
          opacity: lerp(0.5, 1, rightK),
        }}
      >
        <div
          style={{
            width: Math.round(64 * u),
            height: Math.round(64 * u),
            borderRadius: Math.round(16 * u),
            background: "#FFFFFF",
            border: `1px solid ${rule}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {logo ? (
            <Img src={logo} style={{ width: Math.round(38 * u), height: Math.round(38 * u), objectFit: "contain" }} />
          ) : (
            <Icon src="agent" size={Math.round(34 * u)} color={c.accent} />
          )}
        </div>
        <span style={{ fontFamily: SANS, fontWeight: 700, fontSize: Math.round(26 * u), color: c.text }}>{rightLabel}</span>
        <span style={{ fontFamily: MONO, fontWeight: 500, fontSize: Math.round(20 * u), color: c.accent }}>real-time API</span>
      </div>
    </div>
  );
};
