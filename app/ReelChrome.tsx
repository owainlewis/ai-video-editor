import React, { useEffect, useRef } from "react";

const icons = {
  folder: "M3 6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z",
  video: "M3 6h18v12H3ZM10 9l5 3-5 3Z",
  back: "M19 12H5m6-6-6 6 6 6",
  next: "M5 12h14m-6-6 6 6-6 6",
  chevron: "m10 6 6 6-6 6",
  upload: "M12 16V4M7 9l5-5 5 5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4",
  download: "M12 4v12m-5-5 5 5 5-5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3",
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

export function ReelSteps({ current }: { current: "upload" | "edit" }) {
  return (
    <nav className="reel-steps" aria-label="Video progress">
      <span aria-current={current === "upload" ? "step" : undefined}>Upload</span>
      <Icon name="chevron" />
      <span aria-current={current === "edit" ? "step" : undefined}>Edit</span>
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
        {label}
      </summary>
      <div className="reel-popover">{children}</div>
    </details>
  );
}
