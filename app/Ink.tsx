import React, { useRef } from "react";

// Drawing on the frame, for a note (M then Draw): strokes over the viewer, kept in 0 to 1 across the
// picture so they land on the same spot at any size. The note saves them as a PNG at the video's
// own size (`marksPng`), and the server puts them over a still of that frame for Claude. From
// agentnativeinc/v2, whose comments carry the frame with the reviewer's marks (2026-11-29).

export type Stroke = [number, number][];
export const INK = "#ff3b30";
// A stroke's width as a share of the picture's width.
const WIDTH = 0.008;

export const strokePath = (s: Stroke, w: number, h: number) => s.map(([x, y], i) => `${i ? "L" : "M"}${(x * w).toFixed(1)} ${(y * h).toFixed(1)}`).join(" ");

export const Ink: React.FC<{ strokes: Stroke[]; onChange: (s: Stroke[]) => void }> = ({ strokes, onChange }) => {
  const box = useRef<SVGSVGElement>(null);
  const live = useRef<Stroke | null>(null);
  const at = (e: React.PointerEvent): [number, number] => {
    const r = box.current!.getBoundingClientRect();
    return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
  };
  return (
    <svg
      ref={box}
      className="ink"
      viewBox="0 0 1000 1000"
      preserveAspectRatio="none"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        live.current = [at(e)];
        onChange([...strokes, live.current]);
      }}
      onPointerMove={(e) => {
        if (!live.current) return;
        live.current.push(at(e));
        onChange([...strokes.slice(0, -1), [...live.current]]);
      }}
      onPointerUp={() => (live.current = null)}
      onPointerCancel={() => (live.current = null)}
    >
      {strokes.map((s, i) => (
        <path key={i} d={strokePath(s, 1000, 1000)} vectorEffect="non-scaling-stroke" />
      ))}
    </svg>
  );
};

// The strokes as a PNG data URL at the video's size, clear where nothing was drawn.
export function marksPng(strokes: Stroke[], width: number, height: number): string {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const g = c.getContext("2d")!;
  g.strokeStyle = INK;
  g.lineWidth = Math.max(2, WIDTH * width);
  g.lineCap = "round";
  g.lineJoin = "round";
  for (const s of strokes) {
    g.beginPath();
    s.forEach(([x, y], i) => (i ? g.lineTo(x * width, y * height) : g.moveTo(x * width, y * height)));
    if (s.length === 1) g.lineTo(s[0][0] * width + 0.1, s[0][1] * height);
    g.stroke();
  }
  return c.toDataURL("image/png");
}
