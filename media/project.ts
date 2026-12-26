// Turn a project's plan (edit.json) into what the compositions render (build/edit.resolved.json),
// with every check the house rules need. The editor runs this on every change to the plan, so
// the player always shows the plan as it is, and problems show next to it.
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { Edit, type Resolved, type Word } from "../engine/schema.ts";
import { type Issue, type ScreenZoom, findAnchor, zoomClashes, chunkWords, cleanSfx, lintClean, lintLeave, lintOnCamera, lintWide, resolveHook, resolveShots, sfxEvents, shotLabel } from "../engine/resolve.ts";
import { qcPlan, saidTwice } from "../engine/qc.ts";
import { frameRect, rectOf } from "../effects/camera.ts";
import { type Page, placePhrases } from "../engine/page.ts";
import { BAND } from "../effects/theme.ts";
import { cards, slotIssues } from "../styles/blueprint/style.ts";
import { stripAnchors } from "../engine/insert.ts";
import { useClip } from "./broll.ts";
import { cameraOnTimeline, clipLevels, clipPath, clips, timeline } from "./bin.ts";
import { clippedWords, joins, loudJoins, mapTimes, placed } from "../engine/cut.ts";
import { resolveParts } from "../engine/parts.ts";
import { END_HOLD, resolveCta } from "../engine/cta.ts";
import { splitCaption } from "../engine/approve.ts";
import { MAIN } from "../engine/schema.ts";
import { DEFAULT_PACK } from "../engine/pack.ts";
import { configProblem, coverCard, defaultStylePack } from "./config.ts";
import { loadStylePack, stagePackAssets, type LoadedPack } from "./packs.ts";
import { ffmpeg, FPS, imageSize, isSafeName, mediaProbe, readJson, ROOT, safePath, writeJson } from "./tools.ts";

// Where the placeholder speaker's face sits in its 1080x1920 frame (see effects/Speaker.tsx).
const PLACEHOLDER_FACE = { x: 0.5, y: 0.3, h: 0.17 };

export const LIBRARY = join(ROOT, "library");

