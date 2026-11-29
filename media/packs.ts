// Disk discovery, loading, inheritance resolution, cloning, and image-based scaffolding
// for Edit Style Packs in styles/<id>/pack.yaml.
import { createHash } from "node:crypto";
import { copyFileSync, cpSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, resolve } from "node:path";
import { parse, stringify } from "yaml";
import { DEFAULT_PACK, resolvePackData, StylePackInput, type ResolvedStylePack, type StylePack } from "../engine/pack.ts";
import { isSafeName, ROOT, safePath } from "./tools.ts";

export const PACK_FILE = "pack.yaml";
export const stylesDir = (root = ROOT) => join(root, "styles");

export type StylePackSummary = {
  id: string;
  name: string;
  description: string;
  extends?: string;
  hasPrompt: boolean;
  refs: string[];
  hasSfx: boolean;
  hasMusic: boolean;
  dir: string;
};

export type LoadedPack = {
  pack: ResolvedStylePack;
  dir: string;
  // Ordered search directories (child first, then ancestors) for sfx and music lookup.
  sfxDirs: string[];
  musicDirs: string[];
  // Local filesystem paths for referenced pack assets, keyed by pack-relative path.
  assetFiles: Record<string, string>;
};

const ASSET_EXT = new Set([".png", ".jpg", ".jpeg", ".webp", ".svg", ".woff2", ".woff", ".ttf", ".otf"]);
const AUDIO_EXT = new Set([".wav", ".mp3", ".flac", ".ogg", ".m4a", ".aif", ".aiff", ".opus"]);
const MIME: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
};

function hasFilesWithExt(dir: string, exts: Set<string>): boolean {
  if (!existsSync(dir)) return false;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith(".")) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (hasFilesWithExt(p, exts)) return true;
    } else if (exts.has(extname(e.name).toLowerCase())) {
      return true;
    }
  }
  return false;
}

function listRelative(dir: string, exts: Set<string>, prefix = ""): string[] {
  if (!existsSync(dir)) return [];
  const out: string[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith(".")) continue;
    const rel = prefix ? `${prefix}/${e.name}` : e.name;
    const full = join(dir, e.name);
    if (e.isDirectory()) out.push(...listRelative(full, exts, rel));
    else if (exts.has(extname(e.name).toLowerCase())) out.push(rel);
  }
  return out.sort();
}

function readPackInput(dir: string, expectedId: string): StylePackInput {
  const file = join(dir, PACK_FILE);
  if (!existsSync(file)) throw new Error(`Style pack "${expectedId}" is missing ${PACK_FILE}`);
  let raw: unknown;
  try {
    raw = parse(readFileSync(file, "utf8")) ?? {};
  } catch (e) {
    throw new Error(`styles/${expectedId}/${PACK_FILE} is not valid YAML: ${(e as Error).message.split("\n")[0]}`);
  }
  const obj = raw && typeof raw === "object" && !Array.isArray(raw) ? { id: expectedId, ...(raw as Record<string, unknown>) } : raw;
  const parsed = StylePackInput.safeParse(obj);
  if (!parsed.success) {
    const what = parsed.error.issues.map((i) => `${i.path.join(".") || "(top)"}: ${i.message}`).join("; ");
    throw new Error(`styles/${expectedId}/${PACK_FILE} has a problem: ${what}`);
  }
  return parsed.data;
}

// Inline small assets (SVG/textures/images <= 512 KB) as data URLs so both the browser player and
// headless Remotion export can render them without extra server routes; larger assets use /style-assets/.
function resolveAssetUrl(packId: string, packDir: string, rel: string): string | undefined {
  if (/^(https?|data):/.test(rel)) return rel;
  const full = safePath(packDir, rel);
  if (!full || !existsSync(full)) return undefined;
  const ext = extname(full).toLowerCase();
  const mime = MIME[ext];
  if (mime) {
    const buf = readFileSync(full);
    if (buf.byteLength <= 512 * 1024) return `data:${mime};base64,${buf.toString("base64")}`;
  }
  return `/style-assets/${packId}/${rel.replace(/^\/+/, "")}`;
}

