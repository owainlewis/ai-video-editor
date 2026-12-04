// loop: Autonomous feedback / retry loop graph (e.g. Claude Ship: Open PR -> Review <-> Fix -> Merge).
// Cycles through findings (2 findings -> 1 finding -> 0 findings) with animated packets looping
// between AI Review and Fix Agent before exiting down the emerald Merge Gate path.
//
// props: {
//   kicker?: string,
//   title?: string,
//   entry?: { title: string, sub?: string, icon?: string },
//   review?: { title: string, sub?: string, icon?: string },
//   fix?: { title: string, sub?: string, icon?: string },
//   exit?: { title: string, sub?: string, icon?: string }
// }
// at: [entry, round1Findings, round2Findings, cleanExit]
import React from "react";
import type { CustomProps } from "./index";
import { at, BezierEdge, GraphHeader, hCurve, k, MONO, move, NodeCard, type NodeState, type Pt, useGraphPalette } from "./graphkit";

type NodeSpec = { title: string; sub?: string; icon?: string };

export const Loop: React.FC<CustomProps> = ({ shot, time: t, props, times, width: w, height: h }) => {
  const gp = useGraphPalette(shot);
  const u = Math.min(w / 1920, h / 1080);

  const kicker = (props.kicker as string) ?? "FEEDBACK LOOP";
  const title = (props.title as string) ?? "Autonomous review and fix cycle";
  const entry = (props.entry as NodeSpec) ?? { title: "Open PR", sub: "Code pushed", icon: "branch" };
  const review = (props.review as NodeSpec) ?? { title: "AI Review", sub: "Code Review", icon: "agent" };
  const fix = (props.fix as NodeSpec) ?? { title: "Fix Agent", sub: "PR Steward", icon: "code" };
  const exit = (props.exit as NodeSpec) ?? { title: "Merge Gate", sub: "Ready to merge", icon: "check" };

  if (props.logo && typeof props.logo === "string" && String(props.logo).startsWith("data:")) {
    review.icon = String(props.logo);
  }

  const t0 = shot.start;
  const tEntry = at(times, 0, t0 + 0.15);
  const tRound1 = at(times, 1, tEntry + 1.0);
  const tFix1 = tRound1 + 0.85;
  const tRound2 = at(times, 2, tFix1 + 1.05);
  const tFix2 = tRound2 + 0.85;
  const tClean = at(times, 3, tFix2 + 1.05);
  const tMerge = tClean + 0.75;

  const padX = Math.round(100 * u);
  const headY = Math.round(96 * u);
  const areaTop = Math.round(256 * u);
  const areaH = h - areaTop - Math.round(108 * u);
  const cy = areaTop + areaH / 2;

  const nw = Math.round(410 * u);
  const nh = Math.round(204 * u);
  const leftX = padX;
  const midX = Math.round((w - nw) / 2);
  const rightX = w - padX - nw;

  const rowGap = Math.round(140 * u);
  const topY = Math.round(cy - nh - rowGap / 2 + 10 * u);
  const botY = Math.round(cy + rowGap / 2 + 10 * u);
  const sideY = topY;

  // Curved loop arcs between Review (top) and Fix (bottom):
  // Downward arc on the right side of the center pair; upward return arc on the left side.
  const arcSpread = Math.round(110 * u);
  const downPts: [Pt, Pt, Pt, Pt] = [
    [midX + nw * 0.72, topY + nh],
    [midX + nw * 0.72 + arcSpread, topY + nh + rowGap * 0.32],
    [midX + nw * 0.72 + arcSpread, botY - rowGap * 0.32],
    [midX + nw * 0.72, botY],
  ];
  const upPts: [Pt, Pt, Pt, Pt] = [
    [midX + nw * 0.28, botY],
    [midX + nw * 0.28 - arcSpread, botY - rowGap * 0.32],
    [midX + nw * 0.28 - arcSpread, topY + nh + rowGap * 0.32],
    [midX + nw * 0.28, topY + nh],
  ];

  const entryPts = hCurve([leftX + nw, sideY + nh / 2], [midX, topY + nh / 2]);
  const exitPts = hCurve([midX + nw, topY + nh / 2], [rightX, sideY + nh / 2]);

  const packetOn = (start: number, dur = 0.55) => (t >= start && t <= start + dur ? move(t, start, dur) : undefined);

  // Active state machine badges
  const reviewBadge =
    t < tRound1
      ? "Queued"
      : t < tRound2
        ? "2 findings"
        : t < tClean
          ? "1 finding"
          : "0 findings";
  const reviewState: NodeState =
    t < tRound1 ? "queued" : t < tClean ? "blocked" : "passed";

  const fixActive = (t >= tFix1 && t < tRound2 - 0.1) || (t >= tFix2 && t < tClean - 0.1);
  const fixState: NodeState = t < tFix1 ? "queued" : fixActive ? "running" : "passed";
  const fixBadge = t < tFix1 ? "Standby" : fixActive ? "Patching diff" : "Fixes pushed";

  const entryState: NodeState = t < tEntry ? "idle" : t < tRound1 ? "running" : "passed";
  const exitState: NodeState = t < tMerge ? "queued" : "passed";

  const roundLabel =
    t < tRound1 ? "PASS 0" : t < tRound2 ? "PASS 1 · 2 FINDINGS" : t < tClean ? "PASS 2 · 1 FINDING" : "PASS 3 · CLEAN";
  const roundColor = t >= tClean ? gp.passText : t >= tRound1 ? gp.warnText : gp.muted;
  const roundBg = t >= tClean ? gp.passBg : t >= tRound1 ? gp.warnBg : gp.cardAlt;

  const downPacket = packetOn(tRound1 + 0.3, 0.52) ?? packetOn(tRound2 + 0.3, 0.52);
  const upPacket = packetOn(tFix1 + 0.45, 0.52) ?? packetOn(tFix2 + 0.45, 0.52);

  return (
    <div style={{ position: "relative", width: w, height: h }}>
      <GraphHeader kicker={kicker} title={title} x={padX} y={headY} gp={gp} enter={k(t, t0, 0.25)} u={u} />

      {/* Live Pass Counter Pill top-right */}
      <div
        style={{
          position: "absolute",
          right: padX,
          top: headY + Math.round(28 * u),
          padding: `${Math.round(12 * u)}px ${Math.round(22 * u)}px`,
          borderRadius: 999,
          background: roundBg,
          border: `1.5px solid ${t >= tClean ? gp.passBorder : t >= tRound1 ? gp.warnBorder : gp.border}`,
          fontFamily: MONO,
          fontSize: Math.max(24, Math.round(25 * u)),
          fontWeight: 700,
          letterSpacing: "0.05em",
          color: roundColor,
          opacity: k(t, t0 + 0.1, 0.25),
        }}
      >
        {roundLabel}
      </div>

      <svg width={w} height={h} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        <BezierEdge
          pts={entryPts}
          draw={move(t, tEntry + 0.3, 0.45)}
          baseColor={gp.wire}
          color={t >= tRound1 ? gp.pass : gp.accent}
          width={Math.max(2.5, 3.2 * u)}
          packet={packetOn(tEntry + 0.4, 0.52)}
          packetColor={gp.accent}
        />

        {/* Downward findings arc: Review -> Fix */}
        <BezierEdge
          pts={downPts}
          draw={move(t, tRound1 + 0.15, 0.45)}
          baseColor={gp.wire}
          color={t >= tClean ? gp.wire : gp.warn}
          width={Math.max(2.5, 3.2 * u)}
          packet={downPacket}
          packetColor={gp.warn}
          dashed
        />

        {/* Upward return arc: Fix -> Review */}
        <BezierEdge
          pts={upPts}
          draw={move(t, tFix1 + 0.25, 0.45)}
          baseColor={gp.wire}
          color={t >= tClean ? gp.pass : gp.accent}
          width={Math.max(2.5, 3.2 * u)}
          packet={upPacket}
          packetColor={gp.accent}
        />

        {/* Exit rail: Review -> Merge Gate */}
        <BezierEdge
          pts={exitPts}
          draw={move(t, tClean + 0.1, 0.45)}
          baseColor={gp.wire}
          color={gp.pass}
          width={Math.max(2.5, 3.4 * u)}
          packet={packetOn(tClean + 0.2, 0.55)}
          packetColor={gp.pass}
        />
      </svg>

      <NodeCard
        x={leftX}
        y={sideY}
        w={nw}
        h={nh}
        title={entry.title}
        sub={entry.sub}
        icon={entry.icon}
        state={entryState}
        badge={t >= tRound1 ? "Submitted" : "Opening"}
        enter={k(t, tEntry - 0.1, 0.25)}
        pulse={Math.sin(k(t, tEntry, 0.35) * Math.PI)}
        gp={gp}
        time={t}
        u={u}
      />

      <NodeCard
        x={midX}
        y={topY}
        w={nw}
        h={nh}
        title={review.title}
        sub={review.sub}
        icon={review.icon}
        state={reviewState}
        badge={reviewBadge}
        enter={k(t, tEntry + 0.1, 0.25)}
        pulse={
          Math.sin(k(t, tRound1, 0.3) * Math.PI) +
          Math.sin(k(t, tRound2, 0.3) * Math.PI) +
          Math.sin(k(t, tClean, 0.35) * Math.PI)
        }
        gp={gp}
        time={t}
        u={u}
      />

      <NodeCard
        x={midX}
        y={botY}
        w={nw}
        h={nh}
        title={fix.title}
        sub={fix.sub}
        icon={fix.icon}
        state={fixState}
        badge={fixBadge}
        enter={k(t, tRound1 + 0.05, 0.25)}
        pulse={Math.sin(k(t, tFix1, 0.3) * Math.PI) + Math.sin(k(t, tFix2, 0.3) * Math.PI)}
        gp={gp}
        time={t}
        u={u}
      />

      <NodeCard
        x={rightX}
        y={sideY}
        w={nw}
        h={nh}
        title={exit.title}
        sub={exit.sub}
        icon={exit.icon}
        state={exitState}
        badge={t >= tMerge ? "Approved" : "Waiting"}
        enter={k(t, tEntry + 0.2, 0.25)}
        pulse={Math.sin(k(t, tMerge, 0.35) * Math.PI)}
        gp={gp}
        time={t}
        u={u}
      />
    </div>
  );
};
