import React from "react";
import { Video } from "@remotion/media";
import { staticFile } from "remotion";
import { cameraProgress } from "./camera";
import { gradeFilter, H, splitGeom, W, type Box } from "./theme";
import type { Resolved, ResolvedShot } from "../engine/schema";
import { CutVideo } from "./cut";


// Where the speaker sits, and how big the face should be, in each layout.
const framing = (layout: ResolvedShot["layout"], r: Resolved, h: number = H): { box: Box; faceH: number; faceAt: number; visible: boolean } => {
  const FULL: Box = { left: 0, top: 0, width: W, height: h, radius: 0 };
  switch (layout) {
    case "split": {
      const inset = r.split === "inset";
      // A little wider than before, so the room shows round the head (Owain, 2026-10-26). The face a
      // third of the way down, not 40%: at 40% he sat low with empty wall above (Owain, 2026-11-23).
      return { box: splitGeom(r.split, h).speaker, faceH: inset ? 0.54 : 0.44, faceAt: inset ? 0.48 : 0.33, visible: true };
    }
    case "punch":
      // A gentle push, never an extreme close-up (Owain is self-conscious about them, 2026-10-21):
      // 1.12x the full framing, and the head never more than 40% of the frame's height.
      return { box: FULL, faceH: Math.min(0.4, r.face.h * Math.max(W / r.videoSize[0], H / r.videoSize[1]) * (r.videoSize[1] / H) * 1.12), faceAt: 0.3, visible: true };
    case "media":
    case "cutaway":
    case "scene":
      return { box: FULL, faceH: 0, faceAt: 0, visible: false };
    default:
      return { box: FULL, faceH: 0, faceAt: 0, visible: true };
  }
};

// Stands in for the speaker in script projects (no footage): a head and shoulders in a dim room,
// drawn in a 1080x1920 frame with the face where PLACEHOLDER_FACE in media/project.ts says it is.
const Placeholder: React.FC<{ style: React.CSSProperties }> = ({ style }) => (
  <svg viewBox="0 0 1080 1920" preserveAspectRatio="none" style={style}>
    <defs>
      <radialGradient id="room" cx="0.5" cy="0.3" r="0.8">
        <stop offset="0" stopColor="#4A4740" />
        <stop offset="1" stopColor="#23221F" />
      </radialGradient>
      <linearGradient id="body" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#6B665D" />
        <stop offset="1" stopColor="#3A3833" />
      </linearGradient>
    </defs>
    <rect width="1080" height="1920" fill="url(#room)" />
    <path d="M150 1920 C150 1180 330 1010 540 1010 C750 1010 930 1180 930 1920 Z" fill="url(#body)" />
    <rect x="470" y="820" width="140" height="220" rx="60" fill="#5E5A52" />
    <ellipse cx="540" cy="576" rx="128" ry="163" fill="#77726A" />
  </svg>
);

// Where the footage sits for a shot at `time`: its box in the frame, and the video's offset and size
// inside that box.
export const speakerPlace = (r: Resolved, shot: ResolvedShot, time: number, h: number = H) => {
  const [sw, sh] = r.videoSize;
  const f = framing(shot.layout, r, h);
  let box = f.box;
  const inset = shot.layout === "split" && r.split === "inset";
  // Scale so the head fills `faceH` of the box, but never so small the video stops covering the box.
  const faceScale = f.faceH ? (f.faceH * box.height) / (r.face.h * sh) : 0;
  if (inset && faceScale && faceScale < Math.max(box.width / sw, box.height / sh)) {
    // Tight footage: narrow the window to fit the whole head instead of cropping it.
    const width = Math.max(box.height * 0.8, sw * faceScale);
    box = { ...box, left: box.left + (box.width - width) / 2, width };
  }
  const cover = Math.max(box.width / sw, box.height / sh);
  const base = Math.max(cover, faceScale) * (shot.zoom ?? 1);
  // Every shot moves: a slow push-in across the shot.
  const progress = cameraProgress(shot.start, shot.end, time);
  const scale = base * (1 + 0.035 * progress);
  const vw = sw * scale;
  const vh = sh * scale;
  // Put the face centre at the target point in the box, without exposing the edges.
  // Full shots keep a portrait source's own framing; landscape footage puts the face a third down.
  const naturalY = sw > sh ? 0.36 : r.face.y;
  const anchorY = box.height * (f.faceH ? f.faceAt : naturalY);
  let x = box.width / 2 - r.face.x * vw;
  let y = anchorY - r.face.y * vh;
  x = Math.min(0, Math.max(box.width - vw, x));
  y = Math.min(0, Math.max(box.height - vh, y));
  return { box, x, y, vw, vh, inset, visible: f.visible };
};

// The speaker's head (crown to chin) in frame pixels, for text that has to keep off it.
export const faceRect = (r: Resolved, shot: ResolvedShot, time: number, frameH: number = H) => {
  const { box, x, y, vw, vh } = speakerPlace(r, shot, time, frameH);
  const h = r.face.h * vh;
  return { left: box.left + x + r.face.x * vw - h * 0.375, top: box.top + y + r.face.y * vh - h / 2, width: h * 0.75, height: h };
};

// One continuous speaker video. It is never unmounted, so playback never seeks
// between shots; each layout only changes its box and framing.
export const Speaker: React.FC<{ r: Resolved; shot: ResolvedShot; time: number; frameH?: number }> = ({ r, shot, time, frameH = H }) => {
  const { box, x, y, vw, vh, inset, visible } = speakerPlace(r, shot, time, frameH);

  return (
    <div
      style={{
        position: "absolute",
        left: box.left,
        top: box.top,
        width: box.width,
        height: box.height,
        overflow: "hidden",
        // The half split is open at the bottom edge; the inset is a rounded window on all sides.
        borderRadius: inset ? box.radius : `${box.radius}px ${box.radius}px 0 0`,
        boxShadow: inset ? "0 18px 50px rgba(20,20,30,0.18)" : "none",
        opacity: visible ? 1 : 0,
      }}
    >
      {r.cut ? (
        <CutVideo
          r={r}
          style={{ left: x, top: y, width: vw, height: vh, filter: gradeFilter(r.grade) }}
        />
      ) : r.video ? (
        <Video
          src={staticFile(r.video)}
          muted={!!r.audio}
          style={{
            position: "absolute",
            left: x,
            top: y,
            width: vw,
            height: vh,
            filter: gradeFilter(r.grade),
          }}
        />
      ) : (
        <Placeholder style={{ position: "absolute", left: x, top: y, width: vw, height: vh }} />
      )}
    </div>
  );
};