export function listStylePacks(root = ROOT): StylePackSummary[] {
  const base = stylesDir(root);
  if (!existsSync(base)) return [];
  const out: StylePackSummary[] = [];
  for (const e of readdirSync(base, { withFileTypes: true })) {
    if (!e.isDirectory() || e.name.startsWith(".")) continue;
    const dir = join(base, e.name);
    if (!existsSync(join(dir, PACK_FILE))) continue;
    try {
      const input = readPackInput(dir, e.name);
      out.push({
        id: input.id,
        name: input.name ?? input.id,
        description: input.description ?? "",
        extends: input.extends,
        hasPrompt: existsSync(join(dir, "prompt.md")),
        refs: listRelative(join(dir, "refs"), ASSET_EXT, "refs"),
        hasSfx: hasFilesWithExt(join(dir, "sfx"), AUDIO_EXT),
        hasMusic: hasFilesWithExt(join(dir, "music"), AUDIO_EXT),
        dir,
      });
    } catch {
      // Skip invalid pack folders in list; `validateStylePack` reports their exact errors.
    }
  }
  return out.sort((a, b) => a.id.localeCompare(b.id));
}

export function loadStylePack(id: string, root = ROOT, seen = new Set<string>()): LoadedPack {
  if (!isSafeName(id)) throw new Error(`Invalid style pack id "${id}"`);
  if (seen.has(id)) throw new Error(`Style pack inheritance cycle detected at "${id}"`);
  seen.add(id);

  const dir = safePath(stylesDir(root), id);
  if (!dir || !existsSync(join(dir, PACK_FILE))) {
    if (id === DEFAULT_PACK.id) return { pack: DEFAULT_PACK, dir: join(stylesDir(root), id), sfxDirs: [], musicDirs: [], assetFiles: {} };
    throw new Error(`Style pack "${id}" not found in styles/${id}/${PACK_FILE}`);
  }

  const input = readPackInput(dir, id);
  let basePack: StylePack = DEFAULT_PACK;
  let parentLoaded: LoadedPack | undefined;
  if (input.extends) {
    parentLoaded = loadStylePack(input.extends, root, new Set(seen));
    basePack = parentLoaded.pack;
  }

  const data = resolvePackData(basePack, input);
  const assetUrls: Record<string, string> = { ...(parentLoaded?.pack.assetUrls ?? {}) };
  const assetFiles: Record<string, string> = { ...(parentLoaded?.assetFiles ?? {}) };

  const referencedAssets = [
    data.surface.backdropLight,
    data.surface.backdropDark,
    data.surface.texture,
    data.surface.logo,
    data.surface.coverBackdrop,
    ...data.typography.fonts.map((f) => f.src),
  ].filter((x): x is string => !!x);

  for (const rel of referencedAssets) {
    const resolved = resolveAssetUrl(id, dir, rel);
    if (resolved) {
      assetUrls[rel] = resolved;
      const full = safePath(dir, rel);
      if (full && existsSync(full)) assetFiles[rel] = full;
    }
  }

  const promptParts: string[] = [];
  if (parentLoaded?.pack.prompt) promptParts.push(parentLoaded.pack.prompt);
  const promptPath = join(dir, "prompt.md");
  if (existsSync(promptPath)) {
    const text = readFileSync(promptPath, "utf8").trim();
    if (text) promptParts.push(text);
  }

  const refs = listRelative(join(dir, "refs"), ASSET_EXT, "refs");
  const sfxDir = join(dir, "sfx");
  const musicDir = join(dir, "music");
  const sfxDirs = [...(existsSync(sfxDir) ? [sfxDir] : []), ...(parentLoaded?.sfxDirs ?? [])];
  const musicDirs = [...(existsSync(musicDir) ? [musicDir] : []), ...(parentLoaded?.musicDirs ?? [])];

  return {
    pack: {
      ...data,
      assetUrls,
      ...(promptParts.length ? { prompt: promptParts.join("\n\n") } : {}),
      refs,
    },
    dir,
    sfxDirs,
    musicDirs,
    assetFiles,
  };
}

