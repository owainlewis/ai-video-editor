// Runtime Style Pack provider, stage surface renderer (images, textures, patterns, grain),
// and composable Remotion motion & transition primitives.
import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, staticFile } from "remotion";
import { DEFAULT_PACK, type ResolvedStylePack } from "../engine/pack";
import type { Brand } from "../styles/brands";
import type { Palette } from "./clean/kit";
import type { EditorialChunk } from "./clean/text";
import { clamp } from "./theme";

export const PackContext = React.createContext<ResolvedStylePack>(DEFAULT_PACK);
export const usePack = (): ResolvedStylePack => React.useContext(PackContext);

export function packAsset(pack: ResolvedStylePack, rel?: string): string | undefined {
  if (!rel) return undefined;
  const resolved = pack.assetUrls[rel] ?? (/^(https?|data):/.test(rel) || rel.startsWith("/") ? rel : undefined);
  if (!resolved) return undefined;
  return /^(https?|data):/.test(resolved) || resolved.startsWith("/") ? resolved : staticFile(resolved);
}

// Convert a style pack into the Brand token shape consumed by Wide / SoftThemeContext whenever
// its colors or sans font diverge from DEFAULT_PACK (including edits to styles/ivory-clean/pack.yaml).
export function packToBrand(pack: ResolvedStylePack): Brand | undefined {
  const sameColors = JSON.stringify(pack.colors) === JSON.stringify(DEFAULT_PACK.colors);
  const sameFont = pack.typography.sans === DEFAULT_PACK.typography.sans;
  if (sameColors && sameFont) return undefined;
  const k = pack.colors.kitLight;
  return {
    name: pack.name,
    light: pack.colors.light,
    dark: pack.colors.dark,
    kit: {
      stage: k.stage,
      diagram: k.diagram,
      card: k.card,
      text: k.text,
      line: k.line,
      accent: k.accent,
      dim: k.dim,
      faint: k.faint,
      node: k.node ?? {
        fill: pack.colors.light.card,
        sub: pack.colors.light.muted,
        accentFill: pack.colors.light.chip,
      },
    },
    font: pack.typography.sans,
  };
}

// Build the Clean kit's Palette object from a resolved pack for either light or dark ("forest") mode.
export function packToCleanPalette(pack: ResolvedStylePack, mode: "light" | "forest"): Palette {
  const src = mode === "forest" ? pack.colors.kitDark : pack.colors.kitLight;
  return {
    name: mode,
    stage: src.stage,
    diagram: src.diagram,
    card: src.card,
    text: src.text,
    line: src.line,
    accent: src.accent,
    dim: src.dim,
    faint: src.faint,
    ...(src.node ? { node: src.node } : {}),
  };
}

// Inject @font-face declarations for local pack fonts and font-family overrides whenever typography
// differs from DEFAULT_PACK (including edits to styles/ivory-clean/pack.yaml).
// Memoized so frame ticks never touch the <style> node and cause font-load flicker in live preview.
const PackFonts = React.memo<{ pack: ResolvedStylePack }>(
  ({ pack }) => {
    const rules: string[] = [];
    for (const f of pack.typography.fonts) {
      const url = packAsset(pack, f.src);
      if (!url) continue;
      rules.push(
        `@font-face{font-family:"${f.family}";src:url("${url}");font-weight:${f.weight};font-style:${f.style};font-display:block;}`,
      );
    }
    const scope = `.pack-${pack.id}`;
    if (pack.typography.sans !== DEFAULT_PACK.typography.sans) {
      rules.push(`${scope} [style*="Helvetica"]{font-family:${pack.typography.sans}!important}`);
    }
    if (pack.typography.accentStyle === "colour") {
      rules.push(`${scope} [style*="Signifier"]{font-family:${pack.typography.sans}!important;font-style:normal!important;font-weight:inherit!important}`);
    } else if (pack.typography.serif !== DEFAULT_PACK.typography.serif) {
      rules.push(`${scope} [style*="Signifier"]{font-family:${pack.typography.serif}!important}`);
    }
    if (pack.typography.code !== DEFAULT_PACK.typography.code) {
      rules.push(`${scope} [style*="SF Mono"],${scope} [style*="JetBrains Mono"]{font-family:${pack.typography.code}!important}`);
    }
    if (!rules.length) return null;
    return <style>{rules.join("\n")}</style>;
  },
  (a, b) => a.pack.id === b.pack.id && JSON.stringify(a.pack.typography) === JSON.stringify(b.pack.typography) && JSON.stringify(a.pack.assetUrls) === JSON.stringify(b.pack.assetUrls),
);

