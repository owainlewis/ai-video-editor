// meetingcall: minimalist Cobalt Editorial video-call window where an AI agent (Grok Bot)
// joins a live Zoom/Teams call as a participant tile, activates live note capture, and
// dispatches in-meeting actions. Sized natively for 9:16 split panels (and under the hook).
//
// props: {
//   logo?: "logo:<name>",
//   logoDarkBg?: boolean,      // true for light/white marks such as grok.svg
//   callTitle?: string,
//   agentName?: string,
//   chips?: [string, string]   // e.g. ["Live notes", "In-call tasks"]
// }
// at: [agentJoins, notesActive, actionsActive]
import React from "react";
import { Img } from "remotion";
import { cardTone } from "../clean/flow";
import { at, k, lerp, move, SANS, usePalette } from "../clean/kit";
import type { CustomProps } from "./index";

const MONO = '"SF Mono", "JetBrains Mono", Menlo, monospace';

export const MeetingCall: React.FC<CustomProps> = ({ shot, time: t, props, times, width: w, height: h }) => {
  const pal = usePalette();
  const dark = pal.name === "forest";
  const c = cardTone(pal);
  const compact = h < 680;
  const u = Math.min(w / 1080, h / (compact ? 560 : 760));
  const fs = (n: number) => Math.max(24, Math.round(n * u));

  const callTitle = String(props.callTitle ?? "Zoom · Weekly Sync");
  const agentName = String(props.agentName ?? "Grok Bot");
  const chips = (props.chips as [string, string] | undefined) ?? ["Live notes", "In-call actions"];
  const logo = typeof props.logo === "string" && props.logo.startsWith("data:") ? props.logo : undefined;
  const logoDarkBg = props.logoDarkBg !== false;

  const t0 = shot.start;
  const tJoin = at(times, 0, t0 + 0.35);
  const tChip1 = at(times, 1, tJoin + 0.9);
  const tChip2 = at(times, 2, tChip1 + 0.9);

  const enter = move(t, t0, 0.38);
  const joinK = move(t, tJoin, 0.45);
  const chip1K = move(t, tChip1, 0.35);
  const chip2K = move(t, tChip2, 0.35);

  const mx = Math.round(44 * u);
  const cw = w - mx * 2;
  const ch = Math.min(h - Math.round(28 * u), Math.round((compact ? 492 : 536) * u));
  const my = Math.max(compact ? 10 : 96, Math.round((h - ch) / 2));

  const padX = Math.round(30 * u);
  const padY = Math.round(22 * u);
  const headerH = Math.round(54 * u);
  const footerH = Math.round(62 * u);
  const gridTop = padY + headerH + Math.round(16 * u);
  const gridH = ch - gridTop - footerH - Math.round(34 * u);
  const tileGap = Math.round(18 * u);
  const tileW = Math.round((cw - padX * 2 - tileGap * 2) / 3);

  const rule = dark ? "rgba(255,255,255,0.10)" : "rgba(17,18,20,0.10)";
  const tileBg = dark ? "#1A1D24" : "#F5F3EE";
  const green = dark ? "#34D399" : "#15803D";
  const greenBg = dark ? "rgba(52,211,153,0.16)" : "rgba(22,163,74,0.12)";
  const pulse = 0.55 + 0.45 * Math.sin(t * 5.2);

  const people = [
    { name: "Owain", initials: "OL" },
    { name: "Alex", initials: "AK" },
  ];

  const bars = [0.42, 0.85, 0.62, 0.96, 0.54];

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
      {/* Top call bar */}
      <div
        style={{
          position: "absolute",
          left: padX,
          right: padX,
          top: padY,
          height: headerH,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: `1px solid ${rule}`,
          paddingBottom: Math.round(10 * u),
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: Math.round(12 * u) }}>
          <div
            data-qc="ambient"
            style={{
              width: Math.round(12 * u),
              height: Math.round(12 * u),
              borderRadius: 999,
              background: green,
              opacity: pulse,
            }}
          />
          <span
            style={{
              fontFamily: SANS,
              fontWeight: 700,
              fontSize: fs(28),
              letterSpacing: "-0.025em",
              color: c.text,
              whiteSpace: "nowrap",
            }}
          >
            {callTitle}
          </span>
        </div>
        <div
          style={{
            padding: `${Math.round(6 * u)}px ${Math.round(18 * u)}px`,
            borderRadius: 999,
            background: joinK > 0.3 ? c.accentFill : tileBg,
            color: joinK > 0.3 ? c.accent : c.sub,
            fontFamily: MONO,
            fontWeight: 600,
            fontSize: fs(24),
            whiteSpace: "nowrap",
          }}
        >
          {joinK > 0.3 ? "3 in call" : "2 in call"}
        </div>
      </div>

      {/* 3-tile participant grid */}
      <div
        style={{
          position: "absolute",
          left: padX,
          top: gridTop,
          width: cw - padX * 2,
          height: gridH,
          display: "flex",
          gap: tileGap,
        }}
      >
        {people.map((p) => (
          <div
            key={p.name}
            style={{
              width: tileW,
              height: gridH,
              borderRadius: Math.round(18 * u),
              background: tileBg,
              border: `1px solid ${rule}`,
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
                width: Math.round(74 * u),
                height: Math.round(74 * u),
                borderRadius: 999,
                background: dark ? "#252933" : "#E5E2DA",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontFamily: SANS,
                fontWeight: 700,
                fontSize: fs(28),
                color: c.text,
              }}
            >
              {p.initials}
            </div>
            <div
              style={{
                fontFamily: SANS,
                fontWeight: 600,
                fontSize: fs(26),
                color: c.text,
              }}
            >
              {p.name}
            </div>
          </div>
        ))}

        {/* AI Agent participant tile */}
        <div
          style={{
            width: tileW,
            height: gridH,
            borderRadius: Math.round(18 * u),
            background: joinK > 0.05 ? c.accentFill : tileBg,
            border: `2px solid ${joinK > 0.05 ? c.accent : rule}`,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            gap: Math.round(12 * u),
            boxSizing: "border-box",
            opacity: lerp(0.28, 1, joinK),
            transform: `scale(${lerp(0.92, 1, joinK)})`,
          }}
        >
          <div
            style={{
              width: Math.round(74 * u),
              height: Math.round(74 * u),
              borderRadius: Math.round(20 * u),
              background: logoDarkBg ? "#111318" : "#FFFFFF",
              border: `1px solid ${logoDarkBg ? "rgba(255,255,255,0.18)" : rule}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 8px 20px rgba(0,0,0,0.28)",
            }}
          >
            {logo ? (
              <Img
                src={logo}
                style={{
                  width: Math.round(48 * u),
                  height: Math.round(48 * u),
                  objectFit: "contain",
                }}
              />
            ) : (
              <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: fs(26), color: "#FFFFFF" }}>AI</span>
            )}
          </div>
          <div
            style={{
              fontFamily: SANS,
              fontWeight: 700,
              fontSize: fs(26),
              color: c.text,
              whiteSpace: "nowrap",
            }}
          >
            {agentName}
          </div>
          <div
            data-qc="ambient"
            style={{
              display: "flex",
              alignItems: "center",
              gap: Math.round(5 * u),
              height: Math.round(22 * u),
              opacity: joinK,
            }}
          >
            {bars.map((amp, i) => {
              const bh = Math.round((6 + 16 * amp * (0.45 + 0.55 * Math.abs(Math.sin(t * 7.5 + i * 1.3)))) * u);
              return (
                <div
                  key={i}
                  style={{
                    width: Math.round(5 * u),
                    height: bh,
                    borderRadius: 99,
                    background: c.accent,
                  }}
                />
              );
            })}
          </div>
        </div>
      </div>

      {/* Bottom status chips */}
      <div
        style={{
          position: "absolute",
          left: padX,
          right: padX,
          bottom: Math.round(20 * u),
          height: footerH,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: Math.round(16 * u),
        }}
      >
        <div
          style={{
            flex: 1,
            height: Math.round(54 * u),
            borderRadius: Math.round(14 * u),
            background: chip1K > 0.2 ? greenBg : tileBg,
            border: `1.5px solid ${chip1K > 0.2 ? green : rule}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            opacity: lerp(0.45, 1, chip1K),
          }}
        >
          <span
            style={{
              fontFamily: SANS,
              fontWeight: 600,
              fontSize: fs(25),
              color: chip1K > 0.2 ? green : c.sub,
              whiteSpace: "nowrap",
            }}
          >
            {chips[0]}
          </span>
        </div>

        <div
          style={{
            flex: 1,
            height: Math.round(54 * u),
            borderRadius: Math.round(14 * u),
            background: chip2K > 0.2 ? c.accentFill : tileBg,
            border: `1.5px solid ${chip2K > 0.2 ? c.accent : rule}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            opacity: lerp(0.45, 1, chip2K),
          }}
        >
          <span
            style={{
              fontFamily: SANS,
              fontWeight: 600,
              fontSize: fs(25),
              color: chip2K > 0.2 ? c.accent : c.sub,
              whiteSpace: "nowrap",
            }}
          >
            {chips[1]}
          </span>
        </div>
      </div>
    </div>
  );
};
