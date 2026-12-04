// Shared Cobalt Editorial primitives for architecture and graph motion graphics
// (`dag`, `fanout`, `loop`, `arch`). Pure deterministic functions of time, theme-aware
// across light alabaster and deep carbon stages on both 16:9 YouTube and 9:16 Reels.
import React from "react";
import { Img } from "remotion";
import type { ResolvedShot } from "../../engine/schema";
import { Icon } from "../clean/flow";
import { at, k, lerp, move } from "../clean/kit";
import { usePal } from "../soft";
import { t as themeType } from "../theme";

export { at, k, lerp, move };

export const SANS = themeType.sans;
export const SERIF = themeType.serif;
export const MONO = '"SF Mono", "JetBrains Mono", Menlo, monospace';

export type NodeState = "idle" | "queued" | "running" | "passed" | "blocked";

export type GraphPalette = {
  dark: boolean;
  ink: string;
  muted: string;
  card: string;
  cardAlt: string;
  border: string;
  wire: string;
  accent: string;
  accentBg: string;
  accentBorder: string;
  pass: string;
  passText: string;
  passBg: string;
  passBorder: string;
  warn: string;
  warnText: string;
  warnBg: string;
  warnBorder: string;
  shadow: string;
};

export function useGraphPalette(shot: ResolvedShot): GraphPalette {
  const p = usePal(shot.tone);
  const dark = shot.tone === "dark";
  return {
    dark,
    ink: p.ink,
    muted: p.muted,
    card: dark ? "#14161A" : "#FFFFFF",
    cardAlt: dark ? "#1A1D24" : "#F7F5F0",
    border: dark ? "rgba(255,255,255,0.12)" : "rgba(17,18,20,0.12)",
    wire: dark ? "rgba(255,255,255,0.22)" : "rgba(17,18,20,0.22)",
    accent: p.accent,
    accentBg: dark ? "rgba(79,126,255,0.16)" : "rgba(59,108,245,0.10)",
    accentBorder: dark ? "rgba(79,126,255,0.58)" : "rgba(59,108,245,0.55)",
    pass: dark ? "#34D399" : "#15803D",
    passText: dark ? "#6EE7B7" : "#166534",
    passBg: dark ? "rgba(52,211,153,0.14)" : "rgba(22,163,74,0.10)",
    passBorder: dark ? "rgba(52,211,153,0.48)" : "rgba(22,163,74,0.42)",
    warn: dark ? "#FBBF24" : "#B45309",
    warnText: dark ? "#FCD34D" : "#92400E",
    warnBg: dark ? "rgba(251,191,36,0.14)" : "rgba(217,119,6,0.10)",
    warnBorder: dark ? "rgba(251,191,36,0.50)" : "rgba(217,119,6,0.44)",
    shadow: dark
      ? "0 20px 44px -18px rgba(0,0,0,0.68), 0 2px 10px rgba(0,0,0,0.38)"
      : "0 18px 40px -18px rgba(17,18,20,0.12), 0 3px 10px rgba(17,18,20,0.05)",
  };
}

// Evaluate a cubic Bezier curve at parameter u in [0, 1].
export type Pt = [number, number];
export function cubicPt(p0: Pt, p1: Pt, p2: Pt, p3: Pt, u: number): Pt {
  const m = 1 - u;
  const x = m * m * m * p0[0] + 3 * m * m * u * p1[0] + 3 * m * u * u * p2[0] + u * u * u * p3[0];
  const y = m * m * m * p0[1] + 3 * m * m * u * p1[1] + 3 * m * u * u * p2[1] + u * u * u * p3[1];
  return [x, y];
}

// Horizontal S-curve between two points (x1, y1) -> (x2, y2).
export function hCurve(a: Pt, b: Pt): [Pt, Pt, Pt, Pt] {
  const dx = Math.abs(b[0] - a[0]) * 0.48;
  return [a, [a[0] + dx, a[1]], [b[0] - dx, b[1]], b];
}

// Vertical S-curve between two points (x1, y1) -> (x2, y2).
export function vCurve(a: Pt, b: Pt): [Pt, Pt, Pt, Pt] {
  const dy = Math.abs(b[1] - a[1]) * 0.48;
  return [a, [a[0], a[1] + dy], [b[0], b[1] - dy], b];
}

export function cubicD([p0, p1, p2, p3]: [Pt, Pt, Pt, Pt]): string {
  return `M ${p0[0].toFixed(1)} ${p0[1].toFixed(1)} C ${p1[0].toFixed(1)} ${p1[1].toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}, ${p3[0].toFixed(1)} ${p3[1].toFixed(1)}`;
}