export const StylePackProvider: React.FC<{ pack?: ResolvedStylePack; children: React.ReactNode }> = ({ pack = DEFAULT_PACK, children }) => (
  <PackContext.Provider value={pack}>
    <PackFonts pack={pack} />
    {children}
  </PackContext.Provider>
);

// Pack-driven stage surface: optional backdrop image, geometric pattern (grid, dots, blueprint, paper),
// custom texture overlay, subtle film grain, and optional vignette.
export const StageSurface: React.FC<{
  pack: ResolvedStylePack;
  tone: "light" | "dark";
  faint: string;
  isCard?: boolean;
}> = ({ pack, tone, faint, isCard }) => {
  const s = pack.surface;
  const backdrop = packAsset(pack, tone === "dark" ? s.backdropDark ?? s.backdropLight : s.backdropLight);
  const texture = packAsset(pack, s.texture);

  const patternStyle: React.CSSProperties | undefined = (() => {
    if (s.pattern === "none") return undefined;
    if (s.pattern === "fine-grid") {
      return {
        backgroundImage: `linear-gradient(${faint} 1px, transparent 1px), linear-gradient(90deg, ${faint} 1px, transparent 1px)`,
        backgroundSize: "52px 52px",
        backgroundPosition: "26px 26px",
      };
    }
    if (isCard) return undefined;
    if (s.pattern === "grid") {
      return tone === "light"
        ? {
            backgroundImage: `linear-gradient(${faint} 1px, transparent 1px), linear-gradient(90deg, ${faint} 1px, transparent 1px)`,
            backgroundSize: "72px 72px",
            backgroundPosition: "36px 36px",
          }
        : undefined;
    }
    if (s.pattern === "dots") {
      return {
        backgroundImage: `radial-gradient(${faint} 2px, transparent 2px)`,
        backgroundSize: "40px 40px",
      };
    }
    if (s.pattern === "blueprint") {
      return {
        backgroundImage: `linear-gradient(${faint} 1px, transparent 1px), linear-gradient(90deg, ${faint} 1px, transparent 1px)`,
        backgroundSize: "96px 96px",
      };
    }
    return undefined;
  })();

  return (
    <>
      {backdrop && !isCard && (
        <AbsoluteFill style={{ opacity: s.backdropOpacity, pointerEvents: "none" }}>
          <Img src={backdrop} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </AbsoluteFill>
      )}
      {patternStyle && <AbsoluteFill style={{ ...patternStyle, pointerEvents: "none" }} />}
      {texture && (
        <AbsoluteFill style={{ opacity: s.textureOpacity, mixBlendMode: tone === "dark" ? "screen" : "multiply", pointerEvents: "none" }}>
          <Img src={texture} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
        </AbsoluteFill>
      )}
      {(s.grain > 0 || s.pattern === "paper") && (
        <AbsoluteFill style={{ opacity: Math.max(s.grain, s.pattern === "paper" ? 0.045 : 0), mixBlendMode: tone === "dark" ? "screen" : "multiply", pointerEvents: "none" }}>
          <svg width="100%" height="100%">
            <filter id={`pack-grain-${pack.id}`}>
              <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" stitchTiles="stitch" />
            </filter>
            <rect width="100%" height="100%" filter={`url(#pack-grain-${pack.id})`} />
          </svg>
        </AbsoluteFill>
      )}
      {s.vignette > 0 && (
        <AbsoluteFill
          style={{
            background: `radial-gradient(circle at 50% 50%, transparent 48%, rgba(0,0,0,${s.vignette}) 100%)`,
            pointerEvents: "none",
          }}
        />
      )}
    </>
  );
};

