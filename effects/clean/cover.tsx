// The reel's cover, drawn in code (Owain, 2026-11-26: "minimal and clean", the real logos, after an
// image model kept redrawing his face until it looked "AI"). It is its own image, uploaded to Instagram
// apart from the video; the reel never shows it. Two layouts, both lowercase Helvetica Bold:
//
//   portrait  his real blank card (library/covers) on its own dark ground, set right, the title top left
//             in its own column, the real logos in white tiles at his shoulder.
//   photo     one of his own photos full bleed (the plan's `photo`, else library/covers/photo.jpg) (black and white with `mono`), darkened at the foot, a
//             small kicker and the title low on the left, the logos as white marks in pills up top.
//
// The title and the logos stay inside the middle 3:4 the profile grid shows (BAND), the title starting
// GRID.titleTop down it, clear of the reel icon.
import React from "react";
import { Img, staticFile } from "remotion";
import { COVER, coverSize, GRID } from "../../engine/resolve";
import type { Resolved } from "../../engine/schema";
import { H, SANS, W } from "./kit";

type CoverProps = NonNullable<Resolved["cover"]>;

// The grid's 3:4 crop of the 9:16 frame: 1080 x 1440, centred.
export const BAND = { top: (H - (W * 4) / 3) / 2, height: (W * 4) / 3 };
const TITLE_TOP = BAND.top + BAND.height * GRID.titleTop;
const LEFT = 80;
// The blank card's own ground, sampled at its corners, so the card meets the frame with no seam.
const GROUND = "#17181C";

const Title: React.FC<{ text: string; size: number; width: number; style?: React.CSSProperties }> = ({ text, size, width, style }) => (
  <div
    style={{
      position: "absolute",
      left: LEFT,
      width,
      fontFamily: SANS,
      fontWeight: 700,
      fontSize: size,
      lineHeight: 0.98,
      letterSpacing: -size * 0.055,
      color: "#FFFFFF",
      ...style,
    }}
  >
    {/* Lowercase, with typeset quotes ("google’s"). */}
    {text.toLowerCase().replace(/'/g, "’")}
  </div>
);

// A logo in a white tile, at its own colours: the real file, never redrawn.
const TILE = 250;
// A mark drawn in white (Grok) sits on a black tile instead.
const Tile: React.FC<{ src: string; name?: string; dark?: boolean; x: number; y: number; turn: number }> = ({ src, name, dark, x, y, turn }) => (
  <div
    data-qc="cover-tile"
    style={{
      position: "absolute",
      left: x,
      top: y,
      width: TILE,
      height: TILE,
      transform: `rotate(${turn}deg)`,
      borderRadius: TILE * 0.23,
      background: dark ? "#0B0B0C" : "#FFFFFF",
      boxShadow: dark ? "0 0 0 1.5px rgba(255,255,255,0.22), 0 30px 70px rgba(0,0,0,0.55)" : "0 0 0 1px rgba(0,0,0,0.05), 0 30px 70px rgba(0,0,0,0.55)",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      gap: 14,
    }}
  >
    <Img src={src} style={{ width: TILE * 0.6, height: name ? TILE * 0.45 : TILE * 0.6, objectFit: "contain" }} />
    {name && <div style={{ fontFamily: SANS, fontWeight: 700, fontSize: 32, letterSpacing: -0.6, color: dark ? "#FFFFFF" : "#111111" }}>{name.toLowerCase()}</div>}
  </div>
);

const Portrait: React.FC<{ cover: CoverProps }> = ({ cover }) => {
  const { width } = COVER.portrait;
  const size = coverSize(cover.title, "portrait");
  const logos = cover.logos ?? [];
  // The card is drawn a little under the frame's width, moved right so his head clears the title's column, his
  // crown just under its first line so his face sits high (Owain, 2026-11-26: "my face is too low");
  // its left edge fades into the ground.
  const fade = "linear-gradient(90deg, transparent 0%, black 22%)";
  return (
    <div data-qc="cover" style={{ position: "absolute", inset: 0, overflow: "hidden", background: GROUND }}>
      <Img data-qc="cover-card" src={staticFile(cover.image)} style={{ position: "absolute", left: 330, top: 78, width: 1040, height: (1040 * H) / W, maskImage: fade, WebkitMaskImage: fade }} />
      <Title text={cover.title} size={size} width={width} style={{ top: TITLE_TOP }} />
      {logos.map((l, i) => (
        <Tile key={i} src={l.src} name={l.name} dark={l.dark} {...[{ x: LEFT, y: 1160, turn: -6 }, { x: LEFT + 210, y: 1280, turn: 5 }][i]} />
      ))}
    </div>
  );
};

const Photo: React.FC<{ cover: CoverProps }> = ({ cover }) => {
  const { width } = COVER.photo;
  const size = coverSize(cover.title, "photo");
  const logos = cover.logos ?? [];
  return (
    <div data-qc="cover" style={{ position: "absolute", inset: 0, overflow: "hidden", background: "#000000" }}>
      <Img src={staticFile(cover.photo!)} style={{ position: "absolute", inset: 0, width: W, height: H, objectFit: "cover", filter: cover.mono ? "grayscale(1)" : undefined }} />
      {/* Darker at the top for the logos and at the foot for the title. */}
      <div style={{ position: "absolute", inset: 0, background: "linear-gradient(180deg, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0) 28%, rgba(0,0,0,0.1) 48%, rgba(0,0,0,0.82) 76%, #000 100%)" }} />
      {logos.length > 0 && (
        <div style={{ position: "absolute", left: LEFT + 16, top: TITLE_TOP, display: "flex", gap: 20 }}>
          {logos.map((l, i) => (
            <div
              key={i}
              data-qc="cover-tile"
              style={{ height: 96, padding: "0 34px", borderRadius: 48, background: "rgba(255,255,255,0.10)", border: "1.5px solid rgba(255,255,255,0.3)", display: "flex", alignItems: "center", gap: 14, color: "#FFFFFF", fontFamily: SANS, fontSize: 38, fontWeight: 600, letterSpacing: -0.5 }}
            >
              <Img src={l.src} style={{ height: 50, maxWidth: 220, objectFit: "contain", filter: "brightness(0) invert(1)" }} />
              {l.name?.toLowerCase()}
            </div>
          ))}
        </div>
      )}
      {/* The title sits low, its foot well inside the grid's crop; the kicker just over it. */}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: H - (BAND.top + BAND.height * 0.9), display: "flex", flexDirection: "column" }}>
        {cover.kicker && (
          <div data-qc="cover-tile" style={{ marginLeft: LEFT + 16, marginBottom: 28, fontFamily: SANS, fontSize: 52, fontWeight: 500, letterSpacing: -1, color: "rgba(255,255,255,0.8)" }}>
            {cover.kicker.toLowerCase()}
          </div>
        )}
        <Title text={cover.title} size={size} width={width} style={{ position: "relative", left: LEFT + 12 }} />
      </div>
    </div>
  );
};

export const Cover: React.FC<{ cover: CoverProps }> = ({ cover }) =>
  cover.layout === "photo" && cover.photo ? <Photo cover={cover} /> : <Portrait cover={cover} />;
