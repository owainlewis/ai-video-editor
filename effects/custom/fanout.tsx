// fanout: Parallel fan-out / fan-in multi-agent verification graph.
// One left hub (Pull Request / Orchestrator) fans out along smooth S-curves to 4 concurrent
// specialist workers (Claude Code, Codex, Security, Tests) with live progress bars, then
// converges into a single Verifier / Merge Ready node on the right.
//
// props: {
//   kicker?: string,
//   title?: string,
//   source?: { title: string, sub?: string, icon?: string },
//   workers?: [{ title: string, sub?: string, icon?: string }],   // 3 or 4 workers
//   sink?: { title: string, sub?: string, icon?: string }
// }
// at: [hubLands, fanOutStart, workersFinish, sinkReady]
import React from "react";
import type { CustomProps } from "./index";
import { at, BezierEdge, GraphHeader, hCurve, k, move, NodeCard, type NodeState, useGraphPalette } from "./graphkit";

type WorkerSpec = { title: string; sub?: string; icon?: string };

const DEFAULT_WORKERS: WorkerSpec[] = [
  { title: "Claude Code", sub: "Logic and diff", icon: "agent" },
  { title: "Codex", sub: "Edge cases", icon: "code" },
  { title: "Security", sub: "Auth and secrets", icon: "lock" },
  { title: "Test Suite", sub: "Unit and E2E", icon: "terminal" },
];

export const FanOut: React.FC<CustomProps> = ({ shot, time: t, props, times, width: w, height: h }) => {
  const gp = useGraphPalette(shot);
  const u = Math.min(w / 1920, h / 1080);

  const kicker = (props.kicker as string) ?? "PARALLEL AGENTS";
  const title = (props.title as string) ?? "Fan-out review and verification";
  const source = (props.source as WorkerSpec) ?? { title: "Pull Request", sub: "PR #418 opened", icon: "branch" };
  const rawWorkers = ((props.workers as WorkerSpec[]) ?? DEFAULT_WORKERS).slice(0, 4);
  const workers = rawWorkers.map((wk, i) => {
    const logoKey = `logo${i}`;
    if (props[logoKey] && typeof props[logoKey] === "string" && String(props[logoKey]).startsWith("data:")) {
      return { ...wk, icon: String(props[logoKey]) };
    }
    return wk;
  });
  const sink = (props.sink as WorkerSpec) ?? { title: "Verifier", sub: "All gates green", icon: "check" };

  const t0 = shot.start;
  const tHub = at(times, 0, t0 + 0.15);
  const tFan = at(times, 1, tHub + 0.85);
  const tFinish = at(times, 2, tFan + 2.1);
  const tSink = at(times, 3, tFinish + 0.9);

  const padX = Math.round(104 * u);
  const headY = Math.round(92 * u);
  const areaTop = Math.round(232 * u);
  const areaH = h - areaTop - Math.round(92 * u);
  const cy = areaTop + areaH / 2;

  const sideW = Math.round(380 * u);
  const midW = Math.round(500 * u);
  const gapX = Math.round((w - padX * 2 - sideW * 2 - midW) / 2);

  const leftX = padX;
  const midX = padX + sideW + gapX;
  const rightX = midX + midW + gapX;

  const sideH = Math.round(212 * u);
  const n = workers.length;
  const gapY = Math.round(20 * u);
  const rowH = Math.min(Math.round(168 * u), Math.round((areaH - gapY * (n - 1)) / n));
  const stackH = n * rowH + (n - 1) * gapY;
  const stackTop = Math.round(cy - stackH / 2);
  const rowY = (i: number) => stackTop + i * (rowH + gapY);

  // Staggered completion times so workers finish naturally like real async jobs.
  const finishOffsets = [-0.45, -0.1, -0.28, 0.08];
  const workerDone = (i: number) => tFinish + (finishOffsets[i] ?? 0);
  const workerStart = (i: number) => tFan + 0.12 + i * 0.09;

  const passedCount = workers.filter((_, i) => t >= workerDone(i)).length;
  const hubState: NodeState = t < tHub ? "idle" : t < tFan + 0.3 ? "running" : "passed";
  const sinkState: NodeState = t < tSink - 0.1 ? "idle" : t < tSink + 0.4 ? "running" : "passed";

  const packetOn = (start: number, dur = 0.55) => (t >= start && t <= start + dur ? move(t, start, dur) : undefined);

  return (
    <div style={{ position: "relative", width: w, height: h }}>
      <GraphHeader kicker={kicker} title={title} x={padX} y={headY} gp={gp} enter={k(t, t0, 0.25)} u={u} />

      <svg width={w} height={h} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        {workers.map((_, i) => {
          const wy = rowY(i) + rowH / 2;
          const outPts = hCurve([leftX + sideW, cy], [midX, wy]);
          const inPts = hCurve([midX + midW, wy], [rightX, cy]);
          const wDone = workerDone(i);
          return (
            <React.Fragment key={i}>
              <BezierEdge
                pts={outPts}
                draw={move(t, tFan + i * 0.05, 0.45)}
                baseColor={gp.wire}
                color={t >= wDone ? gp.pass : gp.accent}
                width={Math.max(2.5, 3.0 * u)}
                packet={packetOn(tFan + 0.06 + i * 0.06, 0.55)}
                packetColor={gp.accent}
              />
              <BezierEdge
                pts={inPts}
                draw={move(t, wDone, 0.45)}
                baseColor={gp.wire}
                color={gp.pass}
                width={Math.max(2.5, 3.0 * u)}
                packet={packetOn(wDone + 0.05, 0.55)}
                packetColor={gp.pass}
              />
            </React.Fragment>
          );
        })}
      </svg>

      {/* Left Hub */}
      <NodeCard
        x={leftX}
        y={Math.round(cy - sideH / 2)}
        w={sideW}
        h={sideH}
        title={source.title}
        sub={source.sub}
        icon={source.icon}
        state={hubState}
        badge={t >= tFan ? "Dispatched" : "Ready"}
        enter={k(t, tHub - 0.1, 0.25)}
        pulse={Math.sin(k(t, tHub, 0.35) * Math.PI)}
        gp={gp}
        time={t}
        u={u}
      />

      {/* Middle Parallel Workers */}
      {workers.map((wk, i) => {
        const ws = workerStart(i);
        const wd = workerDone(i);
        const prog = t < ws ? 0 : t >= wd ? 1 : move(t, ws, Math.max(0.4, wd - ws));
        const st: NodeState = t < ws ? "queued" : t < wd ? "running" : "passed";
        return (
          <NodeCard
            key={i}
            x={midX}
            y={rowY(i)}
            w={midW}
            h={rowH}
            title={wk.title}
            sub={wk.sub}
            icon={wk.icon}
            state={st}
            badge={st === "passed" ? "Passed" : st === "running" ? "Checking" : "Queued"}
            enter={k(t, tFan - 0.15 + i * 0.06, 0.25)}
            pulse={Math.sin(k(t, wd, 0.3) * Math.PI)}
            gp={gp}
            time={t}
            u={u}
            progress={prog}
          />
        );
      })}

      {/* Right Verifier Sink */}
      <NodeCard
        x={rightX}
        y={Math.round(cy - sideH / 2)}
        w={sideW}
        h={sideH}
        title={sink.title}
        sub={sink.sub}
        icon={sink.icon}
        state={sinkState}
        badge={`${passedCount}/${n} passed`}
        enter={k(t, tFan + 0.1, 0.25)}
        pulse={Math.sin(k(t, tSink, 0.35) * Math.PI)}
        gp={gp}
        time={t}
        u={u}
      />
    </div>
  );
};