// Composable Remotion shot transition wrapper driven by pack.motion.transition.
export const ShotTransition: React.FC<{
  time: number;
  start: number;
  end: number;
  pack?: ResolvedStylePack;
  children: React.ReactNode;
}> = ({ time, start, end, pack: explicitPack, children }) => {
  const ctxPack = usePack();
  const pack = explicitPack ?? ctxPack;
  const { kind, duration } = pack.motion.transition;
  if (kind === "hard-cut" || duration <= 0) return <>{children}</>;

  const easing = Easing.bezier(...pack.motion.ease);
  const enter = interpolate(time, [start, start + duration], [0, 1], { ...clamp, easing });
  const leave =
    pack.motion.exit === "cut"
      ? 1
      : interpolate(time, [Math.max(start, end - duration), end], [1, 0], { ...clamp, easing });
  const p = Math.min(enter, leave);

  const style: React.CSSProperties = (() => {
    switch (kind) {
      case "cross-fade":
        return { opacity: p };
      case "slide-up":
        return { opacity: p, transform: `translateY(${(1 - enter) * 48}px)` };
      case "slide-left":
        return { opacity: p, transform: `translateX(${(1 - enter) * 64}px)` };
      case "whip-pan":
        return {
          opacity: p,
          transform: `translateX(${(1 - enter) * 140}px)`,
          filter: enter < 0.99 ? `blur(${(1 - enter) * 14}px)` : undefined,
        };
      case "flash":
        return {
          opacity: p,
          filter: enter < 0.99 ? `brightness(${1 + (1 - enter) * 0.85})` : undefined,
        };
      case "zoom-cut":
        return {
          opacity: p,
          transform: `scale(${1 + (1 - enter) * 0.08})`,
        };
      default:
        return {};
    }
  })();

  return <AbsoluteFill style={style}>{children}</AbsoluteFill>;
};

// Design-canvas selection frame with diagonal circular anchor handles (inspired by Figma/vector editors).
// Optional `p` (0..1) sweeps the selection frame in left-to-right and pops the anchor handles without shifting text.
export const SelectionBox: React.FC<{
  accent: string;
  color: string;
  dark?: boolean;
  p?: number;
  children: React.ReactNode;
}> = ({ accent, color, dark, p = 1, children }) => {
  const frameP = Math.max(0, Math.min(1, p));
  const dotP = Math.max(0, Math.min(1, (frameP - 0.45) / 0.55));
  const dot: React.CSSProperties = {
    position: "absolute",
    width: 11,
    height: 11,
    borderRadius: 999,
    background: "#FFFFFF",
    border: `2.5px solid ${accent}`,
    boxSizing: "border-box",
    pointerEvents: "none",
    opacity: dotP,
    transform: `scale(${(0.4 + dotP * 0.6).toFixed(3)})`,
  };
  return (
    <span
      style={{
        position: "relative",
        display: "inline-block",
        padding: "0.01em 0.18em 0.05em",
        margin: "0 0.04em",
        color,
        fontWeight: 700,
        letterSpacing: "-0.045em",
        lineHeight: 1.04,
        verticalAlign: "baseline",
      }}
    >
      <span
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: 8,
          border: `2.5px solid ${accent}`,
          background: `color-mix(in srgb, ${accent} ${dark ? "18%" : "11%"}, transparent)`,
          opacity: frameP,
          transform: `scaleX(${(0.12 + frameP * 0.88).toFixed(3)})`,
          transformOrigin: "left center",
          pointerEvents: "none",
        }}
      />
      <span style={{ position: "relative" }}>{children}</span>
      <span style={{ ...dot, top: -6, left: -6 }} />
      <span style={{ ...dot, bottom: -6, right: -6 }} />
    </span>
  );
};

// Editorial serif italic style driven by the active pack's serif token.
export const packSerifAccent = (pack: ResolvedStylePack, color: string, scale = "1.18em"): React.CSSProperties => ({
  fontFamily: pack.typography.serif,
  fontStyle: "italic",
  fontWeight: 400,
  fontSize: scale,
  letterSpacing: "-0.025em",
  paddingRight: "0.08em",
  color,
});

