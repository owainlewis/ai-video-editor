// Portable Edit Style Packs: declarative config for colors, typography, surfaces/images,
// layout, Remotion motion & transitions, audio/SFX defaults, and QC pacing rules.
// Pure module: imports only zod so it works identically in engine, media, server, and Remotion.
import { z } from "zod";

export const ToneColors = z.object({
  bg: z.string(),
  card: z.string(),
  chip: z.string(),
  ink: z.string(),
  muted: z.string(),
  faint: z.string(),
  line: z.string(),
  accent: z.string(),
  accentText: z.string(),
  shadow: z.string(),
});
export type ToneColors = z.infer<typeof ToneColors>;

export const KitColors = z.object({
  stage: z.string(),
  diagram: z.string(),
  card: z.string(),
  text: z.string(),
  line: z.string(),
  accent: z.string(),
  dim: z.string(),
  faint: z.string(),
  node: z
    .object({
      fill: z.string(),
      sub: z.string(),
      accentFill: z.string(),
    })
    .optional(),
});
export type KitColors = z.infer<typeof KitColors>;

export const FontFace = z.object({
  family: z.string().min(1),
  // Relative to pack folder (e.g. "fonts/Signifier-Italic.woff2") or a Google Font / URL.
  src: z.string().min(1),
  weight: z.union([z.string(), z.number()]).default(400),
  style: z.enum(["normal", "italic"]).default("normal"),
});
export type FontFace = z.infer<typeof FontFace>;

export const EntranceKind = z.enum(["blur-rise", "slide-up", "scale-pop", "fade", "cut"]);
export const ExitKind = z.enum(["cut", "fade", "blur-out"]);
export const TransitionKind = z.enum(["hard-cut", "cross-fade", "slide-up", "slide-left", "whip-pan", "flash", "zoom-cut"]);
export const SurfacePattern = z.enum(["none", "grid", "fine-grid", "dots", "blueprint", "paper"]);
export const CaptionStyle = z.enum(["keyword", "chunk", "pill", "clean", "editorial"]);

export const StylePack = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/, "pack id must be lowercase letters, numbers, and hyphens"),
  name: z.string().min(1),
  description: z.string().default(""),
  extends: z.string().optional(),

  colors: z.object({
    light: ToneColors,
    dark: ToneColors,
    kitLight: KitColors,
    kitDark: KitColors,
    split: z.object({
      line: z.string(),
      shadow: z.string(),
      highlight: z.string(),
    }),
    terminal: z.string(),
    onAccent: z.string(),
  }),

  typography: z.object({
    sans: z.string(),
    serif: z.string(),
    label: z.string(),
    code: z.string(),
    displayFamily: z.string(),
    displayWeight: z.number().int().min(100).max(900),
    displayTracking: z.number(),
    displayLeading: z.number(),
    displayCase: z.enum(["none", "lowercase", "uppercase"]).default("lowercase"),
    accentStyle: z.enum(["italic", "colour", "highlight", "selection"]).default("italic"),
    fonts: z.array(FontFace).default([]),
  }),

  surface: z.object({
    pattern: SurfacePattern.default("grid"),
    // Optional pack-relative asset paths (e.g. "assets/bg-light.jpg", "assets/grain.png").
    backdropLight: z.string().optional(),
    backdropDark: z.string().optional(),
    backdropOpacity: z.number().min(0).max(1).default(1),
    texture: z.string().optional(),
    textureOpacity: z.number().min(0).max(1).default(0.08),
    grain: z.number().min(0).max(0.5).default(0),
    vignette: z.number().min(0).max(0.8).default(0),
    logo: z.string().optional(),
    coverBackdrop: z.string().optional(),
  }),

  layout: z.object({
    defaultPalette: z.enum(["light", "forest"]).default("light"),
    defaultTheme: z.enum(["light", "dark", "black"]).default("light"),
    split: z.enum(["half", "inset"]).default("half"),
    splitRatio: z.tuple([z.number(), z.number(), z.number()]).default([0.45, 0.1, 0.45]),
    radius: z.number().min(0).max(48).default(6),
    cardRadius: z.number().min(0).max(48).default(26),
    captions: CaptionStyle.default("clean"),
    chapter: z.enum(["glow", "stack"]).default("stack"),
    chart: z.enum(["framed", "bare"]).default("bare"),
    grade: z
      .object({
        brightness: z.number().default(1),
        contrast: z.number().default(1),
        saturate: z.number().default(1),
      })
      .default({ brightness: 1, contrast: 1, saturate: 1 }),
  }),

  motion: z.object({
    entrance: EntranceKind.default("blur-rise"),
    exit: ExitKind.default("cut"),
    transition: z
      .object({
        kind: TransitionKind.default("hard-cut"),
        duration: z.number().min(0).max(1.5).default(0),
      })
      .default({ kind: "hard-cut", duration: 0 }),
    ease: z.tuple([z.number(), z.number(), z.number(), z.number()]).default([0.16, 1, 0.3, 1]),
    enter: z.number().min(0.02).max(1.5).default(0.18),
    settle: z.number().min(0.05).max(2).default(0.46),
    stagger: z.number().min(0).max(0.5).default(0.08),
    blur: z.number().min(0).max(32).default(8),
    rise: z.number().min(0).max(120).default(18),
  }),

  audio: z.object({
    music: z
      .object({
        track: z.string().optional(),
        mood: z.enum(["focus", "uplift", "dark"]).default("focus"),
        start: z.number().min(0).default(0),
        under: z.number().min(0).default(11),
        openingOnly: z.boolean().default(false),
      })
      .default({ mood: "focus", start: 0, under: 11, openingOnly: false }),
    sfx: z
      .object({
        gainOffset: z.number().min(-24).max(12).default(0),
        map: z.record(z.string(), z.string()).default({}),
      })
      .default({ gainOffset: 0, map: {} }),
  }),

  rules: z.object({
    maxStaticSeconds: z.number().min(0.5).max(15).default(2),
    maxCardSeconds: z.number().min(1).max(20).default(4),
    hookMaxSeconds: z.number().min(1).max(10).default(5),
    allowVisuals: z.array(z.string()).optional(),
    forbidVisuals: z.array(z.string()).default([]),
  }),
});