// Copy any non-inlined pack assets (>512 KB) into projects/<slug>/assets/pack/<packId>/ so
// standalone Remotion exports (publicDir = projects), headless QC, and the editor all serve them.
export function stagePackAssets(loaded: LoadedPack, projectDir: string, slug: string): ResolvedStylePack {
  const urls = { ...loaded.pack.assetUrls };
  for (const [rel, url] of Object.entries(urls)) {
    if (/^(https?|data):/.test(url)) continue;
    const srcFile = loaded.assetFiles[rel];
    if (!srcFile || !existsSync(srcFile)) continue;
    const cleanRel = rel.replace(/^\/+/, "");
    const projRel = `assets/pack/${loaded.pack.id}/${cleanRel}`;
    const dest = safePath(projectDir, projRel);
    if (!dest) continue;
    if (!existsSync(dest) || statSync(dest).mtimeMs < statSync(srcFile).mtimeMs) {
      mkdirSync(dirname(dest), { recursive: true });
      copyFileSync(srcFile, dest);
    }
    urls[rel] = `${slug}/${projRel}`;
  }
  return { ...loaded.pack, assetUrls: urls };
}

// Deterministic fingerprint of a resolved pack's config, assets, and bundled audio files so
// export approval detects pack edits even when edit.json and cut.json have not changed.
export function packFingerprint(id: string, root = ROOT): string {
  const loaded = loadStylePack(id, root);
  const h = createHash("sha256");
  const { prompt: _p, refs: _r, ...renderable } = loaded.pack;
  h.update(JSON.stringify(renderable));
  for (const [rel, full] of Object.entries(loaded.assetFiles).sort(([a], [b]) => a.localeCompare(b))) {
    if (!existsSync(full)) continue;
    const st = statSync(full);
    h.update(`|asset:${rel}:${st.size}:${st.mtimeMs}`);
  }
  const hashAudioDir = (label: string, dirs: string[]) => {
    for (const d of dirs) {
      for (const rel of listRelative(d, AUDIO_EXT)) {
        const full = join(d, rel);
        if (!existsSync(full)) continue;
        const st = statSync(full);
        h.update(`|${label}:${rel}:${st.size}:${st.mtimeMs}`);
      }
    }
  };
  hashAudioDir("sfx", loaded.sfxDirs);
  hashAudioDir("music", loaded.musicDirs);
  return h.digest("hex").slice(0, 16);
}

export function validateStylePack(id: string, root = ROOT): string[] {
  try {
    const { pack, dir } = loadStylePack(id, root);
    const errors: string[] = [];
    const checkAsset = (label: string, rel?: string) => {
      if (!rel || /^(https?|data):/.test(rel)) return;
      if (!pack.assetUrls[rel]) errors.push(`${label} references missing asset "${rel}"`);
    };
    checkAsset("surface.backdropLight", pack.surface.backdropLight);
    checkAsset("surface.backdropDark", pack.surface.backdropDark);
    checkAsset("surface.texture", pack.surface.texture);
    checkAsset("surface.logo", pack.surface.logo);
    checkAsset("surface.coverBackdrop", pack.surface.coverBackdrop);
    for (const f of pack.typography.fonts) checkAsset(`typography.fonts(${f.family})`, f.src);
    if (pack.audio.music.track && !existsSync(join(dir, "music", pack.audio.music.track)) && !existsSync(join(root, "library", "music", pack.audio.music.track))) {
      // Missing music track is soft because packs may rely on user-supplied licensed tracks, so no hard error.
    }
    return errors;
  } catch (e) {
    return [(e as Error).message];
  }
}

