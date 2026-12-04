// branchguard: Cobalt Editorial git branch security visual for Claude Code REVIEW.md.
// Draws a crisp main branch (trusted, read by Claude) forking into a feature branch
// (ignored/blocked to prevent the agent from tampering with its own review rules).
//
// props: {
//   logo?: "logo:<name>",
//   file?: string
// }
// at: [mainReads, featureForks, tamperBlocked]
import React from "react";
import { Img } from "remotion";
import { cardTone, Icon } from "../clean/flow";
import { at, k, lerp, move, SANS, usePalette } from "../clean/kit";
import type { CustomProps } from "./index";

const MONO = '"SF Mono", "JetBrains Mono", Menlo, monospace';

export const BranchGuard: React.FC<CustomProps> = ({ shot, time: t, props, times, width: w, height: h }) => {
  const pal = usePalette();
  const dark = pal.name === "forest";
  const c = cardTone(pal);
  const u = Math.min(w / 1080, h / 760);

  const file = String(props.file ?? "REVIEW.md");
  const logo = typeof props.logo === "string" && props.logo.startsWith("data:") ? props.logo : undefined;

  const t0 = shot.start;
  const tMain = at(times, 0, t0 + 0.25);
  const tFeat = at(times, 1, tMain + 1.1);
  const tBlock = at(times, 2, tFeat + 1.0);

  const enter = move(t, t0, 0.36);
  const mainK = move(t, tMain, 0.42);
  const featK = move(t, tFeat, 0.42);
  const blockK = move(t, tBlock, 0.38);

  const mx = Math.round(54 * u);
  const cw = w - mx * 2;
  const ch = Math.min(h - Math.round(36 * u), Math.round(520 * u));
  const my = Math.max(h < 680 ? 12 : 96, Math.round((h - ch) / 2));

  const rule = dark ? "rgba(255,255,255,0.10)" : "rgba(17,18,20,0.10)";
  const innerBg = dark ? "#1A1D24" : "#F5F3EE";
  const green = dark ? "#34D399" : "#15803D";
  const greenBg = dark ? "rgba(52,211,153,0.16)" : "rgba(22,163,74,0.12)";
  const amber = dark ? "#FBBF24" : "#B45309";
  const amberBg = dark ? "rgba(251,191,36,0.16)" : "rgba(217,119,6,0.12)";

  const pad = Math.round(36 * u);
  const mainY = Math.round(188 * u);
  const featY = Math.round(376 * u);
  const forkX = Math.round(130 * u);
  const cardX = Math.round(256 * u);
  const cardW = Math.round(380 * u);
  const cardH = Math.round(126 * u);
  const readerX = cw - pad - Math.round(220 * u);
  const readerW = Math.round(220 * u);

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
      {/* Header */}
      <div
        style={{
          position: "absolute",
          left: pad,
          right: pad,
          top: Math.round(26 * u),
          height: Math.round(52 * u),
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <span
          style={{
            fontFamily: SANS,
            fontWeight: 700,
            fontSize: Math.round(30 * u),
            letterSpacing: "-0.03em",
            color: c.text,
          }}
        >
          Which branch Claude reads
        </span>
        <div
          style={{
            padding: `${Math.round(6 * u)}px ${Math.round(16 * u)}px`,
            borderRadius: 999,
            background: blockK > 0.3 ? greenBg : c.accentFill,
            color: blockK > 0.3 ? green : c.accent,
            fontFamily: MONO,
            fontWeight: 600,
            fontSize: Math.round(21 * u),
          }}
        >
          {blockK > 0.3 ? "Tamper-proof" : "Git rules"}
        </div>
      </div>

      {/* Git branch curves */}
      <svg width={cw} height={ch} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        {/* Main horizontal line */}
        <line
          x1={pad + 18 * u}
          y1={mainY}
          x2={readerX}
          y2={mainY}
          stroke={mainK > 0.2 ? c.accent : rule}
          strokeWidth={Math.round(4 * u)}
          strokeLinecap="round"
        />
        {/* Fork curve down to feature branch */}
        <path
          d={`M ${forkX} ${mainY} C ${forkX + 55 * u} ${mainY}, ${forkX + 45 * u} ${featY}, ${cardX} ${featY}`}
          fill="none"
          stroke={featK > 0.2 ? amber : rule}
          strokeWidth={Math.round(3.5 * u)}
          strokeDasharray={blockK > 0.3 ? `${Math.round(8 * u)} ${Math.round(8 * u)}` : undefined}
          opacity={lerp(0.25, 1, featK)}
        />
        {/* Origin commit dot */}
        <circle cx={pad + 18 * u} cy={mainY} r={Math.round(10 * u)} fill={c.accent} />
        <circle cx={forkX} cy={mainY} r={Math.round(8 * u)} fill={c.fill} stroke={c.accent} strokeWidth={Math.round(3 * u)} />
      </svg>

      {/* Main branch card */}
      <div
        style={{
          position: "absolute",
          left: cardX,
          top: mainY - cardH / 2,
          width: cardW,
          height: cardH,
          borderRadius: Math.round(18 * u),
          background: c.accentFill,
          border: `2px solid ${c.accent}`,
          padding: `0 ${Math.round(22 * u)}px`,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          boxSizing: "border-box",
          opacity: lerp(0.35, 1, mainK),
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: Math.round(6 * u) }}>
          <div style={{ display: "flex", alignItems: "center", gap: Math.round(8 * u) }}>
            <Icon src="lock" size={Math.round(24 * u)} color={c.accent} />
            <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: Math.round(24 * u), color: c.accent }}>main</span>
          </div>
          <span style={{ fontFamily: MONO, fontWeight: 600, fontSize: Math.round(24 * u), color: c.text }}>{file}</span>
        </div>
        <div
          style={{
            padding: `${Math.round(6 * u)}px ${Math.round(14 * u)}px`,
            borderRadius: 999,
            background: greenBg,
            color: green,
            fontFamily: SANS,
            fontWeight: 700,
            fontSize: Math.round(21 * u),
          }}
        >
          Trusted
        </div>
      </div>

      {/* Feature branch card */}
      <div
        style={{
          position: "absolute",
          left: cardX,
          top: featY - cardH / 2,
          width: cardW,
          height: cardH,
          borderRadius: Math.round(18 * u),
          background: blockK > 0.3 ? amberBg : innerBg,
          border: `1.5px solid ${blockK > 0.3 ? amber : rule}`,
          padding: `0 ${Math.round(22 * u)}px`,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          boxSizing: "border-box",
          opacity: lerp(0.25, 1, featK),
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: Math.round(6 * u) }}>
          <div style={{ display: "flex", alignItems: "center", gap: Math.round(8 * u) }}>
            <Icon src="branch" size={Math.round(24 * u)} color={blockK > 0.3 ? amber : c.sub} />
            <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: Math.round(24 * u), color: blockK > 0.3 ? amber : c.sub }}>
              feature
            </span>
          </div>
          <span
            style={{
              fontFamily: MONO,
              fontWeight: 600,
              fontSize: Math.round(24 * u),
              color: c.sub,
              textDecoration: blockK > 0.3 ? "line-through" : "none",
            }}
          >
            {file}
          </span>
        </div>
        <div
          style={{
            padding: `${Math.round(6 * u)}px ${Math.round(14 * u)}px`,
            borderRadius: 999,
            background: blockK > 0.3 ? amberBg : innerBg,
            border: `1px solid ${blockK > 0.3 ? amber : rule}`,
            color: blockK > 0.3 ? amber : c.sub,
            fontFamily: SANS,
            fontWeight: 700,
            fontSize: Math.round(21 * u),
          }}
        >
          {blockK > 0.3 ? "Ignored" : "PR diff"}
        </div>
      </div>

      {/* Claude Reader node on main */}
      <div
        style={{
          position: "absolute",
          left: readerX,
          top: mainY - cardH / 2,
          width: readerW,
          height: cardH,
          borderRadius: Math.round(18 * u),
          background: innerBg,
          border: `1.5px solid ${rule}`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: Math.round(10 * u),
          boxSizing: "border-box",
        }}
      >
        {logo ? (
          <Img src={logo} style={{ width: Math.round(40 * u), height: Math.round(40 * u), objectFit: "contain" }} />
        ) : (
          <Icon src="agent" size={Math.round(36 * u)} color={c.accent} />
        )}
        <span style={{ fontFamily: SANS, fontWeight: 700, fontSize: Math.round(24 * u), color: c.text }}>Claude</span>
      </div>
    </div>
  );
};
