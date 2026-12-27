import { lstatSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { layoutOf, layouts, ratingChange, type ReelClip, type Shelf } from "../engine/reel-library.ts";
import { Source } from "../engine/reel-sources.ts";
import { readSources } from "../media/reel-director.ts";
import { rate, readFeedback } from "../media/reel-feedback.ts";
import { readJson } from "../media/tools.ts";

const shot = z.object({
  at: z.number().nonnegative(),
  text: z.string(),
  example: z.object({ view: z.string() }).optional(),
  sequence: z.object({ source: Source.optional() }).optional(),
});
const plan = z.object({ shots: z.array(shot).max(300), frames: z.number().positive() });
const regular = (p: string) => lstatSync(p, { throwIfNoEntry: false })?.isFile();
export function validSource(root: string, name: string) {
  return readSources(root).some((s) => s.file === name);
}
function label(s: Source) {
  if (s.kind !== "support") return s.title;
  return (
    s.file
      .replace(/\.mp4$|\.png$/, "")
      .split("-")
      .slice(1)
      .join(" ")
      .replace(/^./, (x) => x.toUpperCase()) || s.title
  );
}
// Only the current, successfully exported draft contributes examples. The
// same source in several cuts gets one persistent vote, independent of slug.
export function shelf(projects: string, broll: string): Shelf {
  const sources = readSources(broll);
  const known = new Set(sources.map((s) => s.file));
  const footage = sources
    .map((s) => ({
      key: "footage:" + s.file,
      title: label(s),
      detail: s.credit,
      keywords: [s.file, s.kind, ...s.topic, ...s.tags].join(" "),
      url: s.url,
      src: "/api/reel-library/media/" + s.file,
    }))
    .sort((a, b) => Number(b.detail === "Studio") - Number(a.detail === "Studio"));
  const scenes = new Map<string, ReelClip>(),
    components = new Map<string, ReelClip>();
  const drafts = readdirSync(projects, { withFileTypes: true }).flatMap((d) => {
    if (!d.isDirectory() || !/^[a-z0-9-]+$/.test(d.name)) return [];
    const path = join(projects, d.name, "reel.json");
    const st = lstatSync(path, { throwIfNoEntry: false });
    return st?.isFile() ? [{ slug: d.name, path, time: st.mtimeMs }] : [];
  });
  for (const { slug, path } of drafts.sort((a, b) => b.time - a.time)) {
    let draft: { camera?: string; faceless?: string };
    try {
      draft = readJson(path);
      if (!draft) continue;
    } catch {
      continue;
    }
    for (const output of [draft.camera, draft.faceless]) {
      try {
        if (typeof output !== "string" || !/^[-a-zA-Z0-9_]+\.mp4$/.test(output)) continue;
        const dir = join(projects, slug, "renders");
        const meta = join(dir, output.replace(/\.mp4$/, ".json"));
        if (
          !lstatSync(dir, { throwIfNoEntry: false })?.isDirectory() ||
          !regular(meta) ||
          !regular(join(dir, output))
        )
          continue;
        const { shots, frames } = plan.parse(readJson(meta));
        shots.forEach((s, i) => {
          const source = s.sequence?.source,
            view = source ? layoutOf(source, output === draft.camera) : s.example?.view;
          if (!view || !Object.hasOwn(layouts, view) || (source && !known.has(source.file))) return;
          const end = shots[i + 1]?.at ?? frames / 30;
          if (end - s.at < 0.7 || end > frames / 30 + 0.1) return;
          const detail = layouts[view],
            title = source?.title ?? detail;
          const clip = {
            src: "/" + slug + "/renders/" + output,
            slug,
            start: s.at,
            end,
            line: s.text,
            keywords: [source?.credit, source?.file, source?.topic.join(" "), title, detail].join(" "),
            url: source?.url,
          };
          const key = "scene:" + source?.file;
          if (source && !scenes.has(key)) scenes.set(key, { ...clip, key, title, detail });
          const current = components.get(view);
          if (!current || ((current.end ?? 0) - (current.start ?? 0) < 2 && end - s.at >= 2))
            components.set(view, {
              ...clip,
              key: "component:" + view,
              title: detail,
              detail: source?.title ?? "Motion graphics",
            });
        });
      } catch {
        continue;
      }
    }
  }
  // Lead with one of each treatment, then the rest of the working collection.
  const featured: ReelClip[] = [];
  const pool = [...scenes.values()];
  for (const detail of Object.values(layouts)) {
    const score = (c: ReelClip) =>
      (featured.some((f) => f.slug === c.slug) ? 0 : 3) + ((c.end ?? 0) - (c.start ?? 0) >= 2 ? 2 : 0);
    const best = pool.filter((c) => c.detail === detail).sort((a, b) => score(b) - score(a))[0];
    if (best) featured.push(best);
  }
  return {
    scenes: [...featured, ...[...scenes.values()].filter((x) => !featured.includes(x))],
    components: Object.keys(layouts).flatMap((k) => {
      const scene = featured.find((s) => s.detail === layouts[k]);
      return scene
        ? { ...scene, key: "component:" + k, title: scene.detail, detail: scene.title }
        : (components.get(k) ?? []);
    }),
    footage,
    ratings: readFeedback(broll),
  };
}
export function reviewClip(projects: string, broll: string, input: unknown) {
  const change = ratingChange.safeParse(input);
  if (change.success) {
    const { key, rating } = change.data;
    const data = shelf(projects, broll);
    if (
      [...data.scenes, ...data.components, ...data.footage].some((c) => c.key === key) ||
      (rating === null && Object.hasOwn(data.ratings, key))
    )
      return rate(broll, key, rating);
  }
  throw Object.assign(new Error("Unknown Library item or rating."), { code: 400 });
}