export type StylePack = z.infer<typeof StylePack>;

// Partial input schema allowed in pack.yaml when `extends` is used (or when relying on defaults).
export const StylePackInput = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/, "pack id must be lowercase letters, numbers, and hyphens"),
  name: z.string().min(1).optional(),
  description: z.string().optional(),
  extends: z.string().optional(),
  colors: z
    .object({
      light: ToneColors.partial().optional(),
      dark: ToneColors.partial().optional(),
      kitLight: KitColors.partial().optional(),
      kitDark: KitColors.partial().optional(),
      split: z.object({ line: z.string().optional(), shadow: z.string().optional(), highlight: z.string().optional() }).optional(),
      terminal: z.string().optional(),
      onAccent: z.string().optional(),
    })
    .optional(),
  typography: StylePack.shape.typography.partial().optional(),
  surface: StylePack.shape.surface.partial().optional(),
  layout: z
    .object({
      defaultPalette: z.enum(["light", "forest"]).optional(),
      defaultTheme: z.enum(["light", "dark", "black"]).optional(),
      split: z.enum(["half", "inset"]).optional(),
      splitRatio: z.tuple([z.number(), z.number(), z.number()]).optional(),
      radius: z.number().min(0).max(48).optional(),
      cardRadius: z.number().min(0).max(48).optional(),
      captions: CaptionStyle.optional(),
      chapter: z.enum(["glow", "stack"]).optional(),
      chart: z.enum(["framed", "bare"]).optional(),
      grade: z.object({ brightness: z.number().optional(), contrast: z.number().optional(), saturate: z.number().optional() }).optional(),
    })
    .optional(),
  motion: z
    .object({
      entrance: EntranceKind.optional(),
      exit: ExitKind.optional(),
      transition: z.object({ kind: TransitionKind.optional(), duration: z.number().min(0).max(1.5).optional() }).optional(),
      ease: z.tuple([z.number(), z.number(), z.number(), z.number()]).optional(),
      enter: z.number().min(0.02).max(1.5).optional(),
      settle: z.number().min(0.05).max(2).optional(),
      stagger: z.number().min(0).max(0.5).optional(),
      blur: z.number().min(0).max(32).optional(),
      rise: z.number().min(0).max(120).optional(),
    })
    .optional(),
  audio: z
    .object({
      music: z
        .object({
          track: z.string().optional(),
          mood: z.enum(["focus", "uplift", "dark"]).optional(),
          start: z.number().min(0).optional(),
          under: z.number().min(0).optional(),
          openingOnly: z.boolean().optional(),
        })
        .optional(),
      sfx: z
        .object({
          gainOffset: z.number().min(-24).max(12).optional(),
          map: z.record(z.string(), z.string()).optional(),
        })
        .optional(),
    })
    .optional(),
  rules: StylePack.shape.rules.partial().optional(),
});
export type StylePackInput = z.infer<typeof StylePackInput>;

// Resolved pack written into build/edit.resolved.json and consumed by Remotion + QC.
export type ResolvedStylePack = StylePack & {
  // Resolved URLs or data URIs for pack assets (serveable in preview & render).
  assetUrls: Record<string, string>;
  // Editorial brief from styles/<id>/prompt.md, injected into editing agents.
  prompt?: string;
  // Pack-relative paths to reference images in styles/<id>/refs/.
  refs: string[];
};