// Animated Bezier edge with optional glowing travelling packet and arrowhead.
export const BezierEdge: React.FC<{
  pts: [Pt, Pt, Pt, Pt];
  draw: number;
  color: string;
  baseColor?: string;
  width?: number;
  packet?: number; // 0..1 when travelling, undefined or <0/>1 when hidden
  packetColor?: string;
  dashed?: boolean;
  head?: boolean;
}> = ({ pts, draw, color, baseColor, width = 3, packet, packetColor, dashed, head = true }) => {
  const d = cubicD(pts);
  const p = Math.max(0, Math.min(1, draw));
  const showPacket = packet !== undefined && packet >= 0 && packet <= 1;
  const [px, py] = showPacket ? cubicPt(pts[0], pts[1], pts[2], pts[3], packet) : [0, 0];
  // Tangent at end for arrowhead
  const end = pts[3];
  const prev = cubicPt(pts[0], pts[1], pts[2], pts[3], 0.94);
  const ang = Math.atan2(end[1] - prev[1], end[0] - prev[0]);
  const hl = width * 4.2;
  const a1: Pt = [end[0] - Math.cos(ang - 0.5) * hl, end[1] - Math.sin(ang - 0.5) * hl];
  const a2: Pt = [end[0] - Math.cos(ang + 0.5) * hl, end[1] - Math.sin(ang + 0.5) * hl];

  return (
    <g>
      {baseColor && (
        <path
          data-qc="ambient"
          d={d}
          fill="none"
          stroke={baseColor}
          strokeWidth={width}
          strokeLinecap="round"
          strokeDasharray={dashed ? `${width * 2.5} ${width * 2.5}` : undefined}
        />
      )}
      {p > 0 && (
        <path
          data-qc="ambient"
          d={d}
          fill="none"
          stroke={color}
          strokeWidth={width}
          strokeLinecap="round"
          pathLength={1}
          strokeDasharray={dashed ? `${width * 2.5} ${width * 2.5}` : "1 1"}
          strokeDashoffset={dashed ? 0 : 1 - p}
          opacity={dashed ? p : 1}
        />
      )}
      {head && p > 0.85 && (
        <path
          data-qc="ambient"
          d={`M ${a1[0].toFixed(1)} ${a1[1].toFixed(1)} L ${end[0].toFixed(1)} ${end[1].toFixed(1)} L ${a2[0].toFixed(1)} ${a2[1].toFixed(1)}`}
          fill="none"
          stroke={color}
          strokeWidth={width}
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity={(p - 0.85) / 0.15}
        />
      )}
      {showPacket && (
        <g data-qc="ambient">
          <circle cx={px} cy={py} r={width * 3.8} fill={packetColor ?? color} opacity={0.22} />
          <circle cx={px} cy={py} r={width * 2.0} fill={packetColor ?? color} />
        </g>
      )}
    </g>
  );
};

// Crisp status pill inside or beside a graph node.
export const StatusPill: React.FC<{
  state: NodeState;
  label?: string;
  gp: GraphPalette;
  time: number;
  size: number;
}> = ({ state, label, gp, time, size }) => {
  const text =
    label ??
    (state === "passed" ? "Passed" : state === "blocked" ? "Human gate" : state === "running" ? "Running" : "Queued");
  const fg =
    state === "passed"
      ? gp.passText
      : state === "blocked"
        ? gp.warnText
        : state === "running"
          ? gp.accent
          : gp.muted;
  const bg =
    state === "passed"
      ? gp.passBg
      : state === "blocked"
        ? gp.warnBg
        : state === "running"
          ? gp.accentBg
          : gp.cardAlt;
  const dot =
    state === "passed" ? gp.pass : state === "blocked" ? gp.warn : state === "running" ? gp.accent : gp.muted;
  const pulse = state === "running" ? 0.55 + 0.45 * Math.sin(time * 9) : 1;

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: Math.round(size * 0.36),
        padding: `${Math.round(size * 0.18)}px ${Math.round(size * 0.46)}px`,
        borderRadius: 999,
        background: bg,
        fontFamily: MONO,
        fontSize: Math.max(25, Math.round(size)),
        fontWeight: 600,
        color: fg,
        lineHeight: 1.1,
        whiteSpace: "nowrap",
      }}
    >
      <span
        data-qc="ambient"
        style={{
          width: Math.max(8, Math.round(size * 0.32)),
          height: Math.max(8, Math.round(size * 0.32)),
          borderRadius: 999,
          background: dot,
          opacity: pulse,
          flexShrink: 0,
        }}
      />
      <span>{text}</span>
    </div>
  );
};

