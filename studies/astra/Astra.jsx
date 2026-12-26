import React, { useLayoutEffect, useRef } from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { createScene } from "./artwork.js";
import { cues } from "./cues.js";

const tracks = Object.entries(cues).map(([key, poses]) => [key, poses.map((p) => p[0]), poses.map((p) => p[1])]);

export function Astra({ onFrame }) {
  const frame = useCurrentFrame();
  const canvas = useRef(null);
  const draw = useRef(null);
  useLayoutEffect(() => {
    draw.current ??= createScene(canvas.current);
    const pose = {};
    for (const [key, times, values] of tracks) {
      pose[key] = interpolate(frame, times, values, { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
    }
    draw.current(pose);
    onFrame?.(frame);
  }, [frame, onFrame]);
  return <canvas ref={canvas} width="1920" height="1080" />;
}