// Exact mirror of the existing Ivory + Clean look so projects with no explicit pack render identically.
export const DEFAULT_PACK: ResolvedStylePack = {
  id: "ivory-clean",
  name: "Ivory Clean",
  description: "Warm paper light stage, deep pine green accent, bold Helvetica type, hard cuts, and crisp diagram lines.",
  colors: {
    light: {
      bg: "#F4F1EA",
      card: "#F4F1EA",
      chip: "#E9E4DA",
      ink: "#1A2622",
      muted: "#6F7772",
      faint: "#D0CABD",
      line: "rgba(26,38,34,0.14)",
      accent: "#213B34",
      accentText: "#213B34",
      shadow: "none",
    },
    dark: {
      bg: "#192E28",
      card: "#192E28",
      chip: "#263F38",
      ink: "#F7F3EC",
      muted: "#A9B6B0",
      faint: "#34504A",
      line: "rgba(247,243,236,0.16)",
      accent: "#B7CDBF",
      accentText: "#E9EFEA",
      shadow: "none",
    },
    kitLight: {
      stage: "#F6F6F3",
      diagram: "#F6F6F3",
      card: "#000000",
      text: "#123A2E",
      line: "#123A2E",
      accent: "#2F7550",
      dim: "rgba(18,58,46,0.42)",
      faint: "rgba(18,58,46,0.14)",
    },
    kitDark: {
      stage: "#0E1612",
      diagram: "#1D3832",
      card: "#0E1612",
      text: "#FFFFFF",
      line: "#F5F5F2",
      accent: "#B7CDBF",
      dim: "rgba(245,245,242,0.38)",
      faint: "rgba(245,245,242,0.14)",
    },
    split: {
      line: "rgba(26,38,34,0.12)",
      shadow: "none",
      highlight: "rgba(33,59,52,0.16)",
    },
    terminal: "#1A2622",
    onAccent: "#F7F3EC",
  },
  typography: {
    sans: '"Helvetica Neue", Helvetica, Arial, sans-serif',
    serif: 'Signifier, "Iowan Old Style", Georgia, serif',
    label: '"Helvetica Neue", Helvetica, Arial, sans-serif',
    code: '"SF Mono", "JetBrains Mono", Menlo, monospace',
    displayFamily: '"Helvetica Neue", Helvetica, Arial, sans-serif',
    displayWeight: 700,
    displayTracking: -0.03,
    displayLeading: 1.04,
    displayCase: "lowercase",
    accentStyle: "italic",
    fonts: [],
  },
  surface: {
    pattern: "grid",
    backdropOpacity: 1,
    textureOpacity: 0.08,
    grain: 0,
    vignette: 0,
  },
  layout: {
    defaultPalette: "light",
    defaultTheme: "light",
    split: "half",
    splitRatio: [0.45, 0.1, 0.45],
    radius: 6,
    cardRadius: 26,
    captions: "clean",
    chapter: "stack",
    chart: "bare",
    grade: { brightness: 1, contrast: 1, saturate: 1 },
  },
  motion: {
    entrance: "blur-rise",
    exit: "cut",
    transition: { kind: "hard-cut", duration: 0 },
    ease: [0.16, 1, 0.3, 1],
    enter: 0.18,
    settle: 0.46,
    stagger: 0.08,
    blur: 8,
    rise: 18,
  },
  audio: {
    music: { mood: "focus", start: 0, under: 11, openingOnly: false },
    sfx: { gainOffset: 0, map: {} },
  },
  rules: {
    maxStaticSeconds: 2,
    maxCardSeconds: 4,
    hookMaxSeconds: 5,
    forbidVisuals: [],
  },
  assetUrls: {},
  refs: [],
};

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === "object" && !Array.isArray(v);
}

// Pure deep merge for `extends` chains. Arrays replace rather than concatenate so overrides stay predictable.
export function deepMerge<T>(base: T, override: Record<string, unknown>): T {
  if (!isPlainObject(base)) return override as T;
  const out: Record<string, unknown> = { ...base };
  for (const [k, v] of Object.entries(override)) {
    if (v === undefined) continue;
    const prev = out[k];
    if (isPlainObject(prev) && isPlainObject(v)) out[k] = deepMerge(prev, v);
    else out[k] = v;
  }
  return out as T;
}

export function resolvePackData(base: StylePack, override: StylePackInput): StylePack {
  const merged = deepMerge(base, override as Record<string, unknown>);
  return StylePack.parse({
    ...merged,
    id: override.id,
    name: override.name ?? override.id,
    description: override.description ?? base.description,
    extends: override.extends,
  });
}
