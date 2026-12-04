// dag: Branching workflow DAG with conditional merge gate split.
// Stages run left-to-right (Ticket -> Implement -> AI Review -> Merge Gate) with live glowing
// packets riding cubic Bezier edges, then split into two outcomes: Auto-merge (emerald pass)
// and Human review (amber tripwire).
//
// props: {
//   kicker?: string,
//   title?: string,
//   logo?: "logo:<name>",
//   stages?: [{ title: string, sub?: string, icon?: string }],  // 4 stages before split
//   pass?: { title: string, sub?: string, label?: string },
//   block?: { title: string, sub?: string, label?: string }
// }
// at: [stage0, stage1, stage2, gate, passBranch, blockBranch]
import React from "react";
import type { CustomProps } from "./index";
import { at, BezierEdge, GraphHeader, hCurve, k, move, NodeCard, type NodeState, useGraphPalette } from "./graphkit";

type StageSpec = { title: string; sub?: string; icon?: string };
type OutcomeSpec = { title: string; sub?: string; label?: string };

const DEFAULT_STAGES: StageSpec[] = [
  { title: "Linear Issue", sub: "Scoped spec", icon: "file" },
  { title: "Implement", sub: "Isolated branch", icon: "code" },
  { title: "AI Review", sub: "Second agent", icon: "agent" },
  { title: "Merge Gate", sub: "Policy + tripwire", icon: "lock" },
];

export const Dag: React.FC<CustomProps> = ({ shot, time: t, props, times, width: w, height: h }) => {
  const gp = useGraphPalette(shot);
  const u = Math.min(w / 1920, h / 1080);

  const kicker = (props.kicker as string) ?? "WORKFLOW DAG";
  const title = (props.title as string) ?? "Automated merge gate pipeline";
  const stages = ((props.stages as StageSpec[]) ?? DEFAULT_STAGES).slice(0, 4);
  if (props.logo && stages[1] && !stages[1].icon?.startsWith("data:")) {
    stages[1] = { ...stages[1], icon: String(props.logo) };
  }
  const pass = (props.pass as OutcomeSpec) ?? { title: "Auto-merge", sub: "Tests pass", label: "Low risk" };
  const block = (props.block as OutcomeSpec) ?? { title: "Human review", sub: "Auth or DB diff", label: "Tripwire" };

  const t0 = shot.start;
  const s0 = at(times, 0, t0 + 0.15);
  const s1 = at(times, 1, s0 + 1.05);
  const s2 = at(times, 2, s1 + 1.05);
  const s3 = at(times, 3, s2 + 1.05);
  const sPass = at(times, 4, s3 + 1.1);
  const sBlock = at(times, 5, sPass + 1.0);

  const padX = Math.round(104 * u);
  const headY = Math.round(96 * u);
  const areaTop = Math.round(256 * u);
  const areaH = h - areaTop - Math.round(108 * u);
  const cy = areaTop + areaH / 2;

  const cols = 5;
  const gapX = Math.round(38 * u);
  const nw = Math.round((w - padX * 2 - gapX * (cols - 1)) / cols);
  const nh = Math.round(206 * u);
  const cx = (col: number) => padX + col * (nw + gapX);

  const mainY = Math.round(cy - nh / 2);
  const splitGap = Math.round(48 * u);
  const passY = Math.round(cy - nh - splitGap / 2);
  const blockY = Math.round(cy + splitGap / 2);

  const stageTimes = [s0, s1, s2, s3];
  const stageState = (i: number): NodeState => {
    const start = stageTimes[i];
    const next = i < 3 ? stageTimes[i + 1] : sPass;
    if (t < start) return "idle";
    if (t < next) return "running";
    return "passed";
  };

  const passState: NodeState = t < sPass ? "idle" : t < sPass + 0.35 ? "running" : "passed";
  const blockState: NodeState = t < sBlock ? "idle" : t < sBlock + 0.35 ? "running" : "blocked";

  const packetOn = (start: number, dur = 0.55) => (t >= start && t <= start + dur ? move(t, start, dur) : undefined);

  return (
    <div style={{ position: "relative", width: w, height: h }}>
      <GraphHeader kicker={kicker} title={title} x={padX} y={headY} gp={gp} enter={k(t, t0, 0.25)} u={u} />

      <svg width={w} height={h} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        {[0, 1, 2].map((i) => {
          const drawAt = stageTimes[i + 1] - 0.45;
          const pts = hCurve([cx(i) + nw, mainY + nh / 2], [cx(i + 1), mainY + nh / 2]);
          const passed = t >= stageTimes[i + 1] + 0.15;
          return (
            <BezierEdge
              key={i}
              pts={pts}
              draw={move(t, drawAt, 0.45)}
              baseColor={gp.wire}
              color={passed ? gp.pass : gp.accent}
              width={Math.max(2.5, 3.2 * u)}
              packet={packetOn(drawAt + 0.05, 0.5)}
              packetColor={gp.accent}
            />
          );
        })}

        {/* Branch 1: Merge Gate -> Auto-merge */}
        <BezierEdge
          pts={hCurve([cx(3) + nw, mainY + nh * 0.36], [cx(4), passY + nh / 2])}
          draw={move(t, sPass - 0.45, 0.45)}
          baseColor={gp.wire}
          color={gp.pass}
          width={Math.max(2.5, 3.4 * u)}
          packet={packetOn(sPass - 0.38, 0.55)}
          packetColor={gp.pass}
        />

        {/* Branch 2: Merge Gate -> Human review */}
        <BezierEdge
          pts={hCurve([cx(3) + nw, mainY + nh * 0.64], [cx(4), blockY + nh / 2])}
          draw={move(t, sBlock - 0.45, 0.45)}
          baseColor={gp.wire}
          color={gp.warn}
          width={Math.max(2.5, 3.4 * u)}
          packet={packetOn(sBlock - 0.38, 0.55)}
          packetColor={gp.warn}
          dashed
        />
      </svg>

      {stages.map((st, i) => {
        const state = stageState(i);
        const start = stageTimes[i];
        const pulse = Math.sin(k(t, start, 0.35) * Math.PI);
        return (
          <NodeCard
            key={i}
            x={cx(i)}
            y={mainY}
            w={nw}
            h={nh}
            title={st.title}
            sub={st.sub}
            icon={st.icon}
            state={state}
            badge={state === "running" ? (i === 3 ? "Judging" : "Active") : state === "passed" ? "Done" : "Queued"}
            enter={k(t, start - 0.12, 0.25)}
            pulse={pulse}
            gp={gp}
            time={t}
            u={u}
          />
        );
      })}

      {/* Pass Outcome Node */}
      <NodeCard
        x={cx(4)}
        y={passY}
        w={nw}
        h={nh}
        title={pass.title}
        sub={pass.sub}
        icon="check"
        state={passState}
        badge={pass.label ?? "Low risk"}
        enter={k(t, sPass - 0.12, 0.25)}
        pulse={Math.sin(k(t, sPass, 0.35) * Math.PI)}
        gp={gp}
        time={t}
        u={u}
      />

      {/* Blocked / Human Outcome Node */}
      <NodeCard
        x={cx(4)}
        y={blockY}
        w={nw}
        h={nh}
        title={block.title}
        sub={block.sub}
        icon="user"
        state={blockState}
        badge={block.label ?? "Tripwire"}
        enter={k(t, sBlock - 0.12, 0.25)}
        pulse={Math.sin(k(t, sBlock, 0.35) * Math.PI)}
        gp={gp}
        time={t}
        u={u}
      />
    </div>
  );
};
