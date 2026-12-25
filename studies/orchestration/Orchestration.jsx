import React from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import score from "./score.json";

const ink = "#191b1d";
const paper = "#f7f4ed";

function Mark({ paths, search }) {
  return (
    <g
      fill="none"
      stroke="white"
      strokeWidth={0.15}
      strokeLinecap="round"
      strokeLinejoin="round"
      transform="scale(48 -48)"
    >
      {search && <circle cx="-.12" cy=".12" r=".45" />}
      {paths.map((p, i) => (
        <polyline key={i} points={p.join(" ")} />
      ))}
    </g>
  );
}

export function Orchestration() {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const time = frame / fps;
  const tween = (at, duration, easing = Easing.bezier(0.65, 0, 0.2, 1)) =>
    interpolate(time, [at, at + duration], [0, 1], {
      easing,
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
    });
  const spread = tween(0.42, 1.5);
  const finish = tween(5.85, 1.6);
  const zoom = 1 + 1.42 * (1 - spread + finish);
  const makeKey = (end) => {
    const size = end ? tween(5.2, 0.55) : 1 - 0.14 * (tween(0.38, 0.19) - tween(0.57, 0.27));
    return (
      <g transform={`translate(640 ${end ? 599 : 121}) scale(${size})`}>
        <rect x="-69" y="-60" width="138" height="120" rx="29" fill={ink} />
        <Mark paths={end ? score.check : score.icons} />
        {end &&
          score.colors.map((c, i) => <rect key={c} fill={c} x={-34 + 14 * i} y={41} width={12} height={4} />)}
      </g>
    );
  };
  return (
    <svg width="1280" height="720" style={{ background: paper, fontFamily: "Helvetica Neue,Arial,sans-serif" }}>
      <defs>
        <pattern id="dots" width={22} height={22} patternUnits="userSpaceOnUse">
          <circle cx={11} cy={11} r={1.15} fill="#aba79b" opacity=".55" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#dots)" />
      <g transform={`translate(640 360) scale(${zoom}) translate(-640 ${-121 - 239 * (spread + finish)})`}>
        {score.roles.map((role, i) => {
          const x = 640 + (i - 2) * 228;
          const color = score.colors[i];
          const grow = tween(1.39 + 0.096 * i, 0.6, Easing.out(Easing.back(1.14)));
          const work = interpolate(time, [2.45 + i * 0.12, 4.44 + i * 0.12], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          });
          const force = Math.sin(work * Math.PI * 3) ** 2;
          const start = 640 + (i - 2) * 19;
          const inbound = `M ${start} 156 C${start} 251 ${x} 185 ${x} 335`;
          const outbound = `M ${x} 374 C${x} 553 ${start} 477 ${start} 571`;
          return (
            <g key={role}>
              {[inbound, outbound].map((path, j) => {
                const p = tween(j ? 4.48 + i * 0.085 : 0.85 + i * 0.086, 0.79);
                if (p <= 0) return null;
                return (
                  <g key={j} fill="none" stroke={color} strokeLinecap="round">
                    <path d={path} strokeWidth={4} pathLength="1" strokeDasharray={`${p} 1`} />
                    <path d={path} strokeWidth={12} pathLength="1" strokeDasharray={`0 ${p} .012 1`} />
                  </g>
                );
              })}
              <g transform={`translate(${x} 351) scale(${grow})`}>
                <circle r={84} fill={paper} />
                <circle r={77} stroke={color} strokeWidth={1.6} fill="none" opacity=".4" />
                <circle
                  r={77}
                  fill="none"
                  stroke={color}
                  strokeWidth={5}
                  transform="rotate(-90)"
                  pathLength="1"
                  strokeDasharray={`${work} 1`}
                />
                <g transform={`scale(${1 - 0.08 * force})`}>
                  <circle r={65} fill={color} />
                  <Mark paths={score.agents[i]} search={i === 0} />
                </g>
                <g opacity={1 - tween(5.8, 0.35)}>
                  <rect x="-68" y="89" width="136" height="39" fill={paper} />
                  <text y="117" fill={ink} fontSize="28" fontWeight="550" letterSpacing="-1" textAnchor="middle">
                    {role}
                  </text>
                </g>
              </g>
            </g>
          );
        })}
        {makeKey(false)}
        {makeKey(true)}
      </g>
    </svg>
  );
}