// `exportCut`: the cut flattened to one file by media/cutrender.ts, which an export draws the picture
// from instead of playing segments.
export function resolveProject(projects: string, slug: string, exportCut?: { video: string; voice: string }): { resolved?: Resolved; issues: Issue[] } {
  const dir = join(projects, slug);
  let meta0: { duration: number; size?: [number, number]; script?: boolean; graphicsOnly?: boolean };
  try {
    meta0 = readJson<typeof meta0>(join(dir, "project.json"));
  } catch (e) {
    return { issues: [{ level: "error", message: `project.json: ${String((e as Error).message ?? e)}` }] };
  }
  // Everything below works on the timeline: with a cut, its words and length; with none, the clip as it is.
  let line: ReturnType<typeof timeline>;
  try {
    line = timeline(dir);
  } catch (e) {
    return { issues: [{ level: "error", message: `timeline: ${String((e as Error).message ?? e)}` }] };
  }
  const { cut, explicit } = line;
  const words: Word[] = line.words;
  const meta = { ...meta0, duration: line.duration };
  if (line.error) return { issues: [{ level: "error", message: line.error }] };
  let rawEdit: unknown;
  try {
    rawEdit = readJson(join(dir, "edit.json"));
  } catch (e) {
    return { issues: [{ level: "error", message: `edit.json: ${String((e as Error).message ?? e)}` }] };
  }
  const rawObj = rawEdit && typeof rawEdit === "object" && !Array.isArray(rawEdit) ? (rawEdit as Record<string, unknown>) : {};
  const parsed = Edit.safeParse(rawEdit);
  if (!parsed.success) return { issues: parsed.error.issues.map((i) => ({ level: "error", message: `edit.json ${i.path.join(".")}: ${i.message}` })) };
  const plan = parsed.data;
  const youtube = plan.canvas === "youtube";
  if (meta.graphicsOnly && (!youtube || explicit || plan.remove.length || !plan.mixed || plan.music !== false ||
      plan.voiceGain !== 0 || plan.captions || Object.values(plan.grade).some((v) => v !== 1))) {
    return { issues: [{ level: "error", message: "Graphics only. Keep the finished YouTube cut, grade and sound mix unchanged." }] };
  }
  const face = meta.script ? PLACEHOLDER_FACE : (plan.face ?? (youtube ? { x: 0.5, y: 0.38, h: 0.3 } : undefined));
  if (!face) return { issues: [{ level: "error", message: 'edit.json needs "face": measure it on checks/frame.jpg' }] };

  const probe = mediaProbe(dir);
  const { shots, issues } = resolveShots(plan, words, meta.duration, FPS, explicit);
  // Resolve the project's Edit Style Pack early so omitted plan fields (palette, theme, split, grade)
  // inherit the pack's defaults instead of schema fallbacks.
  const requestedPack = !plan.style || plan.style === "clean" || plan.style === "ivory" ? defaultStylePack() : plan.style;
  let loadedPack: LoadedPack = { pack: DEFAULT_PACK, dir: "", sfxDirs: [], musicDirs: [], assetFiles: {} };
  try {
    loadedPack = loadStylePack(requestedPack);
  } catch (e) {
    issues.push({ level: "error", message: (e as Error).message });
  }
  const pack = stagePackAssets(loadedPack, dir, slug);
  const effectiveTheme = rawObj.theme !== undefined ? plan.theme : pack.layout.defaultTheme;
  const effectivePalette = rawObj.palette !== undefined ? plan.palette : pack.layout.defaultPalette;
  const effectiveSplit = rawObj.split !== undefined ? plan.split : pack.layout.split;
  const effectiveGrade = meta.graphicsOnly || rawObj.grade !== undefined ? plan.grade : pack.layout.grade;

  const { parts, issues: partIssues } = resolveParts(plan.parts, words, meta.duration, FPS, explicit);
  issues.push(...partIssues);
  if (explicit) {
    // The words can be a tenth of a second off; the sound says whether a join cuts into speech.
    const ids = [...new Set(cut.segments.map((x) => x.src))];
    const levels = Object.fromEntries(ids.flatMap((id) => { const l = clipLevels(dir, id); return l ? [[id, l]] : []; }));
    const lengths = Object.fromEntries(clips(dir).map((c) => [c.id, c.duration]));
    issues.push(...clippedWords(cut, line.byClip, levels), ...loudJoins(cut, levels, lengths));
    if (!cut.segments.length) issues.push({ level: "error", message: "the cut is empty; drag a clip onto the A-roll track" });
    // Stretches in seconds belong to a project without a cut; a cut removes by ripple delete instead.
    if (plan.remove.length) issues.push({ level: "error", message: 'this project has a cut, so "remove" no longer applies; delete the stretch from the cut instead' });
  }
  // The video's theme is every graphic's tone unless a shot sets its own.
  if (effectiveTheme === "dark" || effectiveTheme === "black") for (const s of shots) s.tone ??= "dark";
  // Every reel is a clean reel; YouTube has its own checks.
  const clean = !youtube;
  const { hook, issues: hookIssues } = clean ? resolveHook(plan.hook, words, shots, meta.duration, FPS, explicit, pack.rules.hookMaxSeconds) : { hook: undefined, issues: [] };
  issues.push(...hookIssues);
  const { cta, issues: ctaIssues } = clean ? resolveCta(plan.cta, words, FPS) : { cta: undefined, issues: [] };
  issues.push(...ctaIssues);
  issues.push(...(clean ? lintClean(shots, meta.duration, !!meta.script, hook, plan.cover, pack.rules) : lintWide(shots, meta.duration)));
  if (!clean && (pack.rules.forbidVisuals.length || pack.rules.allowVisuals?.length)) {
    shots.forEach((s, i) => {
      const v = s.visual;
      if (!v) return;
      if (pack.rules.forbidVisuals.includes(v.kind)) issues.push({ level: "error", message: `${shotLabel(s, i)}: visual kind "${v.kind}" is forbidden by the active style pack` });
      if (pack.rules.allowVisuals?.length && !pack.rules.allowVisuals.includes(v.kind)) issues.push({ level: "warn", message: `${shotLabel(s, i)}: visual kind "${v.kind}" is outside the active style pack's allowVisuals list` });
    });
  }
  // The cover is its own image, made in Higgsfield and uploaded apart from the video (2026-11-13).
  // The Instagram caption, posted with the reel; approval copies it beside the video (CTA first, then ---, then body).
  const captionFile = join(dir, "caption.txt");
  if (clean && !existsSync(captionFile)) {
    issues.push({ level: "warn", message: `no caption: write projects/${slug}/caption.txt, the Instagram text posted with the reel (CTA first, then ---, then the body)` });
  } else if (clean) {
    const split = splitCaption(readFileSync(captionFile, "utf8"));
    if (split && split.body && (!split.askFirst || !split.hasDivider)) {
      issues.push({ level: "warn", message: `caption: put the CTA first in projects/${slug}/caption.txt, followed by ---, then the body` });
    }
  }
  // Every cover is the drawn portrait, so the profile grid reads as one set (Owain, 2026-11-29: "I'd like
  // them all to be as good and same layout as the software factory latest one").
  if (clean && handCover(dir)) issues.push({ level: "warn", message: `${basename(handCover(dir)!)} in the project replaces the drawn cover; every cover is the drawn portrait layout. Move it to assets/ unless Owain asked for it` });
  if (clean && plan.cover?.layout === "photo") issues.push({ level: "warn", message: `the cover uses the photo layout; every cover is the portrait layout, so the grid reads as one set` });
  // The cover is drawn in code (effects/clean/cover.tsx); a cover.png in the project wins over it.
  // The card comes in from the library at the frame's size (1080 x 1920), and the photo at most 2160
  // tall, so the renderer can serve them, they load at once and are never scaled up; a full-size
  // photo is several megabytes.
  let cover: Resolved["cover"];
  const problem = configProblem();
  if (problem) issues.push({ level: "error", message: problem });
  if (clean && plan.cover && !coverCard(plan.cover.image)) {
    issues.push({ level: "error", message: `no cover card: set "cover" in studio.yaml to a blank portrait card of yourself in library/covers (9:16, room above the shoulders for the title), or take "cover" out of the plan until you have one` });
  } else if (clean && plan.cover) {
    const coverImage = coverCard(plan.cover.image)!;
    const coversDir = join(LIBRARY, "covers");
    const from = isSafeName(coverImage)
      ? ["png", "jpg"].map((x) => safePath(coversDir, `${coverImage}.${x}`)).find((f): f is string => !!f && existsSync(f))
      : undefined;
    if (!isSafeName(coverImage)) issues.push({ level: "error", message: `invalid cover image "${coverImage}"` });
    else if (!from) issues.push({ level: "error", message: `no cover card library/covers/${coverImage}.png; put a blank portrait card of yourself there (9:16, room above the shoulders for the title), or take \"cover\" out until you have one` });
    else {
      const rel = `assets/cover-${coverImage}-1080.jpg`;
      const dest = safePath(dir, rel);
      if (!dest) issues.push({ level: "error", message: `invalid cover image "${coverImage}"` });
      else {
        if (!existsSync(dest) || statSync(dest).mtimeMs < statSync(from).mtimeMs)
          mkdirSync(join(dir, "assets"), { recursive: true }), ffmpeg(["-i", from, "-vf", "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920:(iw-1080)/2:0", "-q:v", "2", dest]);
        // The photo layout's picture: the plan's own, else the library's (library/covers/photo.jpg), so
        // every reel can be drawn in both layouts for Owain to choose (2026-11-26).
        let photo: string | undefined;
        const fallback = join(coversDir, "photo.jpg");
        if (plan.cover.photo || existsSync(fallback)) {
          const src = plan.cover.photo ? safePath(dir, plan.cover.photo) : fallback;
          if (!src || !existsSync(src)) issues.push({ level: "error", message: `the cover's photo ${plan.cover.photo} is not in the project` });
          else {
            const small = "assets/cover-photo-sized.jpg";
            const out = join(dir, small);
            if (src !== out && (!existsSync(out) || statSync(out).mtimeMs < statSync(src).mtimeMs)) ffmpeg(["-i", src, "-vf", "scale=-2:'min(2160,ih)'", "-q:v", "2", out]);
            photo = `${slug}/${small}`;
          }
        }
        const logos = plan.cover.logos.flatMap((l) => {
          const name = typeof l === "string" ? l : l.logo;
          const src = useLogo(name);
          if (!src) issues.push({ level: "error", message: `the cover's logo "${name}" is not in library/logos` });
          return src ? [{ src, name: typeof l === "string" ? undefined : l.name, ...(LIGHT_MARKS.has(name) ? { light: true } : {}), ...(WORDMARKS.has(name) ? { wide: true } : {}) }] : [];
        });
        cover = {
          title: plan.cover.title,
          layout: plan.cover.layout,
          image: `${slug}/${rel}`,
          ...(photo ? { photo } : {}),
          ...(plan.cover.mono ? { mono: true } : {}),
          ...(plan.cover.kicker ? { kicker: plan.cover.kicker } : {}),
          ...(logos.length ? { logos } : {}),
        };
      }
    }
  }
  const onCamera = youtube ? cameraOnTimeline(dir, cut) : undefined;
  if (onCamera) issues.push(...lintOnCamera(shots, onCamera));
  else if (youtube && !meta.script && shots.some((s) => s.visual)) issues.push({ level: "warn", message: "no camera scan, so graphics cannot be checked against where you are on camera; run frames, then scan" });
  if (youtube) issues.push(...lintLeave(shots, plan.leave));
  // A removed stretch must start and end between words, and must not cut through a graphic. It may
  // run through a graphic's tail, after the last word said under it: every reveal lands on a word,
  // so by then the graphic holds still and the join cannot be seen. Not a camera that travels: it
  // keeps moving to the shot's end. (A stray "So" under a lesson's last card, 2026-11-28.)
  // Whisper's word times run into the pauses around them, so an edge the voice is silent at is
  // between words whatever the transcript says.
  const levels = plan.remove.length ? clipLevels(dir, MAIN) : null;
  const silent = (t: number) => !!levels && (levels.db[Math.round(t * levels.rate)] ?? 0) < levels.quiet;
  for (const [a, b] of plan.remove) {
    const cut = words.find((w) => (w.start < a && w.end > a + 0.02 && !silent(a)) || (w.start < b - 0.02 && w.end > b && !silent(b)));
    if (cut) issues.push({ level: "error", message: `removing ${a}-${b}s cuts through the word "${cut.text}" (${cut.start.toFixed(2)}-${cut.end.toFixed(2)}s)` });
    shots.forEach((s, i) => {
      if (s.layout === "full" || s.start >= b || s.end <= a) return;
      const kept = words.filter((w) => w.start >= s.start && w.start < s.end && (w.end <= a || w.start >= b));
      const still = s.start < a && !kept.some((w) => w.start >= b) && (s.visual as { camera?: string } | undefined)?.camera !== "travel";
      if (!still) issues.push({ level: "error", message: `removing ${a}-${b}s cuts through ${shotLabel(s, i)}` });
    });
  }
  if (youtube && meta.size && meta.size[0] < meta.size[1]) issues.push({ level: "error", message: "youtube canvas needs landscape footage" });

  // Library shots ("broll:<id>") are copied into the project so the renderer can serve them.
  for (const s of shots) {
    const v = s.visual;
    if (v?.kind === "video" && v.src.startsWith("broll:")) {
      const rel = useClip(dir, v.src.slice(6));
      if (!rel) issues.push({ level: "error", message: `no b-roll ${v.src} in the library` });
      else s.visual = { ...v, src: rel };
    }
  }
  // The clean style's pictures: library shots are copied in like b-roll visuals. A split's bottom
  // panel may show a shot again (the library is small), but it is better not to.
  const pictures = new Map<string, number>();
  for (const s of shots) {
    if (!s.picture) continue;
    let file: string | null = null;
    if (s.picture.src.startsWith("broll:")) {
      const rel = useClip(dir, s.picture.src.slice(6));
      if (!rel) issues.push({ level: "error", message: `no b-roll ${s.picture.src} in the library` });
      else {
        s.picture = { ...s.picture, src: rel };
        file = safePath(dir, rel);
      }
    } else {
      file = safePath(dir, s.picture.src);
      if (!file) {
        issues.push({ level: "error", message: `invalid picture path ${s.picture.src}` });
        continue;
      }
      if (!existsSync(file)) issues.push({ level: "error", message: `missing picture ${s.picture.src}` });
    }
    pictures.set(s.picture.src, (pictures.get(s.picture.src) ?? 0) + 1);
    // A picture shorter than its shot loops back to its first frame, which reads as a glitch (Owain,
    // 2026-11-08: "some of it was 1s loops").
    if (file && existsSync(file)) {
      const plays = (probe.duration(file) - s.picture.start) / s.picture.rate;
      if (s.end - s.start > plays + 0.05) issues.push({ level: "error", message: `picture ${s.picture.src} at "${s.anchor}" plays ${plays.toFixed(1)}s but the shot holds ${(s.end - s.start).toFixed(1)}s, so it loops; use a longer shot or cut the shot sooner` });
    }
  }
  for (const [src, n] of pictures) if (n > 1) issues.push({ level: "warn", message: `picture ${src} is used ${n} times; fresh b-roll reads better` });
  // Library logos ("logo:<name>", library/logos/<name>.svg or .png) become data URLs wherever they appear in a
  // visual (custom props included).
  const logos = (x: unknown): unknown =>
    typeof x === "string" && x.startsWith("logo:") ? useLogo(x.slice(5)) ?? (issues.push({ level: "error", message: `no logo ${x} in library/logos` }), x)
    : Array.isArray(x) ? x.map(logos)
    : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, logos(v)]))
    : x;
  for (const s of shots) if (s.visual) s.visual = logos(s.visual) as typeof s.visual;
  const seen = new Set<string>();
  for (const s of shots) {
    const v = s.visual;
    if (s.layout === "cutaway" && v?.kind !== "video") issues.push({ level: "error", message: `cutaway at "${s.anchor}" needs a video visual` });
    const srcs = !v ? [] : v.kind === "image" || v.kind === "video" ? [v.src] : v.kind === "logos" || v.kind === "logowall" || v.kind === "windows" ? v.items.map((i) => i.src) : v.kind === "cta" && v.src ? [v.src] : v.kind === "gallery" || v.kind === "float" ? v.items.map((i) => i.src) : [];
    // The style's cards are sized for their slots' max lengths.
    if (v && !s.keep) for (const m of slotIssues(v)) issues.push({ level: "warn", message: `"${s.anchor}": ${m}` });
    for (const src of srcs) {
      if (src.startsWith("data:")) continue;
      const f = safePath(dir, src);
      if (!f) issues.push({ level: "error", message: `invalid asset path ${src}` });
      else if (!existsSync(f)) issues.push({ level: "error", message: `missing asset ${src}` });
    }
    if (v?.kind === "windows")
      s.visual = {
        ...v,
        items: v.items.map((it) => {
          const f = safePath(dir, it.src);
          return { ...it, ...(f && existsSync(f) ? { size: imageSize(f) } : {}) };
        }),
      };
    const imgFile = v?.kind === "image" ? safePath(dir, v.src) : null;
    if (v?.kind === "image" && imgFile && existsSync(imgFile)) {
      const size = imageSize(imgFile);
      // A page from `capture` has its words beside it, so the plan names words, not rects.
      const pageFile = safePath(dir, v.src.replace(/\.\w+$/, ".json"));
      let read: Page | undefined;
      if (pageFile && existsSync(pageFile)) {
        try {
          read = readJson<Page>(pageFile);
        } catch {
          issues.push({ level: "warn", message: `unreadable page metadata ${v.src.replace(/\.\w+$/, ".json")}` });
        }
      }
      const page = Array.isArray(read?.runs) ? read : undefined;
      const { visual, errors } = placePhrases(v, page);
      for (const message of errors) issues.push({ level: "error", message: `"${s.anchor}": ${message}` });
      s.visual = { ...visual, size };
      // Page text of 16 CSS px is 16 x scale image px (captures are 3x, older ones 2x); under ~26 px
      // on the 1080 frame it is hard to read on a phone. Measured in the clean split's panel, where a
      // capture sits 48 px in from each side, from y 100 to 40 px above the caption band.
      const to = rectOf(visual.to);
      if (size && to && !youtube && s.layout === "split") {
        const { k } = frameRect(to, size[0], size[1], 1080 - 96, BAND.top - 40 - 100 - (v.frame === "browser" ? 64 : 0));
        const px = k * 16 * (page?.scale ?? 2);
        if (px < 26) issues.push({ level: "warn", message: `"${s.anchor}": ${v.src} ends too wide; 16px page text shows at ${Math.round(px)}px. Tighten "to".` });
      }
      // Owain, 2026-11-25: "I don't love the janky zoom ins on the browsers." A reel's page holds one
      // framing for the whole shot; a new framing is a new shot, on a hard cut. With no "to" the image
      // still pushes in a little, so that counts as a move too.
      const from = rectOf(visual.from);
      if (!youtube && !s.keep && (!to || !from || from.some((n, i) => Math.abs(n - to[i]) > 1e-3)))
        issues.push({ level: "warn", message: `"${s.anchor}": ${v.src} zooms or pans during the shot; give "from" and "to" the same framing, and cut to a new shot for a new framing` });
    }
    const vidFile = v?.kind === "video" ? safePath(dir, v.src) : null;
    if (v?.kind === "video" && vidFile && existsSync(vidFile)) {
      const moves = safePath(dir, v.src.replace(/\.\w+$/, ".json"));
      let screen: { zooms: ScreenZoom[]; ticks: number[]; warnings?: string[] } | undefined;
      if (v.sync && moves && existsSync(moves)) {
        try {
          screen = readJson<{ zooms: ScreenZoom[]; ticks: number[]; warnings?: string[] }>(moves);
        } catch {
          issues.push({ level: "warn", message: `unreadable screen metadata ${v.src.replace(/\.\w+$/, ".json")}` });
        }
      }
      s.visual = { ...v, size: probe.size(vidFile), ...(screen && { zooms: screen.zooms, ticks: screen.ticks }) };
      const clashes = zoomClashes(screen?.zooms ?? []).map((z) => `the zoom at ${z.t.toFixed(2)}s has not settled when the next one starts; hold it longer, or make the next a hard cut`);
      for (const message of [...(screen?.warnings ?? []), ...clashes]) if (!issues.some((i) => i.message === message)) issues.push({ level: "warn", message });
      // A recording is timed to the cut it was made for; it does not follow a re-cut as the anchors do.
      const cutFile = join(dir, "cut.json");
      if (v.sync && !s.keep && existsSync(cutFile) && statSync(cutFile).mtimeMs > statSync(vidFile).mtimeMs) issues.push({ level: "warn", message: `"${s.anchor}": cut.json changed after ${v.src} was made, so the screen may be out of step with the words` });
      // A slowed clip lasts longer on screen.
      const left = (probe.duration(vidFile) - (v.sync ? s.start : v.start)) / (v.rate ?? 1);
      if (!v.loop && s.end - s.start > left + 0.04) issues.push({ level: "error", message: `"${s.anchor}": shot is ${(s.end - s.start).toFixed(2)}s but ${v.src} has ${left.toFixed(2)}s from start ${v.start}` });
    }
    // A kept shot carries on the same clip; that is one use, not two.
    if (v?.kind === "video" && !s.keep && !v.sync) {
      if (seen.has(v.src)) issues.push({ level: "error", message: `b-roll ${v.src} is used twice` });
      seen.add(v.src);
    }
  }
  // Resolve effective music: explicit `music: false` disables it; omitted `music` inherits the
  // active style pack's audio.music defaults (mood, track, start, under, openingOnly).
  let effectiveMusic: typeof plan.music & { end?: number } =
    rawObj.music !== undefined
      ? plan.music
      : {
          mood: pack.audio.music.mood,
          ...(pack.audio.music.track ? { track: pack.audio.music.track } : {}),
          level: -20,
          under: pack.audio.music.under,
          start: pack.audio.music.start,
          fade: 3,
          ...(pack.audio.music.openingOnly ? { end: Math.min(30, +(meta.duration * 0.4).toFixed(2)) } : {}),
        };
  if (effectiveMusic) {
    const musicRoots = [...loadedPack.musicDirs, join(LIBRARY, "music")];
    if (effectiveMusic.track) {
      const foundTrack = musicRoots.map((r) => safePath(r, effectiveMusic!.track!)).find((p): p is string => !!p && existsSync(p));
      if (!safePath(join(LIBRARY, "music"), effectiveMusic.track)) issues.push({ level: "error", message: `invalid music track ${effectiveMusic.track}` });
      else if (!foundTrack) issues.push({ level: "warn", message: `no music found at library/music/${effectiveMusic.track}; the mix and export fail until it is there; add it, or take "track" out to use any track in library/music` });
    } else {
      const any = musicRoots.some((r) => existsSync(r) && readdirSync(r, { recursive: true }).some((f) => /\.(mp3|wav|m4a|flac|aiff?)$/i.test(String(f))));
      if (!any) issues.push({ level: "warn", message: "no music found in library/music; the video will have no bed" });
    }
  }
  if (!explicit && existsSync(join(dir, "source/voice.wav"))) {
    const tail = meta.duration - probe.speechEnd(join(dir, "source/voice.wav"));
    if (tail < 0.5) issues.push({ level: "warn", message: `speech ends ${tail.toFixed(2)}s before the end; it will feel cut off` });
  }
  const spoken = words.map((w) => w.text.toLowerCase()).join(" ");
  for (const a of plan.accents) if (!spoken.includes(a.toLowerCase())) issues.push({ level: "warn", message: `accent word not spoken: "${a}"` });

  const resolved: Resolved = {
    ...(meta.graphicsOnly ? { graphicsOnly: true } : {}),
    slug,
    title: plan.title,
    duration: meta.duration,
    fps: FPS,
    video: meta.script ? "" : exportCut?.video ?? `${slug}/source/talking.mp4`,
    videoSize: meta.size ?? [1080, 1920],
    audio: !meta.graphicsOnly && existsSync(join(dir, "build/mix.wav")) && (!explicit || exportCut) ? `${slug}/build/mix.wav` : null,
    face,
    remove: plan.remove,
    grade: effectiveGrade,
    split: effectiveSplit,
    canvas: plan.canvas,
    // Keep the renderer mode ("clean" | "ivory") in `style` for Inspector/QC; the pack lives in `pack`.
    style: youtube ? "ivory" : "clean",
    pack,
    captions: plan.captions ?? !youtube,
    theme: effectiveTheme,
    palette: effectivePalette,
    brand: plan.brand,
    preview: explicit
      ? {}
      : {
          ...(existsSync(join(dir, "build/preview.mp4")) ? { video: `${slug}/build/preview.mp4` } : {}),
          ...(existsSync(join(dir, "build/preview.m4a")) ? { audio: `${slug}/build/preview.m4a` } : {}),
        },
    // The editor plays a cut segment by segment from each clip's preview copy.
    ...(explicit && !exportCut
      ? { cut: placed(cut).map((s) => ({ video: `${clipPath(slug, s.src)}/build/preview.mp4`, audio: `${clipPath(slug, s.src)}/build/preview.m4a`, start: s.start, end: s.end, in: s.in })) }
      : {}),
    shots,
    ...(hook ? { hook } : {}),
    ...(cta ? { cta } : {}),
    ...(cover ? { cover } : {}),
    parts,
    chunks: chunkWords(words, plan.accents, [...shots.map((s) => s.start).slice(1), ...joins(cut)].sort((a, b) => a - b), FPS),
    sfx: clean ? cleanSfx(shots) : sfxEvents(shots),
  };
  // Plan checks from QC (engine/qc.ts): pacing, reading time, cuts in the footage, numbers on screen.
  const cutsFile = join(dir, "build/cuts.json");
  let found: number[] = [];
  if (existsSync(cutsFile)) {
    try {
      const data = readJson<{ cuts?: number[] }>(cutsFile);
      found = Array.isArray(data?.cuts) ? data.cuts : [];
    } catch {
      issues.push({ level: "warn", message: "build/cuts.json is unreadable" });
    }
  }
  // Cuts found in the main clip, moved through the cut, plus every join in the cut itself.
  const cuts = [...mapTimes(cut, MAIN, found), ...joins(cut)].sort((a, b) => a - b);
  issues.push(...qcPlan(resolved, words, [], cuts));
  if (youtube) issues.push(...saidTwice(words, plan.remove));
  // A card put in from the library starts with its sample words, which this video never says.
  plan.shots.forEach((s) => {
    const sample = s.visual && cards.find((c) => c.kind === s.visual!.kind)?.sample?.visual;
    if (sample && JSON.stringify(stripAnchors(s.visual)) === JSON.stringify(stripAnchors(sample)))
      issues.push({ level: "warn", message: `"${s.at}": the ${s.visual!.kind} still shows the library's sample words; put in what is said here` });
  });
  probe.save();
  // An export of a cut writes its own files: the editor re-resolves the plan whenever it reloads,
  // and must not swap the flattened cut out from under a running export.
  const name = exportCut ? "export" : "resolved";
  writeJson(join(dir, `build/edit.${name}.json`), resolved);
  // Music under the opening only: the time its `until` words start, for the mix to fade out by.
  let music = effectiveMusic;
  if (music && music.until) {
    const i = findAnchor(words, music.until, 0, new Set(), explicit);
    if (i < 0) issues.push({ level: "error", message: `music: "${music.until}" is not said, so the music has nowhere to stop` });
    else music = { ...music, end: words[i].start };
  }
  writeJson(join(dir, exportCut ? "build/audio.export.json" : "build/audio.json"), {
    // A reel's mix runs through the hold on its last frame, so the music fades out there.
    duration: meta.duration + (youtube ? 0 : END_HOLD),
    canvas: plan.canvas,
    music,
    voiceGain: plan.voiceGain,
    mixed: plan.mixed,
    sfx: resolved.sfx,
    ...(loadedPack.sfxDirs.length ? { sfxDirs: loadedPack.sfxDirs } : {}),
    ...(loadedPack.musicDirs.length ? { musicDirs: loadedPack.musicDirs } : {}),
    ...(pack.audio.sfx.gainOffset ? { sfxGainOffset: pack.audio.sfx.gainOffset } : {}),
    ...(Object.keys(pack.audio.sfx.map).length ? { sfxMap: pack.audio.sfx.map } : {}),
    ...(exportCut ? { voice: exportCut.voice } : {}),
  });
  return { resolved, issues };
}

// The library's logos drawn in white: the cover shows them inverted, black on its white tile (effects/clean/cover.tsx).
const LIGHT_MARKS = new Set(["grok", "gradient-bot"]);
// Logos that are a wordmark, wider than tall: the cover gives them a wide tile.
const WORDMARKS = new Set(["anthropic", "grok", "deepseek"]);

// The reel's cover image, made in Higgsfield and saved in the project, if there is one.
export const handCover = (dir: string): string | undefined =>
  ["cover.png", "cover.jpg", "cover.jpeg", "cover.webp"].map((f) => join(dir, f)).find((f) => existsSync(f));

const LIBRARY_LOGOS = join(ROOT, "library", "logos");
// A library logo as a data URL, so any visual can draw it without knowing the project's folder.
// The official SVG when there is one (crisp at any size), else the PNG.
export function useLogo(name: string): string | undefined {
  if (!isSafeName(name)) return undefined;
  for (const [ext, type] of [["svg", "image/svg+xml"], ["png", "image/png"]]) {
    const from = safePath(LIBRARY_LOGOS, `${name}.${ext}`);
    if (from && existsSync(from)) return `data:${type};base64,${readFileSync(from).toString("base64")}`;
  }
  return undefined;
}
