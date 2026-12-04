// arch: 3-tier system architecture topology with travelling camera.
// Renders three labeled horizontal architectural tiers (01 Triggers -> 02 Orchestration ->
// 03 Execution and Output). The camera starts framed close on Tier 1 as a live request fires,
// travels smoothly down to Tier 2 (Machinist Router + Merge Policy), glides to Tier 3
// (Worktree -> Claude Code -> Staging), then pulls back to wide view showing the whole system.
//
// props: {
//   kicker?: string,
//   title?: string,
//   logo?: "logo:<name>",
//   camera?: "travel" | "still"
// }
// at: [tier1Active, tier2Active, tier3Active, widePullback]
import React from "react";
import type { CustomProps } from "./index";
import { at, BezierEdge, GraphHeader, k, lerp, MONO, move, NodeCard, type NodeState, useGraphPalette, vCurve } from "./graphkit";

export const Arch: React.FC<CustomProps> = ({ shot, time: t, props, times, width: w, height: h }) => {
  const gp = useGraphPalette(shot);
  const u = Math.min(w / 1920, h / 1080);

  const kicker = (props.kicker as string) ?? "SYSTEM ARCHITECTURE";
  const title = (props.title as string) ?? "Agentic software factory";
  const travel = (props.camera as string) !== "still";
  const claudeIcon = props.logo && typeof props.logo === "string" && String(props.logo).startsWith("data:") ? String(props.logo) : "agent";

  const t0 = shot.start;
  const t1 = at(times, 0, t0 + 0.15);
  const t2 = at(times, 1, t1 + 1.45);
  const t3 = at(times, 2, t2 + 1.45);
  const tWide = at(times, 3, Math.max(t3 + 1.35, shot.end - 1.8));

  const padX = Math.round(128 * u);
  const headY = Math.round(78 * u);

  // 3 horizontal tier bands inside the safe area
  const tierW = w - padX * 2;
  const tierH = Math.round(218 * u);
  const tierGap = Math.round(40 * u);
  const tierY = (i: number) => Math.round(214 * u) + i * (tierH + tierGap);

  const nodeH = Math.round(138 * u);
  const nodePadTop = Math.round(58 * u);
  const nw3 = Math.round((tierW - Math.round(130 * u)) / 3);
  const gap3 = Math.round(32 * u);
  const tier3X = (col: number) => padX + Math.round(33 * u) + col * (nw3 + gap3);

  const nw2 = Math.round((tierW - Math.round(120 * u)) / 2);
  const tier2X = (col: number) => padX + Math.round(36 * u) + col * (nw2 + Math.round(48 * u));

  const t1Nodes = [
    { title: "Linear", sub: "Label trigger", icon: "file" },
    { title: "GitHub PR", sub: "Webhook event", icon: "branch" },
    { title: "Schedule", sub: "Nightly audit", icon: "gear" },
  ];
  const t2Nodes = [
    { title: "Machinist Router", sub: "Queue and throttle", icon: "server" },
    { title: "Merge Policy", sub: "LLM + tripwire rules", icon: "lock" },
  ];
  const t3Nodes = [
    { title: "Git Worktree", sub: "Isolated sandbox", icon: "folder" },
    { title: "Claude Code", sub: "Implement + review", icon: claudeIcon },
    { title: "Staging Env", sub: "Pre-prod runtime", icon: "cloud" },
  ];

  // Subtle breathing camera glide that stays inside safe area, paired with per-tier spotlight focus.
  const k12 = move(t, t2 - 0.2, 0.55);
  const k23 = move(t, t3 - 0.2, 0.55);
  const kWide = move(t, tWide, 0.65);

  const panY = travel
    ? lerp(lerp(lerp(12 * u, 0, k12), -12 * u, k23), 0, kWide)
    : 0;
  const camZoom = travel ? lerp(1.03, 1.0, kWide) : 1.0;

  const tierFocus = (idx: number) => {
    if (!travel) return 1;
    const is0 = idx === 0 ? 1 - k12 : 0;
    const is1 = idx === 1 ? k12 * (1 - k23) : 0;
    const is2 = idx === 2 ? k23 : 0;
    const focused = Math.max(is0, is1, is2);
    return lerp(lerp(0.45, 1, focused), 1, kWide);
  };

  const packetOn = (start: number, dur = 0.6) => (t >= start && t <= start + dur ? move(t, start, dur) : undefined);

  const tier1Active = t >= t1;
  const tier2Active = t >= t2;
  const tier3Active = t >= t3;

  const stateFor = (active: boolean, done: boolean, lit = true): NodeState => {
    if (!lit) return "queued";
    if (!active) return "queued";
    if (done) return "passed";
    return "running";
  };

  const tierLabels = ["01  TRIGGERS", "02  ORCHESTRATION", "03  EXECUTION & OUTPUT"];

  return (
    <div style={{ position: "relative", width: w, height: h, overflow: "visible" }}>
      <GraphHeader kicker={kicker} title={title} x={padX} y={headY} gp={gp} enter={k(t, t0, 0.25)} u={u} />
      <div
        style={{
          position: "absolute",
          inset: 0,
          transform: `translate(0px, ${panY.toFixed(1)}px) scale(${camZoom.toFixed(4)})`,
          transformOrigin: "50% 58%",
        }}
      >

        {/* Subtle Tier Group Containers */}
        {[0, 1, 2].map((idx) => {
          const lit = idx === 0 ? tier1Active : idx === 1 ? tier2Active : tier3Active;
          return (
            <div
              key={idx}
              style={{
                position: "absolute",
                left: padX,
                top: tierY(idx),
                width: tierW,
                height: tierH,
                borderRadius: Math.round(24 * u),
                background: gp.dark ? "rgba(255,255,255,0.028)" : "rgba(17,18,20,0.022)",
                border: `1.5px solid ${lit ? gp.accentBorder : gp.border}`,
                boxSizing: "border-box",
                padding: `${Math.round(14 * u)}px ${Math.round(28 * u)}px`,
                opacity: k(t, t0 + idx * 0.08, 0.25) * tierFocus(idx),
              }}
            >
              <div
                style={{
                  fontFamily: MONO,
                  fontSize: Math.max(25, Math.round(25 * u)),
                  fontWeight: 700,
                  letterSpacing: "0.08em",
                  color: lit ? gp.accent : gp.muted,
                }}
              >
                {tierLabels[idx]}
              </div>
            </div>
          );
        })}

        {/* Vertical Inter-tier Connectors */}
        <svg width={w} height={h} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
          {/* Linear -> Machinist Router */}
          <BezierEdge
            pts={vCurve([tier3X(0) + nw3 / 2, tierY(0) + nodePadTop + nodeH], [tier2X(0) + nw2 / 2, tierY(1) + nodePadTop])}
            draw={move(t, t2 - 0.35, 0.45)}
            baseColor={gp.wire}
            color={tier3Active ? gp.pass : gp.accent}
            width={Math.max(2.5, 3.2 * u)}
            packet={packetOn(t2 - 0.28, 0.55) ?? packetOn(tWide + 0.35, 0.6)}
            packetColor={gp.accent}
          />
          {/* GitHub PR -> Merge Policy */}
          <BezierEdge
            pts={vCurve([tier3X(1) + nw3 / 2, tierY(0) + nodePadTop + nodeH], [tier2X(1) + nw2 / 2, tierY(1) + nodePadTop])}
            draw={move(t, t2 - 0.2, 0.45)}
            baseColor={gp.wire}
            color={tier3Active ? gp.pass : gp.accent}
            width={Math.max(2.5, 3.0 * u)}
            packet={packetOn(t2 - 0.12, 0.55)}
            packetColor={gp.accent}
          />
          {/* Machinist Router -> Git Worktree */}
          <BezierEdge
            pts={vCurve([tier2X(0) + nw2 * 0.44, tierY(1) + nodePadTop + nodeH], [tier3X(0) + nw3 * 0.82, tierY(2) + nodePadTop])}
            draw={move(t, t3 - 0.35, 0.45)}
            baseColor={gp.wire}
            color={t >= tWide ? gp.pass : gp.accent}
            width={Math.max(2.5, 3.2 * u)}
            packet={packetOn(t3 - 0.28, 0.55) ?? packetOn(tWide + 0.85, 0.6)}
            packetColor={gp.accent}
          />
          {/* Machinist Router -> Claude Code */}
          <BezierEdge
            pts={vCurve([tier2X(0) + nw2 * 0.68, tierY(1) + nodePadTop + nodeH], [tier3X(1) + nw3 / 2, tierY(2) + nodePadTop])}
            draw={move(t, t3 - 0.25, 0.45)}
            baseColor={gp.wire}
            color={t >= tWide ? gp.pass : gp.accent}
            width={Math.max(2.5, 3.2 * u)}
            packet={packetOn(t3 - 0.18, 0.55)}
            packetColor={gp.accent}
          />
          {/* Merge Policy -> Staging Env */}
          <BezierEdge
            pts={vCurve([tier2X(1) + nw2 * 0.65, tierY(1) + nodePadTop + nodeH], [tier3X(2) + nw3 / 2, tierY(2) + nodePadTop])}
            draw={move(t, t3 - 0.15, 0.45)}
            baseColor={gp.wire}
            color={gp.pass}
            width={Math.max(2.5, 3.2 * u)}
            packet={packetOn(t3 - 0.08, 0.55) ?? packetOn(tWide + 1.15, 0.6)}
            packetColor={gp.pass}
          />
        </svg>

        {/* Tier 1 Nodes */}
        {t1Nodes.map((n, i) => (
          <NodeCard
            key={`t1-${i}`}
            x={tier3X(i)}
            y={tierY(0) + nodePadTop}
            w={nw3}
            h={nodeH}
            title={n.title}
            sub={n.sub}
            icon={n.icon}
            state={stateFor(tier1Active, tier2Active, i < 2)}
            enter={k(t, t1 - 0.1 + i * 0.06, 0.22) * tierFocus(0)}
            pulse={i === 0 ? Math.sin(k(t, t1, 0.35) * Math.PI) : 0}
            gp={gp}
            time={t}
            u={u}
          />
        ))}

        {/* Tier 2 Nodes */}
        {t2Nodes.map((n, i) => (
          <NodeCard
            key={`t2-${i}`}
            x={tier2X(i)}
            y={tierY(1) + nodePadTop}
            w={nw2}
            h={nodeH}
            title={n.title}
            sub={n.sub}
            icon={n.icon}
            state={stateFor(tier2Active, tier3Active, true)}
            enter={k(t, t1 + 0.1 + i * 0.08, 0.22) * tierFocus(1)}
            pulse={Math.sin(k(t, t2 + i * 0.1, 0.35) * Math.PI)}
            gp={gp}
            time={t}
            u={u}
          />
        ))}

        {/* Tier 3 Nodes */}
        {t3Nodes.map((n, i) => (
          <NodeCard
            key={`t3-${i}`}
            x={tier3X(i)}
            y={tierY(2) + nodePadTop}
            w={nw3}
            h={nodeH}
            title={n.title}
            sub={n.sub}
            icon={n.icon}
            state={stateFor(tier3Active, t >= tWide, true)}
            enter={k(t, t2 + 0.05 + i * 0.06, 0.22) * tierFocus(2)}
            pulse={Math.sin(k(t, t3 + i * 0.12, 0.35) * Math.PI)}
            gp={gp}
            time={t}
            u={u}
          />
        ))}
      </div>
    </div>
  );
};
