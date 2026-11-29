// t3app: T3 Code, the open-source control plane for coding agents, as its own app draws a thread that
// fans work out to several agents (motion lab, 2026-11-27). Built from the real app screenshot on
// t3.codes (projects/lab-t3/assets/app/.source.webp, 2880 px): the dark window, the breadcrumb, your
// message in a grey bubble, the "N subagents / N working" row with the agents' marks stacked, the
// assistant's line, and the Lineage card listing each running agent with its mark, its task and a
// timer. Colours sampled from the screenshot. Everything is live vector and text: nothing scaled up.
//
// The content is the plan's, neutral sample work, never invented results: agents start and run.
//
// props: { title: string, prompt: string, agents: [{ logo: "logo:<name>", name: string, task: string, invert?: true }] }
//   `name` is how the assistant's line names the agent; `invert` draws a black mark white (OpenAI).
// at: [your message lands (the window is already in on the cut), one beat per agent (its mark, its row, its name in the line), the card lifts,
//   then optionally one beat per agent that finishes, in order: its dot turns to a tick, its timer stops].
import React from "react";
import { Img } from "remotion";
import { at, k, lerp, move } from "../clean/kit";
import { enter, MONO, SANS } from "../apps/kit";
import type { CustomProps } from "./index";

type Agent = { logo: string; name: string; task: string; invert?: boolean };

// Sampled from the app screenshot.
const T = { bg: "#000000", edge: "#262626", bubble: "#1F1F1F", text: "#EDEDED", sub: "#8E8E8E", faint: "#5C5C5C", blue: "#3B82F6", card: "#0A0A0A", cardEdge: "#2A2A2A", rule: "#1A1A1A", green: "#22C55E" };

const Mark: React.FC<{ a: Agent; size: number }> = ({ a, size }) => (
  <Img src={a.logo} style={{ width: size, height: size, objectFit: "contain", filter: a.invert ? "invert(1)" : undefined }} />
);

