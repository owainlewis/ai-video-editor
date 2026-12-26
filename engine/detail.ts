// Camera geometry is in 1920x1080 source space, independent of preview or export resolution.
import type { VisualSpec } from "./schema.ts";

type Stop = Extract<VisualSpec, { kind: "detail" }>["stops"][number];
export const DETAIL_MOVE = 0.56;
const home = { left: 0, top: 0, scale: 1, dim: 0, radius: 0, window: { x: 0, y: 0, width: 1920, height: 1080 } };
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

function target({ region: [x, y, w, h], isolate }: Stop) {
  const scale = clamp(Math.min(1536 / w, 778 / h), 1, 3);
  // A tight shot retains neighbouring UI right up to the edge. Only an isolated subject
  // can move away from that edge, once its surroundings have fallen into shadow.
  const axis = (size: number, centre: number) => {
    const offset = size / 2 - centre * scale;
    return isolate ? offset : clamp(offset, size * (1 - scale), 0);
  };
  const left = axis(1920, x + w / 2);
  const top = axis(1080, y + h / 2);
  return {
    left, top, scale, dim: isolate ? 1 : 0.38, radius: Math.min(16, w * scale / 10, h * scale / 10),
    window: { x: left + x * scale, y: top + y * scale, width: w * scale, height: h * scale },
  };
}

// Centre an edge crop only after its matte is opaque. Reverse that order on exit.
// The camera and mask share the same displacement so even a corner stays registered.
function overscan(p: typeof home) {
  const x = p.left - clamp(p.left, 1920 * (1 - p.scale), 0);
  const y = p.top - clamp(p.top, 1080 * (1 - p.scale), 0);
  return { x, y };
}

const smooth = (t: number) => t * t * t * (10 + t * (-15 + 6 * t));

// Smooth acceleration and braking with zero velocity and acceleration at each reading hold.
// Interpolate the projected rectangle with the camera so it never trails a moving target.
function move(a: typeof home, b: typeof home, elapsed: number) {
  if (elapsed <= 0) return a;
  if (elapsed >= DETAIL_MOVE) return b;
  const t = elapsed / DETAIL_MOVE;
  if (a.dim === 1 && b.dim < 1) return move(b, a, DETAIL_MOVE - elapsed);
  const k = smooth(t);
  const edge = overscan(b);
  const recenter = a.dim < 1 && (edge.x !== 0 || edge.y !== 0);
  const shift = recenter ? smooth(Math.max(0, 2 * t - 1)) - k : 0;
  const dx = edge.x * shift, dy = edge.y * shift;
  const mix = (x: number, y: number) => x + (y - x) * k;
  return {
    left: mix(a.left, b.left) + dx, top: mix(a.top, b.top) + dy, scale: mix(a.scale, b.scale),
    dim: recenter ? a.dim + (1 - a.dim) * smooth(Math.min(1, 2 * t)) : mix(a.dim, b.dim), radius: mix(a.radius, b.radius),
    window: {
      x: mix(a.window.x, b.window.x) + dx, y: mix(a.window.y, b.window.y) + dy,
      width: mix(a.window.width, b.window.width), height: mix(a.window.height, b.window.height),
    },
  };
}

export function detailPose(stops: Stop[], times: number[], time: number, end: number, fps: number) {
  const last = end - 1 / fps;
  if (time >= last - 1e-8) return home;
  let pose = home;
  for (const [i, stop] of stops.entries()) {
    if (times[i] === undefined || time <= times[i]) break;
    pose = move(pose, target(stop), time - times[i]);
  }
  return move(pose, home, time - (last - DETAIL_MOVE));
}
