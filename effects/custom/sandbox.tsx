// sandbox: Cobalt Editorial security boundary diagram showing an AI coding agent
// isolated inside a glowing cobalt sandbox wall while host Files and Network access
// snap locked cleanly outside the boundary on the spoken words.
//
// props: {
//   agentLabel?: string,
//   filesLabel?: string,
//   networkLabel?: string
// }
// at: [filesBlocked, networkBlocked]
import React from "react";
import { cardTone, Icon } from "../clean/flow";
import { at, k, lerp, move, SANS, usePalette } from "../clean/kit";
import type { CustomProps } from "./index";

const MONO = '"SF Mono", "JetBrains Mono", Menlo, monospace';

export const Sandbox: React.FC<CustomProps> = ({ shot, time: t, props, times, width: w, height: h }) => {
  const pal = usePalette();
  const dark = pal.name === "forest";
  const c = cardTone(pal);
  const u = Math.min(w / 1080, h / 760);

  const agentLabel = String(props.agentLabel ?? "Coding Agent");
  const filesLabel = String(props.filesLabel ?? "Host Files");
  const networkLabel = String(props.networkLabel ?? "Network");

  const t0 = shot.start;
  const tFiles = at(times, 0, t0 + 0.6);
  const tNet = at(times, 1, tFiles + 1.2);

  const enter = move(t, t0, 0.36);
  const filesK = move(t, tFiles, 0.38);
  const netK = move(t, tNet, 0.38);

  const mx = Math.round(54 * u);
  const cw = w - mx * 2;
  const ch = Math.min(h - Math.round(36 * u), Math.round(520 * u));
  const my = Math.max(h < 680 ? 12 : 96, Math.round((h - ch) / 2));

  const rule = dark ? "rgba(255,255,255,0.10)" : "rgba(17,18,20,0.10)";
  const innerBg = dark ? "#1A1D24" : "#F5F3EE";
  const red = dark ? "#F87171" : "#DC2626";
  const redBg = dark ? "rgba(248,113,113,0.16)" : "rgba(220,38,38,0.10)";
  const green = dark ? "#34D399" : "#15803D";
  const greenBg = dark ? "rgba(52,211,153,0.16)" : "rgba(22,163,74,0.12)";

  const pad = Math.round(36 * u);
  const leftW = Math.round((cw - pad * 2) * 0.44);
  const rightW = Math.round((cw - pad * 2) * 0.40);
  const wallX = pad + leftW + Math.round(((cw - pad * 2) - leftW - rightW) / 2);
  const rightX = cw - pad - rightW;

  const boxTop = Math.round(104 * u);
  const boxH = ch - boxTop - pad;
  const rowGap = Math.round(24 * u);
  const rowH = Math.round((boxH - rowGap) / 2);

  const wallActive = Math.max(filesK, netK);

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
          top: Math.round(28 * u),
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
          Sandbox Boundary
        </span>
        <div
          style={{
            padding: `${Math.round(7 * u)}px ${Math.round(18 * u)}px`,
            borderRadius: 999,
            background: wallActive > 0.3 ? greenBg : innerBg,
            color: wallActive > 0.3 ? green : c.sub,
            fontFamily: MONO,
            fontWeight: 600,
            fontSize: Math.round(22 * u),
          }}
        >
          {netK > 0.3 ? "Locked" : filesK > 0.3 ? "Files scoped" : "Active"}
        </div>
      </div>

      {/* Left isolated sandbox zone */}
      <div
        style={{
          position: "absolute",
          left: pad,
          top: boxTop,
          width: leftW,
          height: boxH,
          borderRadius: Math.round(22 * u),
          background: c.accentFill,
          border: `2.5px solid ${c.accent}`,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: Math.round(16 * u),
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            width: Math.round(72 * u),
            height: Math.round(72 * u),
            borderRadius: Math.round(18 * u),
            background: c.fill,
            border: `1.5px solid ${c.accent}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon src="terminal" size={Math.round(38 * u)} color={c.accent} />
        </div>
        <div
          style={{
            fontFamily: SANS,
            fontWeight: 700,
            fontSize: Math.round(28 * u),
            color: c.text,
            textAlign: "center",
          }}
        >
          {agentLabel}
        </div>
        <div
          style={{
            fontFamily: MONO,
            fontWeight: 600,
            fontSize: Math.round(21 * u),
            color: c.accent,
          }}
        >
          isolated process
        </div>
      </div>

      {/* Vertical cobalt shield line + connector lines */}
      <svg width={cw} height={ch} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        {/* Connectors from sandbox edge to right targets */}
        {[0, 1].map((idx) => {
          const cy = boxTop + idx * (rowH + rowGap) + rowH / 2;
          const locked = idx === 0 ? filesK : netK;
          const x1 = pad + leftW + 4;
          const x2 = rightX - 4;
          return (
            <g key={idx}>
              <line
                x1={x1}
                y1={cy}
                x2={x2}
                y2={cy}
                stroke={locked > 0.3 ? red : rule}
                strokeWidth={Math.round(3 * u)}
                strokeDasharray={locked > 0.3 ? `${Math.round(8 * u)} ${Math.round(8 * u)}` : undefined}
              />
              {locked > 0.25 && (
                <g transform={`translate(${wallX}, ${cy})`}>
                  <circle r={Math.round(18 * u)} fill={c.fill} stroke={red} strokeWidth={Math.round(2.5 * u)} />
                  <path
                    d={`M ${-6 * u} ${-6 * u} L ${6 * u} ${6 * u} M ${6 * u} ${-6 * u} L ${-6 * u} ${6 * u}`}
                    stroke={red}
                    strokeWidth={Math.round(3 * u)}
                    strokeLinecap="round"
                  />
                </g>
              )}
            </g>
          );
        })}
        {/* Vertical shield bar */}
        <line
          data-qc="ambient"
          x1={wallX}
          y1={boxTop}
          x2={wallX}
          y2={boxTop + boxH * Math.max(0.2, wallActive)}
          stroke={c.accent}
          strokeWidth={Math.round(3 * u)}
          strokeLinecap="round"
          opacity={0.45}
        />
      </svg>

      {/* Right protected host targets */}
      {[
        { label: filesLabel, sub: "~/.ssh · keys", icon: "folder", locked: filesK, top: boxTop },
        { label: networkLabel, sub: "outbound hosts", icon: "cloud", locked: netK, top: boxTop + rowH + rowGap },
      ].map((row) => (
        <div
          key={row.label}
          style={{
            position: "absolute",
            left: rightX,
            top: row.top,
            width: rightW,
            height: rowH,
            borderRadius: Math.round(18 * u),
            background: row.locked > 0.3 ? redBg : innerBg,
            border: `1.5px solid ${row.locked > 0.3 ? red : rule}`,
            padding: `0 ${Math.round(24 * u)}px`,
            display: "flex",
            alignItems: "center",
            gap: Math.round(16 * u),
            boxSizing: "border-box",
          }}
        >
          <Icon src={row.icon} size={Math.round(34 * u)} color={row.locked > 0.3 ? red : c.sub} />
          <div style={{ display: "flex", flexDirection: "column", gap: Math.round(4 * u) }}>
            <span
              style={{
                fontFamily: SANS,
                fontWeight: 700,
                fontSize: Math.round(26 * u),
                color: c.text,
                lineHeight: 1.08,
              }}
            >
              {row.label}
            </span>
            <span
              style={{
                fontFamily: MONO,
                fontWeight: 600,
                fontSize: Math.round(21 * u),
                color: row.locked > 0.3 ? red : c.sub,
              }}
            >
              {row.locked > 0.3 ? "Restricted" : row.sub}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
};