export const T3App: React.FC<CustomProps> = ({ shot, time: t, props, times, width: w, height: h }) => {
  const agents = ((props.agents as Agent[]) ?? []).slice(0, 4);
  const u = Math.min(w / 1080, h / 770);
  const t0 = at(times, 0, shot.start);
  const when = agents.map((_, i) => at(times, i + 1, t0 + 0.8 + i * 0.7));
  const liftT = at(times, agents.length + 1, -1);
  const on = when.map((x) => k(t, x, 0.3));
  const doneT = agents.map((_, i) => at(times, agents.length + 2 + i, Infinity));
  const done = doneT.map((x) => (isFinite(x) ? k(t, x, 0.25) : 0));
  const n = on.filter((p) => p > 0.5).length - done.filter((p) => p > 0.5).length;

  const winW = w - 120 * u;
  // The panel starts at the frame's top: keep the window's header under the safe line (y 96).
  const winTop = Math.max(35 * u, 76);
  const winH = h - winTop - 35 * u;
  const pad = 44 * u;
  const body = 32 * u;
  const lift = liftT > 0 ? move(t, liftT, 0.5) : 0;
  const secs = (from: number, base: number, stop = Infinity) => `${Math.max(0, Math.floor(Math.min(t, stop) - from)) + base}s`;

  // The assistant's line names each agent as it starts: "Okay, opening Codex, Claude Code and OpenCode."
  const named = agents.filter((_, i) => on[i] > 0.5).map((a) => a.name);
  const list = named.length <= 1 ? named.join("") : `${named.slice(0, -1).join(", ")} and ${named[named.length - 1]}`;

  return (
    <div style={{ position: "absolute", inset: 0, paddingTop: winTop, display: "flex", alignItems: "flex-start", justifyContent: "center" }}>
      <div style={{ width: winW, height: winH, borderRadius: 26 * u, overflow: "hidden", background: T.bg, boxShadow: `0 0 0 ${1.5 * u}px ${T.edge}, 0 22px 60px rgba(0,0,0,0.28)`, position: "relative", fontFamily: SANS, color: T.text, ...enter(t, Math.max(shot.start, t0) - 0.4, shot.end) }}>
        {/* The header: the app and the thread. */}
        <div style={{ position: "absolute", left: pad, right: pad, top: 26 * u, height: 50 * u, display: "flex", alignItems: "center", gap: 18 * u, fontSize: 28 * u, whiteSpace: "nowrap" }}>
          <span style={{ fontWeight: 700, color: T.text }}>T3 Code</span>
          <span style={{ color: T.faint }}>/</span>
          <span style={{ color: T.sub, overflow: "hidden", textOverflow: "ellipsis" }}>{String(props.title ?? "")}</span>
        </div>
        <div data-qc="ambient" style={{ position: "absolute", left: 0, right: 0, top: 96 * u, height: 1.5 * u, background: T.rule }} />

        {/* Your message. */}
        <div style={{ position: "absolute", right: pad, top: 128 * u, maxWidth: winW * 0.82, padding: `${16 * u}px ${28 * u}px`, borderRadius: 30 * u, background: T.bubble, fontSize: body, lineHeight: 1.3, opacity: k(t, t0, 0.3), translate: `0 ${lerp(14, 0, k(t, t0, 0.3)) * u}px` }}>{String(props.prompt ?? "")}</div>

        {/* The subagents row: the marks stack in as each agent starts. */}
        <div style={{ position: "absolute", left: pad, right: pad, top: 250 * u, height: 70 * u, display: "flex", alignItems: "center", opacity: k(t, when[0] ?? t0, 0.25) }}>
          <div style={{ display: "flex", width: agents.length * 40 * u + 24 * u }}>
            {agents.map((a, i) => (
              <div key={i} style={{ width: 58 * u, height: 58 * u, marginLeft: i ? -18 * u : 0, borderRadius: "50%", background: "#151515", boxShadow: `0 0 0 ${3 * u}px ${T.bg}`, display: "flex", alignItems: "center", justifyContent: "center", opacity: on[i], scale: String(lerp(0.6, 1, on[i])), zIndex: 10 - i }}>
                <Mark a={a} size={32 * u} />
              </div>
            ))}
          </div>
          <div data-qc-group style={{ marginLeft: 24 * u, display: "flex", flexDirection: "column", lineHeight: 1.15 }}>
            <span style={{ fontSize: body, fontWeight: 700 }}>{n} subagent{n === 1 ? "" : "s"}</span>
            <span style={{ fontSize: 27 * u, color: T.blue }}>{n} working</span>
          </div>
          <span style={{ marginLeft: "auto", fontFamily: MONO, fontSize: 28 * u, color: T.sub }}>{secs(when[0] ?? t0, 1)}</span>
        </div>

        {/* The assistant's line. */}
        <div style={{ position: "absolute", left: pad, right: pad, top: 346 * u, fontSize: body, lineHeight: 1.3, opacity: k(t, when[0] ?? t0, 0.25) }}>{named.length ? `Okay, opening ${list}.` : ""}</div>

        {/* The Lineage card: every running agent, its task and its timer. */}
        <div style={{ position: "absolute", left: pad, right: pad, bottom: pad, opacity: k(t, when[0] ?? t0, 0.3), padding: `${22 * u}px ${30 * u}px ${14 * u}px`, borderRadius: 26 * u, background: T.card, boxShadow: `0 0 0 ${1.5 * u}px ${lift > 0 ? `rgba(255,255,255,${0.16 + 0.34 * lift})` : T.cardEdge}, 0 ${lerp(0, 18, lift) * u}px ${lerp(0, 50, lift) * u}px rgba(255,255,255,${0.06 * lift})`, translate: `0 ${lerp(0, -8, lift) * u}px` }}>
          <div style={{ display: "flex", alignItems: "center", fontSize: 27 * u, color: T.sub, height: 44 * u }}>
            <span>Lineage · {n} running</span>
            <span style={{ marginLeft: "auto", color: T.text, letterSpacing: 2 * u }}>···</span>
          </div>
          {agents.map((a, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", height: 66 * u, opacity: on[i], translate: `${lerp(-24, 0, on[i]) * u}px 0` }}>
              <div style={{ position: "relative", width: 40 * u, height: 40 * u, marginRight: 24 * u }}>
                <Mark a={a} size={40 * u} />
                {/* The running dot, as the app draws it at the mark's corner. */}
                <div data-qc="ambient" style={{ position: "absolute", right: -5 * u, bottom: -5 * u, width: 13 * u, height: 13 * u, borderRadius: "50%", background: T.blue, boxShadow: `0 0 0 ${3 * u}px ${T.card}`, opacity: (1 - done[i]) * (0.55 + 0.45 * Math.abs(Math.sin((t - when[i]) * 2.4))) }} />
                {/* Done: a green tick in the dot's place, as the app marks a finished thread. */}
                <svg data-qc="ambient" viewBox="0 0 20 20" style={{ position: "absolute", right: -9 * u, bottom: -9 * u, width: 22 * u, height: 22 * u, opacity: done[i], scale: String(lerp(0.5, 1, done[i])) }}>
                  <circle cx="10" cy="10" r="10" fill={T.card} />
                  <circle cx="10" cy="10" r="8" fill={T.green} />
                  <path d="M6 10.4l2.6 2.6L14.2 7.4" stroke="#000" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <span style={{ fontSize: 33 * u, color: T.text }}>{a.task}</span>
              <span style={{ marginLeft: "auto", fontFamily: MONO, fontSize: 28 * u, color: done[i] > 0.5 ? T.green : T.sub }}>{done[i] > 0.5 ? "Done" : secs(when[i], 1, doneT[i])}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