// Reusable floating Cobalt Editorial graph node card.
export const NodeCard: React.FC<{
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  sub?: string;
  icon?: string;
  state: NodeState;
  badge?: string;
  enter: number;
  pulse?: number;
  gp: GraphPalette;
  time: number;
  u: number;
  progress?: number; // optional 0..1 bottom progress bar
}> = ({ x, y, w, h, title, sub, icon, state, badge, enter, pulse = 0, gp, time, u, progress }) => {
  const borderColor =
    state === "running"
      ? gp.accentBorder
      : state === "passed"
        ? gp.passBorder
        : state === "blocked"
          ? gp.warnBorder
          : gp.border;
  const ring =
    state === "running"
      ? `0 0 0 ${Math.max(2, Math.round(3 * u))}px ${gp.accentBg}, ${gp.shadow}`
      : state === "passed"
        ? `0 0 0 ${Math.max(2, Math.round(2 * u))}px ${gp.passBg}, ${gp.shadow}`
        : state === "blocked"
          ? `0 0 0 ${Math.max(2, Math.round(2 * u))}px ${gp.warnBg}, ${gp.shadow}`
          : gp.shadow;
  const sc = lerp(0.96, 1, enter) + pulse * 0.025;
  const titleFs = Math.max(27, Math.round(30 * u));
  const subFs = Math.max(25, Math.round(25 * u));
  const iconSz = Math.max(24, Math.round(30 * u));
  const padX = Math.round(18 * u);
  const padY = Math.round(16 * u);
  const showLogo = !!icon && (icon.startsWith("data:") || /^https?:/.test(icon));

  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width: w,
        height: h,
        borderRadius: Math.round(20 * u),
        background: gp.card,
        border: `${state === "running" ? 2 : 1.5}px solid ${borderColor}`,
        boxShadow: ring,
        boxSizing: "border-box",
        padding: `${padY}px ${padX}px`,
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        overflow: "hidden",
        opacity: enter,
        transform: `translateY(${lerp(18, 0, enter) * u}px) scale(${sc.toFixed(4)})`,
        transformOrigin: "center center",
      }}
    >
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: Math.round(12 * u) }}>
        <div style={{ display: "flex", alignItems: "center", gap: Math.round(12 * u), minWidth: 0 }}>
          {icon && (
            <div
              style={{
                width: Math.round(42 * u),
                height: Math.round(42 * u),
                borderRadius: Math.round(11 * u),
                background: showLogo && gp.dark ? "rgba(255,255,255,0.92)" : state === "running" ? gp.accentBg : gp.cardAlt,
                border: `1px solid ${showLogo && gp.dark ? "rgba(255,255,255,0.22)" : gp.border}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              {showLogo ? (
                <Img src={icon} style={{ width: iconSz * 0.82, height: iconSz * 0.82, objectFit: "contain" }} />
              ) : (
                <Icon src={icon} size={Math.round(iconSz * 0.78)} color={state === "running" ? gp.accent : gp.ink} />
              )}
            </div>
          )}
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontFamily: SANS,
                fontWeight: 700,
                fontSize: titleFs,
                letterSpacing: "-0.025em",
                lineHeight: 1.12,
                color: gp.ink,
                whiteSpace: "nowrap",
              }}
            >
              {title}
            </div>
            {sub && (
              <div
                style={{
                  fontFamily: SANS,
                  fontWeight: 500,
                  fontSize: subFs,
                  lineHeight: 1.2,
                  color: gp.muted,
                  marginTop: Math.round(4 * u),
                  whiteSpace: "nowrap",
                }}
              >
                {sub}
              </div>
            )}
          </div>
        </div>
      </div>
      {badge !== undefined && (
        <div style={{ marginTop: Math.round(6 * u) }}>
          <StatusPill state={state} label={badge} gp={gp} time={time} size={Math.max(25, Math.round(25 * u))} />
        </div>
      )}
      {progress !== undefined && (
        <div
          data-qc="ambient"
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            bottom: 0,
            height: Math.max(4, Math.round(5 * u)),
            background: gp.cardAlt,
          }}
        >
          <div
            style={{
              height: "100%",
              width: `${Math.round(Math.max(0, Math.min(1, progress)) * 100)}%`,
              background: state === "passed" ? gp.pass : state === "blocked" ? gp.warn : gp.accent,
            }}
          />
        </div>
      )}
    </div>
  );
};

// Header bar shared across the 4 graph templates.
export const GraphHeader: React.FC<{
  kicker?: string;
  title: string;
  x: number;
  y: number;
  gp: GraphPalette;
  enter: number;
  u: number;
}> = ({ kicker, title, x, y, gp, enter, u }) => (
  <div
    style={{
      position: "absolute",
      left: x,
      top: y,
      opacity: enter,
      transform: `translateY(${lerp(14, 0, enter) * u}px)`,
    }}
  >
    {kicker && (
      <div
        style={{
          fontFamily: MONO,
          fontSize: Math.max(25, Math.round(25 * u)),
          fontWeight: 600,
          letterSpacing: "0.08em",
          textTransform: "uppercase",
          color: gp.accent,
          marginBottom: Math.round(8 * u),
        }}
      >
        {kicker}
      </div>
    )}
    <div
      style={{
        fontFamily: SANS,
        fontWeight: 700,
        fontSize: Math.max(40, Math.round(50 * u)),
        letterSpacing: "-0.035em",
        lineHeight: 1.06,
        color: gp.ink,
      }}
    >
      {title}
    </div>
  </div>
);