// Inline *selection* and _italic_ spans inside card beats/hits on editorial/selection packs.
export const StyledLine: React.FC<{
  text: string;
  pack: ResolvedStylePack;
  accent: string;
  ink: string;
  muted: string;
  dark: boolean;
  time?: number;
  at?: number;
}> = ({ text, pack, accent, ink, muted, dark, time, at }) => {
  if (pack.typography.accentStyle !== "selection" || !/[*_]/.test(text)) return <>{text}</>;
  const parts = text.split(/(\*[^*]+\*|_[^_]+_)/g).filter(Boolean);
  const easing = Easing.bezier(...pack.motion.ease);
  const boxP = time !== undefined && at !== undefined ? interpolate(time, [at + 0.06, at + 0.34], [0, 1], { ...clamp, easing }) : 1;
  return (
    <>
      {parts.map((part, i) => {
        if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
          return <SelectionBox key={i} accent={accent} color={ink} dark={dark} p={boxP}>{part.slice(1, -1)}</SelectionBox>;
        }
        if (part.startsWith("_") && part.endsWith("_") && part.length > 2) {
          return <span key={i} style={packSerifAccent(pack, ink, "1.18em")}>{part.slice(1, -1)}</span>;
        }
        return <span key={i} style={{ fontWeight: 400, color: muted }}>{part}</span>;
      })}
    </>
  );
};

// Editorial mixed-weight caption line: muted regular connective words, crisp bold focal words,
// condensed serif italic on accented words, cobalt selection frame on acronyms/numbers.
// All words stay in fixed slots for the life of the chunk with a constant GPU filter layer so
// words never jump sideways or flicker when their blur settles.
export const EditorialCaption: React.FC<{
  chunk: EditorialChunk;
  time: number;
  size: number;
  pack: ResolvedStylePack;
  ink: string;
  muted: string;
  accent: string;
  dark: boolean;
  hasExplicitAccents: boolean;
}> = ({ chunk, time, size, pack, ink, muted, accent, dark, hasExplicitAccents }) => {
  const focalIdx = chunk.words.reduce((last, w, idx) => (!w.small ? idx : last), -1);
  const easing = Easing.bezier(...pack.motion.ease);
  const track = `${pack.typography.displayTracking}em`;

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "baseline",
        justifyContent: "center",
        flexWrap: "nowrap",
        gap: "0.21em",
        fontFamily: pack.typography.sans,
        fontSize: size,
        lineHeight: 1.04,
        letterSpacing: track,
        textTransform: "none",
        transform: "translateZ(0)",
      }}
    >
      {chunk.words.map((w, idx) => {
        const start = idx === 0 ? w.start - 0.03 : w.start - 0.02;
        const p = interpolate(time, [start, start + 0.12], [0, 1], { ...clamp, easing });
        const blur = ((1 - p) * 6).toFixed(2);
        const reveal: React.CSSProperties = {
          opacity: p,
          filter: `blur(${blur}px)`,
          willChange: "opacity, filter",
          transform: "translateZ(0)",
        };
        const isBox = w.acronym && !w.small;
        const isItalic = !isBox && (w.accent || (!hasExplicitAccents && idx === focalIdx && chunk.index % 3 === 1));
        if (isBox) {
          const boxP = interpolate(time, [w.start, w.start + 0.22], [0, 1], { ...clamp, easing });
          return (
            <span key={idx} style={reveal}>
              <SelectionBox accent={accent} color={ink} dark={dark} p={boxP}>{w.text}</SelectionBox>
            </span>
          );
        }
        if (isItalic) {
          return <span key={idx} style={{ ...reveal, ...packSerifAccent(pack, ink, "1.22em") }}>{w.text}</span>;
        }
        if (w.small) {
          return <span key={idx} style={{ ...reveal, fontWeight: 400, letterSpacing: `${Math.max(-0.04, pack.typography.displayTracking * 0.78)}em`, color: muted }}>{w.text}</span>;
        }
        return <span key={idx} style={{ ...reveal, fontWeight: 700, color: ink }}>{w.text}</span>;
      })}
    </span>
  );
};
