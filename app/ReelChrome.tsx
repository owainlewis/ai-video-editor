import React, { useEffect, useRef } from "react";
import type { Draft } from "../engine/reel";

const icons = {
  back: "M19 12H5m6-6-6 6 6 6",
  next: "M5 12h14m-6-6 6 6-6 6",
  chevron: "m10 6 6 6-6 6",
  source: "m9 15 6-6m-4-2 2-2a4.25 4.25 0 0 1 6 6l-2 2m-4 4-2 2a4.25 4.25 0 0 1-6-6l2-2",
  list: "M9 6h11M9 12h11M9 18h11M4 6h.5M4 12h.5M4 18h.5",
  text: "M4 8V5h16v3M12 5v14m-4 0h8",
  adjust:
    "M3 7h4m5 0h9M3 17h9m5 0h4M7 7a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0M12 17a2.5 2.5 0 1 0 5 0 2.5 2.5 0 1 0-5 0",
  upload: "M12 16V4M7 9l5-5 5 5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4",
  download: "M12 4v12m-5-5 5 5 5-5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3",
  close: "m6 6 12 12M18 6 6 18",
  clock: "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2",
  bookmark: "M6 4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v17l-6-4-6 4Z",
};
export function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={icons[name]} />
    </svg>
  );
}

const steps = { script: "Script", record: "Record", upload: "Upload footage", edit: "Edit" };
type Step = NonNullable<Draft["step"]>;
export function ReelSteps({ current, go }: { current: keyof typeof steps; go?: (step: Step) => void }) {
  const names = Object.keys(steps) as (keyof typeof steps)[];
  return (
    <nav className="reel-steps" aria-label="Reel progress">
      {names.map((key, i) => (
        <React.Fragment key={key}>
          {i > 0 && <Icon name="chevron" />}
          {go && key !== "edit" && i < names.indexOf(current) ? (
            <button onClick={() => go(key)}>{steps[key]}</button>
          ) : (
            <span aria-current={key === current ? "step" : undefined}>{steps[key]}</span>
          )}
        </React.Fragment>
      ))}
    </nav>
  );
}

export function ReelMenu({ label, children }: { label: string; children: React.ReactNode }) {
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const el = menu.current!;
    const outside = (e: Event) => {
      if (el.open && !el.contains(e.target as Node)) el.open = false;
    };
    const escape = (e: KeyboardEvent) => {
      if (el.open && e.key === "Escape") {
        el.open = false;
        el.querySelector("summary")?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  return (
    <details className="reel-menu" ref={menu}>
      <summary title={label} aria-label={label}>
        {label === "Options" ? <Icon name="adjust" /> : label}
      </summary>
      <div className="reel-popover">{children}</div>
    </details>
  );
}

export const timecode = (seconds: number) =>
  Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
export function ReadingTime({ seconds }: { seconds: number }) {
  const interval = Math.max(1, Math.ceil(seconds / 60)) * 15;
  const end = interval * 4;
  const pct = (100 * seconds) / end;
  return (
    <div className="read-time" aria-hidden="true">
      <div className="read-ticks" aria-hidden>
        {Array.from({ length: 61 }, (_, i) => (
          <i key={i} className={(i * end) / 60 <= seconds ? "read-filled" : ""} />
        ))}
        <b style={{ left: pct + "%" }} />
      </div>
      <div className="read-labels" aria-hidden>
        {[0, 1, 2, 3, 4].map((i) => (
          <span key={i}>{timecode(i * interval)}</span>
        ))}
      </div>
    </div>
  );
}
