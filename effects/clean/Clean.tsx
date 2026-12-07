// The clean style in Studio (style "clean", locked 2026-11-06; research/reels/STUDY.md). Draws a
// resolved reel plan as the system Owain chose from the samples:
//   split (the main view, 45 / 10 / 45: the visual on top, the caption in a band, Owain or b-roll below), text
//   cards, cinematic shots, a full-screen line diagram on green now and then, and the graphic b-roll
//   overlay (the diagram in a dark glass panel over a full-frame picture).
//   Text is one style (display in text.tsx) in six parts: caption sized by weight, hit, two-line
//   title, caption inside the diagram, bracketed list, card beats. One at a time. Over the first
//   seconds, the text hook (./hook.tsx) sits at the top of the frame; the cover card (./cover.tsx) is never part of the reel: effects/Reel.tsx draws it alone as the cover image (asCover).
// Fixed geometry: one centre line (x 540), the panel 0 to 864, the caption band 864 to 1056, the
// footage from 1056, the glass panel at 60, 380, 960 x 880,
// chips at y 120.
// Hard cuts between shots; easing only inside a graphic. Diagrams are `custom` visuals drawn per
// video in effects/custom/ with the parts in ./kit.
import React, { useMemo } from "react";
import { Video } from "@remotion/media";
import { AbsoluteFill, Sequence, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import type { Resolved, ResolvedShot } from "../../engine/schema";
import { beatSize, lastKept } from "../../engine/resolve";
import { shotAt } from "../canvas";
import { Soundtrack } from "../cut";
import { CUSTOM } from "../custom";
import { DEFAULT_SOFT_THEME, SoftThemeContext } from "../soft";
import { Speaker } from "../Speaker";
import { bandFor } from "../theme";
import { VisualView } from "../Visuals";
import { DEFAULT_PACK, type ResolvedStylePack } from "../../engine/pack";
import { EditorialCaption, packSerifAccent, packToBrand, packToCleanPalette, ShotTransition, StageSurface, StyledLine, StylePackProvider } from "../pack";
import { C, H, lerp, move, type Palette, PaletteContext, usePalette, W } from "./kit";
import { blurIn, Center, Chip, chunkClean, chunkEditorial, display, GREEN, INK, Typed, WHITE } from "./text";
import { HOOK, HOOK_BAND } from "../../engine/resolve";
import { Hook, underHook } from "./hook";
import { isLaid, LaidView } from "./laid";

// The frame's geometry. A reel is 1080x1920; the feed version (LinkedIn, 4:5, 1080x1350; prototype
// 2026-11-26) keeps the width and the 45 / 10 / 45 split, so every visual keeps its width and only
// loses height. Heights scale with the frame; type shrinks less than the frame, so it still reads on a
// phone. There is no Instagram top bar on the feed, so the safe top is lower.
export const geom = (h: number = H) => {
  const reel = h === H;
  const k = h / H;
  const y = (v: number) => (reel ? v : Math.round(v * k));
  const size = (v: number) => (reel ? v : Math.round(v * 0.84));
  const band = bandFor(h);
  const hook = reel ? { top: HOOK.top, size: HOOK.size, band: HOOK_BAND } : { top: 56, size: 64, band: Math.round(56 + 64 * HOOK.lineHeight * HOOK.lines + 28) };
  return {
    h, reel, y, size, band, hook,
    // The split's panel ends where the caption band starts; the footage starts below the band.
    panel: band.top,
    foot: band.top + band.height,
    // The top of a visual on a split, below Instagram's top bar (QC's safe area starts at y 96).
    safe: reel ? 100 : 48,
    // A chip's top on a split.
    chip: reel ? 120 : 48,
    glass: { left: 60, top: y(380), width: W - 120, height: y(880) },
    // Words over full-frame footage: below the chin. At 4:5 the face is as big as on the reel (the
    // footage is scaled by width) but the frame is shorter, so the reel's line would sit on the mouth.
    low: reel ? 880 : Math.round(h * 0.74),
  };
};
export type Geom = ReturnType<typeof geom>;
const REEL = geom();
export const PANEL = REEL.panel;
export const CHIP_Y = REEL.chip;
export const GLASS = REEL.glass;
// The box each layout draws its visual in, in frame pixels.
export const box = (layout: ResolvedShot["layout"], g: Geom = REEL) => boxIn(layout, g);
const boxIn = (layout: ResolvedShot["layout"], g: Geom) =>
  layout === "split" ? { left: 0, top: 0, width: W, height: g.panel } : layout === "over" ? g.glass : { left: 0, top: 0, width: W, height: g.h };

// A screen recording or frameless image on a split fills the whole panel, edge to edge, down to the band.
export const fillsPanel = (s: ResolvedShot) =>
  s.layout === "split" && ((s.visual?.kind === "video" && !!s.visual.sync) || (s.visual?.kind === "image" && s.visual.frame === "none"));
// A full-bleed page (`frame: "none"`), the gallery wall and the floating pages on a split run edge to
// edge from the top of the frame, or from below the hook's band while it is up, so a page's framing
// fits what shows (Owain, 2026-11-26: "I like the full bleed shots on the split screen - not
// everything needs to be inside a browser"). Instagram's top bar sits over their top edge, which is
// picture, not words the reel needs read. A synced recording keeps its place and the band covers it.
const bleeds = (s: ResolvedShot) => s.layout === "split" && ((s.visual?.kind === "image" && s.visual.frame === "none") || s.visual?.kind === "gallery" || s.visual?.kind === "float");

// A card's colour; on the light palette an ink card is black (Owain, 2026-11-13: "occasional black screens").
// On custom packs, `paper` pairs with `pack.colors.light.bg` so foreground (`pack.colors.light.ink`) always contrasts.
const bgOf = (s: ResolvedShot, p: Palette, pack: ResolvedStylePack, isCustom: boolean) =>
  s.layout === "diagram"
    ? p.diagram
    : s.layout === "card"
      ? { ink: p.card, paper: isCustom ? pack.colors.light.bg : C.paper, green: isCustom ? pack.colors.dark.bg : GREEN }[s.bg ?? "ink"]
      : p.stage;
// A split with `picture.place === "top"` runs b-roll in the top panel (optionally behind a dark glass
// overlay) while keeping the speaker in the bottom half.
const topPic = (s: ResolvedShot) => s.layout === "split" && s.picture?.place === "top";
const topGlassBox = (g: Geom, hooked: boolean) => {
  const pad = g.reel ? 64 : 36;
  const top = hooked ? g.hook.band + 12 : pad;
  const bottom = hooked ? (g.reel ? 40 : 24) : pad;
  return { left: 44, top, width: W - 88, height: g.panel - top - bottom };
};

// The speaker's layout in the house Speaker: split is the bottom half, over and full the whole frame.
const speakerLayout = (s: ResolvedShot): ResolvedShot["layout"] =>
  s.picture && !topPic(s) ? "media" : s.layout === "split" ? "split" : s.layout === "full" || s.layout === "over" ? "full" : "media";

// A b-roll shot for this shot's picture, looped, cropped to its box.
const Picture: React.FC<{ r: Resolved; s: ResolvedShot; first: boolean; time: number; g: Geom }> = ({ r, s, first, time, g }) => {
  if (!s.picture) return null;
  const top = topPic(s);
  const split = s.layout === "split" && !top;
  // Dimmed under big centre words; lighter under glass panels, whose frosting carries the contrast.
  const filter = s.layout === "full" ? "brightness(0.62)" : s.layout === "over" ? "brightness(0.85)" : top ? (s.visual ? "brightness(0.76)" : "brightness(0.92)") : undefined;
  // The opening push: the one eased move a reel gets (1.3x to 1x).
  const push = first ? lerp(1.3, 1, move(time, s.start, 0.7)) : 1;
  return (
    <div style={{ position: "absolute", left: 0, top: split ? g.foot : 0, width: W, height: top ? g.panel : split ? g.h - g.foot : g.h, overflow: "hidden" }}>
      <Video src={staticFile(`${r.slug}/${s.picture.src}`)} muted loop playbackRate={s.picture.rate} trimBefore={Math.round(s.picture.start * r.fps)} objectFit="cover" style={{ width: "100%", height: "100%", filter, scale: String(push) }} />
    </div>
  );
};

// The shot's visual in its layout's box: a custom diagram, or any other kind through the house view.
// Under the text hook a split's panel starts below the hook's band (a recording keeps its place and
// the band covers its top).
const Visual: React.FC<{ r: Resolved; s: ResolvedShot; time: number; hooked: boolean; g: Geom }> = ({ r, s, time, hooked, g }) => {
  const v = s.visual;
  const pal = usePalette();
  // A card draws its beats or list itself; a custom visual on a card is a designed card (egm-reel-v3's end).
  if (!v || (s.layout === "card" && v.kind !== "custom")) return null;
  // A capture sits in the panel as a window, with margins, so the page never touches the frame's edge.
  // On a split it keeps below Instagram's top bar (QC's safe area starts at y 96) and above the seam
  // caption, so a tall capture never runs under either.
  // Any other library kind (the house graphics, windows) gets the same safe panel on a split; a custom
  // diagram is drawn for the whole panel and keeps its own margins.
  // A synced screen recording fills the top half edge to edge, down to the seam.
  const top = hooked && s.layout === "split" ? g.hook.band : g.safe;
  const PANEL = g.panel, GLASS = g.glass, HB = g.hook.band;
  const box = (l: ResolvedShot["layout"]) => boxIn(l, g);
  // The kit's laid-out kinds (code, flow) size themselves to the box: on a split the safe panel, under
  // the glass its inside, full frame the middle of the frame clear of the caption.
  const laid = isLaid(v);
  const tg = topPic(s) ? topGlassBox(g, hooked) : undefined;
  const b = tg
    ? laid
      ? { left: tg.left + 36, top: tg.top + 28, width: tg.width - 72, height: tg.height - 56 }
      : v.kind === "custom"
        ? tg
        : { left: tg.left + 28, top: tg.top + 24, width: tg.width - 56, height: tg.height - 48 }
    : laid && !bleeds(s)
      ? s.layout === "split" ? { left: 60, top, width: W - 120, height: PANEL - 40 - top } : s.layout === "over" ? { left: GLASS.left + 48, top: GLASS.top + 48, width: GLASS.width - 96, height: GLASS.height - 96 } : { left: 60, top: g.y(220), width: W - 120, height: g.y(1180) }
      : bleeds(s) ? { left: 0, top: hooked ? HB : 0, width: W, height: PANEL - (hooked ? HB : 0) } : fillsPanel(s) ? box(s.layout) : v.kind === "image" ? { ...box(s.layout), left: 48, width: W - 96, ...(s.layout === "split" ? { top, height: PANEL - 40 - top } : {}) } : v.kind !== "custom" && s.layout === "split" ? { left: 60, top, width: W - 120, height: PANEL - 40 - top } : hooked && s.layout === "split" ? { left: 0, top, width: W, height: PANEL - top } : box(s.layout);
  const Custom = v.kind === "custom" ? CUSTOM[v.name] : undefined;
  return (
    <div style={{ position: "absolute", ...b, overflow: "visible" }}>
      {laid ? (
        // Inherit the active pack palette from Clean (already switched to the pack's dark palette on `over` shots).
        <PaletteContext.Provider value={pal}>
          <LaidView v={v} time={time} start={s.start} end={s.end} w={b.width} h={b.height} slug={r.slug} />
        </PaletteContext.Provider>
      ) : Custom && v.kind === "custom" ? (
        <Custom shot={s} time={time} props={v.props ?? {}} times={v.times ?? []} width={b.width} height={b.height} panel={s.layout !== "diagram"} />
      ) : (
        <VisualView slug={r.slug} shot={s} time={time} w={b.width} h={b.height} v={v} />
      )}
    </div>
  );
};

export const Clean: React.FC<Resolved> = (r) => {
  const pack = r.pack ?? DEFAULT_PACK;
  const time = useCurrentFrame() / r.fps;
  const g = geom(useVideoConfig().height);
  const { y, size: sz } = g;
  const GLASS = g.glass, BAND = g.band;
  const { shot } = shotAt(r.shots, time);
  const words = useMemo(() => r.chunks.flatMap((c) => c.words), [r.chunks]);
  const chunks = useMemo(() => chunkClean(words), [words]);
  const editorialChunks = useMemo(() => (pack.layout.captions === "editorial" ? chunkEditorial(words) : []), [words, pack.layout.captions]);
  const faceless = !r.video && !r.cut && !r.standIn;
  const palMode = r.palette ?? pack.layout.defaultPalette;
  const lightPal = packToCleanPalette(pack, "light");
  const darkPal = packToCleanPalette(pack, "forest");
  const basePal = palMode === "forest" ? darkPal : lightPal;
  const packBrand = packToBrand(pack);
  const soft = packBrand ? { ...DEFAULT_SOFT_THEME, brand: packBrand } : DEFAULT_SOFT_THEME;
  const isCustomColors = !!packBrand;
  const pal = isCustomColors && shot?.tone ? (shot.tone === "dark" ? darkPal : lightPal) : basePal;
  const customTrack = pack.typography.displayTracking !== DEFAULT_PACK.typography.displayTracking ? `${pack.typography.displayTracking}em` : undefined;
  const disp = (size: number): React.CSSProperties => ({
    ...display(size),
    fontFamily: pack.typography.displayFamily,
    fontWeight: pack.typography.displayWeight,
    ...(customTrack ? { letterSpacing: customTrack } : {}),
    textTransform: pack.typography.displayCase,
  });
  if (!shot) return <AbsoluteFill style={{ background: basePal.stage }} />;

  const paper = shot.layout === "card" && shot.bg === "paper";
  const onStage = shot.layout === "split" || shot.layout === "diagram";
  const darkSurface = shot.layout === "card" ? !paper : shot.layout === "full" || shot.layout === "over" ? true : pal.name === "forest";
  const ink = isCustomColors
    ? onStage
      ? pal.text
      : paper
        ? pack.colors.light.ink
        : pack.colors.dark.ink
    : paper || (onStage && pal.name === "light")
      ? INK
      : onStage
        ? pal.text
        : WHITE;
  const mutedInk = darkSurface ? pack.colors.dark.muted : pack.colors.light.muted;
  const accentColor = darkSurface ? pack.colors.dark.accent : pack.colors.light.accent;
  const glass = shot.layout === "over";
  const v = shot.visual;

  // Card beats: one word at a time, each until the next.
  const beats = shot.layout === "card" && v?.kind === "beats" ? v : undefined;
  const bt = beats?.times ?? [];
  const bi = beats ? beats.items.findIndex((_, i) => time >= (bt[i] ?? shot.start) && (i + 1 >= beats.items.length || time < (bt[i + 1] ?? Infinity))) : -1;
  const beat = beats && bi >= 0 ? { ...beats.items[bi], at: bt[bi] ?? shot.start } : undefined;
  const lineAt = beats?.line ? (bt[beats.items.length] ?? shot.start) : Infinity;
  // A bracketed list on a card: the header, then items stacking on their words.
  const list = shot.layout === "card" && v?.kind === "list" ? v : undefined;
  const hit = shot.hit && time >= shot.hit.at && time < shot.hit.until ? shot.hit : undefined;

  // The caption: one chunk, sized by weight, placed by the layout. Hidden under any other text.
  const editorial = pack.layout.captions === "editorial";
  const ch = editorial ? undefined : [...chunks].reverse().find((c) => c.start <= time + 0.02);
  const next = ch ? chunks[chunks.indexOf(ch) + 1] : undefined;
  const ech = editorial ? [...editorialChunks].reverse().find((c) => c.start <= time + 0.02) : undefined;
  const enext = ech ? editorialChunks[editorialChunks.indexOf(ech) + 1] : undefined;
  const activeEnd = editorial ? (ech ? Math.min(enext?.start ?? Infinity, ech.end + 0.5) : -1) : (ch ? Math.min(next?.start ?? Infinity, ch.end + 0.5) : -1);
  // A custom card that carries the words itself (props.caption false) has no caption over it.
  const quiet = v?.kind === "custom" && v.props?.caption === false;
  const capOn = r.captions && (editorial ? !!ech : !!ch) && time < activeEnd && !hit && !beat && !list && !quiet;
  const cp = (() => {
    const ed = sz(76);
    switch (shot.layout) {
      // In the band, centred: on the stage colour, clear of the panel and the footage.
      case "split": {
        const s = editorial ? ed : sz(100);
        return { y: BAND.top + (BAND.height - s) / 2, size: s };
      }
      case "over": return { y: GLASS.top + GLASS.height + y(120), size: editorial ? ed : sz(92) };
      case "diagram": return shot.inside ? { y: y(960) - sz(52), size: sz(editorial ? 68 : 76) } : { y: y(1520), size: editorial ? ed : sz(84) };
      case "card": return { y: y(900), size: editorial ? ed : sz(120) };
      // In the middle of the frame, where a hit lands.
      default: return { y: g.low, size: editorial ? ed : sz(130) };
    }
  })();
  // On a split the hit sits on the seam like the caption, and a tag stacks it upward: nothing but the
  // seam word crosses onto the speaker's panel.
  // On a split the hit sits in the band, a little smaller, with its tag above it in the panel.
  const split = shot.layout === "split";
  const hitSize = sz(split ? (editorial ? 116 : 150) : (editorial ? 140 : 176));
  const hitY = glass ? GLASS.top + GLASS.height + y(90) : shot.layout === "diagram" ? y(1560) : split ? BAND.top + (BAND.height - hitSize) / 2 : g.low - 10;

  return (
    <StylePackProvider pack={pack}>
    <SoftThemeContext.Provider value={soft}>
    <PaletteContext.Provider value={pal}>
    <AbsoluteFill className={`pack-${pack.id}`} style={{ background: bgOf(shot, pal, pack, isCustomColors) }}>
      <StageSurface pack={pack} tone={darkSurface ? "dark" : "light"} faint={darkSurface ? darkPal.faint : lightPal.faint} isCard={shot.layout === "card"} />
      {/* One continuous speaker video, never unmounted; hidden where a picture or card covers it. */}
      {!faceless && <Speaker r={{ ...r, split: "half" }} shot={{ ...shot, layout: speakerLayout(shot) }} time={time} frameH={g.h} />}
      {shot.layout === "full" && !shot.picture && !faceless && <AbsoluteFill style={{ background: "linear-gradient(transparent 50%, rgba(0,0,0,0.3) 75%, rgba(0,0,0,0.45))" }} />}

      {r.shots.map((s, i) =>
        s.picture ? (
          <Sequence key={`p${i}`} from={Math.round(s.start * r.fps)} durationInFrames={Math.max(1, Math.round((s.end - s.start) * r.fps))} premountFor={15} name={`${i + 1} picture`}>
            <Picture r={r} s={s} first={i === 0} time={time} g={g} />
          </Sequence>
        ) : null,
      )}

      {glass && <div style={{ position: "absolute", ...GLASS, borderRadius: 32, background: "rgba(12,18,15,0.66)", backdropFilter: "blur(28px) saturate(1.1)", border: "1.5px solid rgba(245,245,242,0.14)" }} />}
      {topPic(shot) && shot.visual && <div style={{ position: "absolute", ...topGlassBox(g, underHook(r, shot)), borderRadius: 28, background: "rgba(12,18,15,0.68)", backdropFilter: "blur(24px) saturate(1.1)", border: "1.5px solid rgba(245,245,242,0.14)" }} />}
      {r.shots.map((s, i) => {
        if (!s.visual || s.keep || (s.layout === "card" && s.visual.kind !== "custom")) return null;
        const last = lastKept(r.shots, i);
        const from = Math.round(s.start * r.fps);
        const end = r.shots[last].end;
        const visPal = s.layout === "over" || topPic(s) ? darkPal : isCustomColors && s.tone ? (s.tone === "dark" ? darkPal : lightPal) : basePal;
        return (
          <Sequence key={`v${i}`} from={from} durationInFrames={Math.max(1, Math.round(end * r.fps) - from)} premountFor={15} name={`${i + 1} ${s.layout} ${s.visual.kind}`}>
            <ShotTransition time={time} start={s.start} end={end} pack={pack}>
              <PaletteContext.Provider value={visPal}>
                <Visual r={r} s={{ ...s, end }} time={time} hooked={underHook(r, s)} g={g} />
              </PaletteContext.Provider>
            </ShotTransition>
          </Sequence>
        );
      })}

      {shot.chip && <Chip t={time} at={shot.chip.at} name={shot.chip.name} y={glass ? GLASS.top + 36 : underHook(r, shot) ? g.hook.band : g.chip} />}

      {shot.title && (
        <div style={{ position: "absolute", left: 0, right: 0, top: y(300), ...disp(sz(104)), color: ink }}>
          <div style={{ textAlign: "center" }}><Typed s={shot.title.lines[0]} t={time} at={shot.title.at} per={0.05} /></div>
          <div style={{ textAlign: "center" }}><Typed s={shot.title.lines[1]} t={time} at={shot.title.at + shot.title.lines[0].length * 0.05 + 0.1} per={0.045} /></div>
        </div>
      )}

      {list && (
        <>
          {list.title && <Center y={y(640)} style={{ ...disp(sz(96)), color: ink, ...blurIn(time, shot.start) }}><StyledLine text={list.title} pack={pack} accent={accentColor} ink={ink} muted={mutedInk} dark={darkSurface} /></Center>}
          {list.items.map((it, i) => (
            <Center key={i} y={y(800) + i * sz(150)} style={{ ...disp(sz(110)), color: ink, ...blurIn(time, list.times?.[i] ?? shot.start + i * 0.12) }}><StyledLine text={it.text} pack={pack} accent={accentColor} ink={ink} muted={mutedInk} dark={darkSurface} /></Center>
          ))}
        </>
      )}

      {beat && (() => {
        const raw = editorial && beats ? Math.min(...beats.items.map(beatSize)) : beatSize(beat);
        const size = sz(raw);
        return (
          <Center y={g.h / 2 - size * 0.62} style={{ ...disp(size), color: ink, ...(beat.cased ? { textTransform: "none" as const } : {}), ...(!beat.typed && editorial ? blurIn(time, beat.at) : {}) }}>
            {beat.typed ? <Typed s={beat.text} t={time} at={beat.at} per={0.05} /> : <StyledLine text={beat.text} pack={pack} accent={accentColor} ink={ink} muted={mutedInk} dark={darkSurface} time={time} at={beat.at} />}
          </Center>
        );
      })()}
      {beats?.line && time >= lineAt && <Center y={y(1150)} style={{ ...disp(sz(64)), color: editorial ? mutedInk : ink, fontWeight: editorial ? 400 : pack.typography.displayWeight, ...blurIn(time, lineAt) }}><StyledLine text={beats.line.text} pack={pack} accent={accentColor} ink={ink} muted={mutedInk} dark={darkSurface} time={time} at={lineAt} /></Center>}

      {hit && (
        <>
          <Center y={hitY} style={{ ...disp(hitSize), color: ink }}>
            {pack.typography.accentStyle === "selection" && /[*_]/.test(hit.text)
              ? <StyledLine text={hit.text} pack={pack} accent={accentColor} ink={ink} muted={mutedInk} dark={darkSurface} time={time} at={hit.at} />
              : <Typed s={hit.text} t={time} at={hit.at} per={0.045} />}
          </Center>
          {hit.tag && (
            <Center y={split ? hitY - sz(104) : hitY + sz(150)} style={{ ...disp(sz(84)), color: editorial ? mutedInk : ink, ...(editorial ? packSerifAccent(pack, mutedInk, "1em") : {}) }}>
              <Typed s={hit.tag} t={time} at={hit.at + hit.text.length * 0.045 + 0.05} per={0.04} />
            </Center>
          )}
        </>
      )}

      {/* The caption band: the stage colour, no grid, a hairline at its top edge. */}
      {split && <div data-qc="band" style={{ position: "absolute", left: 0, top: BAND.top, width: W, height: BAND.height, background: pal.stage, borderTop: `2px solid ${pal.faint}` }} />}

      <Hook r={r} shot={shot} time={time} faceless={faceless} g={g.reel ? undefined : { ...g.hook, h: g.h }} />

      {capOn && editorial && ech && (
        <Center y={cp.y} style={{ lineHeight: 1.05, ...(shot.layout === "full" ? { textShadow: "0 2px 24px rgba(0,0,0,0.65)" } : {}) }}>
          <EditorialCaption chunk={ech} time={time} size={cp.size} pack={pack} ink={ink} muted={mutedInk} accent={accentColor} dark={darkSurface} hasExplicitAccents={words.some((w) => w.accent)} />
        </Center>
      )}
      {capOn && !editorial && ch && (() => {
        const size = ch.small ? cp.size * 0.6 : cp.size;
        return (
          <Center y={cp.y} style={{ ...disp(size), color: ink, marginTop: ch.small ? cp.size * 0.25 : 0 }}>
            {ch.text}
          </Center>
        );
      })()}


      <Soundtrack r={r} />
    </AbsoluteFill>
    </PaletteContext.Provider>
    </SoftThemeContext.Provider>
    </StylePackProvider>
  );
};