export function cloneStylePack(baseId: string, newId: string, opts: { name?: string; description?: string; inherit?: boolean } = {}, root = ROOT): LoadedPack {
  if (!isSafeName(newId) || !/^[a-z0-9][a-z0-9-]*$/.test(newId)) {
    throw new Error(`Invalid new style id "${newId}". Use lowercase letters, numbers, and hyphens.`);
  }
  const src = loadStylePack(baseId, root);
  const dest = safePath(stylesDir(root), newId);
  if (!dest) throw new Error(`Invalid target path for "${newId}"`);
  if (existsSync(dest)) throw new Error(`Style pack "${newId}" already exists at styles/${newId}`);

  if (opts.inherit) {
    mkdirSync(join(dest, "assets"), { recursive: true });
    mkdirSync(join(dest, "refs"), { recursive: true });
    const yaml = stringify({
      id: newId,
      name: opts.name ?? newId,
      description: opts.description ?? `Custom style extending ${baseId}.`,
      extends: baseId,
    });
    writeFileSync(join(dest, PACK_FILE), yaml);
    writeFileSync(join(dest, "prompt.md"), `# ${opts.name ?? newId}\n\nExtends \`${baseId}\`. Add your visual, pacing, and editorial overrides here.\n`);
  } else {
    if (existsSync(src.dir)) {
      cpSync(src.dir, dest, { recursive: true });
      const existing = readPackInput(dest, baseId);
      const updated = {
        ...existing,
        id: newId,
        name: opts.name ?? `${existing.name ?? baseId} Copy`,
        ...(opts.description ? { description: opts.description } : {}),
      };
      writeFileSync(join(dest, PACK_FILE), stringify(updated));
    } else {
      mkdirSync(join(dest, "assets"), { recursive: true });
      writeFileSync(join(dest, PACK_FILE), stringify({ ...src.pack, id: newId, name: opts.name ?? newId }));
    }
  }
  return loadStylePack(newId, root);
}

// Create a new style pack preloaded with reference images in refs/ and an extraction brief
// so any multimodal agent (claude, codex, agy) can inspect the references and dial in pack.yaml.
export function scaffoldStyleFromImages(
  newId: string,
  images: string[],
  opts: { base?: string; name?: string; description?: string } = {},
  root = ROOT,
): { loaded: LoadedPack; copiedRefs: string[]; agentPrompt: string } {
  const base = opts.base ?? DEFAULT_PACK.id;
  const loaded = cloneStylePack(base, newId, { name: opts.name ?? newId, description: opts.description ?? `Style pack derived from reference images.`, inherit: true }, root);
  const refsDir = join(loaded.dir, "refs");
  mkdirSync(refsDir, { recursive: true });

  const copiedRefs: string[] = [];
  images.forEach((imgPath, idx) => {
    const abs = resolve(imgPath);
    if (!existsSync(abs)) throw new Error(`Reference image not found: ${imgPath}`);
    const ext = extname(abs).toLowerCase() || ".png";
    const safeBase = basename(abs, ext).toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "") || `ref-${idx + 1}`;
    const filename = `${String(idx + 1).padStart(2, "0")}-${safeBase}${ext}`;
    copyFileSync(abs, join(refsDir, filename));
    copiedRefs.push(`styles/${newId}/refs/${filename}`);
  });

  const agentPrompt = [
    `Create the Edit Style Pack at styles/${newId}/pack.yaml and styles/${newId}/prompt.md by studying these reference images:`,
    ...copiedRefs.map((r) => `- ${r}`),
    "",
    "Inspect every reference image closely and update styles/" + newId + "/pack.yaml with:",
    "1. colors (light, dark, kitLight, kitDark, split, accent) matching the reference palette and contrast.",
    "2. typography (sans, serif, displayFamily, displayWeight, displayTracking, displayCase, accentStyle).",
    "3. surface (pattern, grain, vignette, and any texture/backdrop asset placed in styles/" + newId + "/assets/).",
    "4. layout (defaultPalette, split, radius, cardRadius, captions, grade).",
    "5. motion (entrance, exit, transition kind/duration, ease, enter, settle, blur, rise).",
    "6. audio (music mood/ducking and sfx mapping).",
    "7. rules and prompt.md describing the pacing, framing, and taste shown in the references.",
    "",
    `After editing, run \`npm run studio -- style validate ${newId}\` and fix any schema or asset errors.`,
  ].join("\n");

  writeFileSync(join(loaded.dir, "prompt.md"), `# ${opts.name ?? newId}\n\nReference images:\n${copiedRefs.map((r) => `- \`${r}\``).join("\n")}\n\nMatch the palette, typography, motion, and framing from these references.\n`);

  return { loaded: loadStylePack(newId, root), copiedRefs, agentPrompt };
}
