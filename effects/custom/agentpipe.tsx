// agentpipe: a crisp live-execution agent status card inspired by modern developer tooling.
// Adapts automatically to light (pure white floating card) and dark (#14161A elevated card) stages
// via usePalette() / cardTone(). Each step slides in on its spoken beat with an active cobalt
// spinner, then ticks to an emerald check as the next step (or completion) lands, driving a sleek
// progress bar along the card's bottom edge.
//
// props: {
//   logo?: "logo:<name>",
//   title: string,
//   subtitle?: string,
//   runningLabel?: string,
//   doneLabel?: string,
//   steps: [{ label: string, meta?: string }]   // 2 to 4 steps
// }
// at: [step 0 lands, step 1 lands, ..., optional final-complete beat]
import React from "react";
import { Img } from "remotion";
import { cardTone } from "../clean/flow";
import { at, k, lerp, move, SANS, usePalette } from "../clean/kit";
import type { CustomProps } from "./index";

type Step = { label: string; meta?: string };
const MONO = '"SF Mono", "JetBrains Mono", Menlo, monospace';
const GREEN = "#22C55E";

export const AgentPipe: React.FC<CustomProps> = ({ shot, time: t, props, times, width: w, height: h }) => {
  const pal = usePalette();
  const dark = pal.name === "forest";
  const c = cardTone(pal);
  const steps = ((props.steps as Step[]) ?? []).slice(0, 4);
  const u = Math.min(w / 1080, h / 770);

  const t0 = shot.start;
  const stepAt = steps.map((_, i) => at(times, i, t0 + 0.25 + i * 0.95));
  const doneAt = at(times, steps.length, (stepAt[steps.length - 1] ?? t0) + 0.85);
  const allDone = t >= doneAt;

  const lift = move(t, t0, 0.42);
  const mx = 64 * u;
  const cw = w - mx * 2;
  const padX = 44 * u;
  const padY = 36 * u;
  const headH = 82 * u;
  const rowH = Math.min(118 * u, (h - 220 * u - headH) / Math.max(1, steps.length));
  const ch = padY * 2 + headH + 22 * u + rowH * steps.length + 18 * u;
  const my = Math.max(96, Math.round((h - ch) / 2));

  // Progress bar advances smoothly as each step completes.
  const completedCount = steps.reduce((acc, _, i) => {
    const finish = i + 1 < steps.length ? stepAt[i + 1] : doneAt;
    return acc + move(t, finish, 0.35);
  }, 0);
  const progress = steps.length ? Math.min(1, Math.max(0.08, completedCount / steps.length)) : 0;

  const badgeBg = allDone
    ? dark
      ? "rgba(34,197,94,0.16)"
      : "rgba(34,197,94,0.12)"
    : c.accentFill;
  const badgeColor = allDone ? (dark ? "#4ADE80" : "#15803D") : c.accent;
  const rowRule = dark ? "rgba(255,255,255,0.08)" : "rgba(17,18,20,0.08)";
  const trackBg = dark ? "rgba(255,255,255,0.08)" : "rgba(17,18,20,0.07)";

  return (
    <div
      style={{
        position: "absolute",
        left: mx,
        top: my,
        width: cw,
        height: ch,
        borderRadius: 28 * u,
        background: c.fill,
        border: `${dark ? 1.5 : 1.5}px solid ${c.line}`,
        boxShadow: dark
          ? "0 28px 64px -24px rgba(0,0,0,0.65)"
          : "0 24px 56px -22px rgba(17,18,20,0.14), 0 4px 14px rgba(17,18,20,0.05)",
        boxSizing: "border-box",
        overflow: "hidden",
        opacity: k(t, t0, 0.18),
        transform: `translateY(${lerp(28, 0, lift) * u}px)`,
      }}
    >
      {/* Card Header */}
      <div
        style={{
          position: "absolute",
          left: padX,
          right: padX,
          top: padY,
          height: headH,
          display: "flex",
          alignItems: "center",
          gap: 20 * u,
        }}
      >
        {typeof props.logo === "string" && props.logo.startsWith("data:") ? (
          <div
            style={{
              width: 58 * u,
              height: 58 * u,
              borderRadius: 16 * u,
              background: dark ? "#1D2026" : "#F3F2EE",
              border: `1px solid ${rowRule}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flex: "none",
            }}
          >
            <Img src={props.logo} style={{ width: 34 * u, height: 34 * u, objectFit: "contain" }} />
          </div>
        ) : (
          <div
            style={{
              width: 54 * u,
              height: 54 * u,
              borderRadius: 14 * u,
              background: c.accentFill,
              border: `1.5px solid ${c.accent}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flex: "none",
            }}
          >
            <span style={{ fontFamily: MONO, fontWeight: 700, fontSize: 26 * u, color: c.accent }}>&gt;_</span>
          </div>
        )}
        <div style={{ display: "flex", flexDirection: "column", minWidth: 0, gap: 4 * u }}>
          <div
            style={{
              fontFamily: SANS,
              fontWeight: 700,
              fontSize: 36 * u,
              letterSpacing: "-0.03em",
              color: c.text,
              lineHeight: 1.05,
              whiteSpace: "nowrap",
            }}
          >
            {String(props.title ?? "")}
          </div>
          {typeof props.subtitle === "string" && props.subtitle && (
            <div
              style={{
                fontFamily: MONO,
                fontWeight: 500,
                fontSize: 26 * u,
                color: c.sub,
                lineHeight: 1.1,
                whiteSpace: "nowrap",
              }}
            >
              {props.subtitle}
            </div>
          )}
        </div>
        <div style={{ flex: 1 }} />
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10 * u,
            padding: `${10 * u}px ${22 * u}px`,
            borderRadius: 999,
            background: badgeBg,
            fontFamily: SANS,
            fontWeight: 600,
            fontSize: 26 * u,
            color: badgeColor,
            whiteSpace: "nowrap",
          }}
        >
          <span
            style={{
              width: 10 * u,
              height: 10 * u,
              borderRadius: 999,
              background: badgeColor,
              opacity: allDone ? 1 : 0.45 + 0.55 * Math.abs(Math.sin(t * 4)),
            }}
          />
          {allDone ? String(props.doneLabel ?? "Done") : String(props.runningLabel ?? "Running")}
        </div>
      </div>

      {/* Divider */}
      <div style={{ position: "absolute", left: padX, right: padX, top: padY + headH + 14 * u, height: 1.5, background: rowRule }} />

      {/* Steps */}
      <div
        style={{
          position: "absolute",
          left: padX,
          right: padX,
          top: padY + headH + 24 * u,
          display: "flex",
          flexDirection: "column",
        }}
      >
        {steps.map((step, i) => {
          const appear = k(t, stepAt[i], 0.24);
          const finishAt = i + 1 < steps.length ? stepAt[i + 1] : doneAt;
          const checked = k(t, finishAt, 0.22);
          const active = appear > 0.1 && checked < 0.5;
          const spin = ((t - stepAt[i]) * 260) % 360;
          return (
            <div
              key={i}
              style={{
                height: rowH,
                display: "flex",
                alignItems: "center",
                gap: 22 * u,
                borderBottom: i < steps.length - 1 ? `1px solid ${rowRule}` : "none",
                opacity: appear,
                transform: `translateY(${lerp(16, 0, appear) * u}px)`,
              }}
            >
              {/* Status circle: spinning cobalt arc while active, solid green check when complete */}
              <div style={{ position: "relative", width: 38 * u, height: 38 * u, flex: "none" }}>
                {checked < 0.99 && (
                  <svg
                    width={38 * u}
                    height={38 * u}
                    viewBox="0 0 38 38"
                    style={{ position: "absolute", inset: 0, opacity: 1 - checked, transform: `rotate(${spin.toFixed(1)}deg)` }}
                  >
                    <circle cx="19" cy="19" r="14" fill="none" stroke={trackBg} strokeWidth="3.2" />
                    <path d="M19 5 A14 14 0 0 1 33 19" fill="none" stroke={c.accent} strokeWidth="3.2" strokeLinecap="round" />
                  </svg>
                )}
                {checked > 0.01 && (
                  <svg
                    width={38 * u}
                    height={38 * u}
                    viewBox="0 0 38 38"
                    style={{ position: "absolute", inset: 0, opacity: checked, transform: `scale(${(0.65 + checked * 0.35).toFixed(3)})` }}
                  >
                    <circle cx="19" cy="19" r="16" fill={GREEN} />
                    <path d="M12.5 19.5 L17 24 L26 14.5" fill="none" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </div>

              <div
                style={{
                  fontFamily: SANS,
                  fontWeight: active ? 700 : 600,
                  fontSize: 33 * u,
                  letterSpacing: "-0.025em",
                  color: c.text,
                  whiteSpace: "nowrap",
                }}
              >
                {step.label}
              </div>

              <div style={{ flex: 1 }} />

              {step.meta && (
                <div
                  style={{
                    fontFamily: MONO,
                    fontWeight: 500,
                    fontSize: 26 * u,
                    color: active ? c.accent : c.sub,
                    whiteSpace: "nowrap",
                  }}
                >
                  {step.meta}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Bottom progress track */}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 7 * u, background: trackBg }}>
        <div
          style={{
            height: "100%",
            width: `${(progress * 100).toFixed(1)}%`,
            background: allDone ? GREEN : c.accent,
            borderRadius: "0 4px 4px 0",
          }}
        />
      </div>
    </div>
  );
};
