// Studio's command line. The editor uses it for long jobs; Claude uses it to check and preview edits.
//   npm run dev                                   start the editor at http://localhost:4747
//   npm run studio -- doctor                       check this Mac has what Studio needs
//   npm run studio -- demo [--force]               make a sample reel to try the editor with (projects/demo)
//   npm run studio -- film <plan.json> --out <preview.mp4> [--draft]   screen a word-anchored reel
//   npm run studio -- ingest <file> [--slug s] [--canvas reel|youtube] [--title t]   import a clip
//   npm run studio -- clip <slug> <file> [--id c] [--name n]   add a clip to a project's bin (cut it in from the editor)
//   npm run studio -- check <slug>                 resolve the plan, print the shots and every issue
//   npm run studio -- stills <slug> --at 3.2,8    render stills at those seconds to checks/stills/
//                                    --feed draws a reel at 4:5 (LinkedIn) to checks/stills-feed/
//   npm run studio -- cover <slug> [--prompt]     the cover (renders/cover.jpg, cover-grid.jpg) and both layouts (cover-portrait.jpg, cover-photo.jpg), or --prompt for the Higgsfield kit
//   npm run studio -- frames <slug> [--every 15]   YouTube: contact sheets of the video with timestamps
//   npm run studio -- scan <slug> --ref 6,1215     YouTube: where the speaker is on camera (graphics only go there)
//   npm run studio -- broll [words]                search the shared b-roll library (broll index: add new clips)
//   npm run studio -- qc <slug> [--at 12,95] [--cached]   check every graphic's layout, timing and content before rendering
//   npm run studio -- qc --library [--canvas youtube|reel] [--card quote]   the same checks on every card in the style
//   npm run studio -- mix <slug>                   mix the sound as the export will, for the editor to play (build/preview-mix.m4a)
//   npm run studio -- record <slug>                film the real pages in record.json, timed to the spoken words
//   npm run studio -- capture <slug> <url> [--name n] [--from "heading"] [--to "next heading"] [--dark] [--session name] [--click "Tab"] [--scale 3] [--width 900] [--height 1400]
//   npm run studio -- signin <name> <url>                                         sign in once for pages behind a login
//                                                  a live page's section as a crisp PNG and its words' boxes, to assets/pages/
//   npm run studio -- auphonic <slug>              clean the voice with Auphonic (timing unchanged; key in .env)
//   npm run studio -- render <slug> [--force]      QC, then mix the audio and render renders/final.mp4
//   npm run studio -- render <slug> --part <name>  the same for one part only, to renders/part-<name>.mp4
//   npm run studio -- render <slug> --from <s> --to <s>   the same for a stretch of the timeline
//   npm run studio -- approve <slug>              copy a reel's export, image and caption to the approved folder (STUDIO_APPROVED)
//   npm run studio -- airtime <slug>              send an approved reel to Airtime again (approve does it; AIRTIME_TOKEN in .env)
//   npm run studio -- unapprove <slug>            move them to the Trash again, and its Airtime posts back to Editing
//   npm run studio -- approved                    approved reels, newest first, and this week's count
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { addClip, ingest, setStatus, slugFor } from "./media/ingest.ts";
import { cleanProject } from "./media/auphonic.ts";
import { pickPreview } from "./engine/parts.ts";
import { resolveProject } from "./media/project.ts";
import { record } from "./media/record.ts";
import { capture } from "./media/capture.ts";
import { signin } from "./media/session.ts";
import { previewMix } from "./media/previewmix.ts";
import { coverStill, renderFinal, stills } from "./media/render.ts";
import { coverKit } from "./media/coverkit.ts";
import { Edit } from "./engine/schema.ts";
import { exportOverOriginal } from "./media/export.ts";
import { LIBRARY_QC, runLibraryQc, runQc } from "./media/qc.ts";
import { acquireExportLock } from "./media/lock.ts";
import { brollFolder, describeLibrary, indexLibrary, searchLibrary } from "./media/broll.ts";
import { checkSuggestions } from "./server/suggest.ts";
import { frameSheets, scanCamera } from "./media/scan.ts";
import { readJson, ROOT, run, writeJson } from "./media/tools.ts";
import { approve, folderLabel, listApproved, loadRecord, unapprove, weekCount } from "./media/approve.ts";
import { airtime, syncAirtime, withdrawReel } from "./media/airtime.ts";
import { day } from "./engine/approve.ts";
import { startServer } from "./server/index.ts";
import { report, runChecks } from "./media/doctor.ts";
import { makeDemo } from "./media/demo.ts";
import { cloneStylePack, listStylePacks, loadStylePack, scaffoldStyleFromImages, validateStylePack } from "./media/packs.ts";
import { buildContextPacket } from "./server/agent.ts";

const args = process.argv.slice(2);
const flag = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const [cmd, target] = args;
const projects = join(ROOT, "projects");
const log = (line: string) => console.log(`  ${line}`);

async function main() {
  switch (cmd) {
    case "serve": {
      const { url } = await startServer(parseInt(flag("port") ?? "4747"));
      console.log(`Studio is running at ${url}`);
      return;
    }
    case "film": {
      const out = flag("out");
      if (!target || target.startsWith("-") || !out?.toLowerCase().endsWith(".mp4")) {
        throw new Error("usage: studio film <plan.json> --out <new.mp4> [--draft]");
      }
      const python = process.env.STUDIO_FILM_PYTHON;
      const script = join(ROOT, "media", "film.py");
      const command = python ? [script] : ["run", "--no-project", script];
      const result = run(python || "uv", [
        ...command, resolve(target), resolve(out), "--width", args.includes("--draft") ? "540" : "1080",
      ]);
      console.log(result.stdout.trim());
      return;
    }
    case "doctor": {
      const { text, ok } = report(runChecks());
      console.log(`Studio setup\n\n${text}`);
      if (!ok) process.exitCode = 1;
      return;
    }
    case "demo": {
      const { slug, errors } = await makeDemo(projects, log, { force: args.includes("--force") });
      for (const e of errors) console.log(`  error  ${e}`);
      console.log(`Made projects/${slug}. Start the editor with npm run dev and open it at http://localhost:4747/#/p/${slug}`);
      if (errors.length) process.exitCode = 1;
      return;
    }
    case "ingest": {
      if (!target || !existsSync(target)) throw new Error("ingest needs a video file");
      const slug = flag("slug") ?? slugFor(target);
      const canvas = flag("canvas");
      await ingest(projects, resolve(target), slug, log, { graphicsOnly: canvas === "youtube" && args.includes("--graphics-only"), canvas: canvas === "reel" || canvas === "youtube" ? canvas : undefined, title: flag("title") });
      console.log(`Imported projects/${slug}. Open it in the editor, or run: npm run studio -- check ${slug}`);
      return;
    }
    case "clip": {
      const file = args[2];
      if (!file || !existsSync(file)) throw new Error("clip needs a project and a video file");
      const slug = need(target);
      const id = flag("id") ?? slugFor(file);
      await addClip(projects, slug, resolve(file), id, log, flag("name"));
      console.log(`Added ${id} to projects/${slug}/clips. Drag it onto the A-roll track in the editor.`);
      return;
    }
    case "auphonic": {
      if (!target) throw new Error("auphonic needs a project");
      await cleanProject(projects, target, log);
      console.log(`Voice cleaned in projects/${target}. The original is source/voice.original.wav.`);
      return;
    }
    case "check": {
      const { resolved, issues } = resolveProject(projects, need(target));
      if (resolved) {
        console.log(`${resolved.canvas === "youtube" ? "youtube 16:9" : "reel 9:16"}: ${resolved.shots.length} shots, ${resolved.duration.toFixed(1)}s\n`);
        for (const s of resolved.shots)
          console.log(`  ${s.start.toFixed(2).padStart(7)} ${(s.end - s.start).toFixed(2).padStart(5)}s  ${s.layout.padEnd(7)} ${(s.visual?.kind ?? "").padEnd(10)} ${s.anchor}`);
      }
      for (const i of issues) console.log(`  ${i.level === "error" ? "ERROR" : "warn "}  ${i.message}`);
      if (issues.some((i) => i.level === "error")) process.exitCode = 1;
      else console.log(`\nOK. The editor has reloaded.`);
      return;
    }
    case "qc": {
      if (target === "--library") {
        const canvas = flag("canvas") === "reel" ? "reel" : flag("canvas") === "youtube" ? "youtube" : undefined;
        const { issues, sheets } = await runLibraryQc({ canvas, card: flag("card") }, undefined, (stage) => process.stdout.write(`\r  ${stage.padEnd(60)}`));
        console.log("");
        for (const i of issues) console.log(`  ${i.level === "error" ? "ERROR" : "warn "}  ${i.message}`);
        console.log(`\n${issues.filter((i) => i.level === "error").length} errors, ${issues.filter((i) => i.level === "warn").length} warnings. ${sheets.length} overview sheets in ${LIBRARY_QC.replace(ROOT + "/", "")}/`);
        if (issues.some((i) => i.level === "error")) process.exitCode = 1;
        return;
      }
      const slug = need(target);
      const at = flag("at")?.split(",").map(Number);
      // From the editor (`--status --cached`): progress goes to status.json, and graphics that have
      // not changed since they were last measured keep their result.
      const dir = join(projects, slug);
      const status = args.includes("--status");
      if (status) setStatus(dir, "Checking graphics");
      let result: Awaited<ReturnType<typeof runQc>>;
      try {
        result = await runQc(projects, slug, undefined, (stage) => (status ? setStatus(dir, stage) : console.log(`  ${stage}`)), at, undefined, args.includes("--cached"));
      } catch (e) {
        if (status) writeJson(join(dir, "status.json"), { stage: "QC failed", done: true, error: String((e as Error).message), at: new Date().toISOString() });
        throw e;
      }
      if (status) writeJson(join(dir, "status.json"), { stage: "Checked", done: true, at: new Date().toISOString() });
      const { issues, sheets, overview } = result;
      for (const i of issues) console.log(`  ${i.level === "error" ? "ERROR" : "warn "}  ${i.message}`);
      console.log(`\n${issues.filter((i) => i.level === "error").length} errors, ${issues.filter((i) => i.level === "warn").length} warnings. ${sheets.length} contact sheets in projects/${slug}/checks/qc/${overview ? "; overview.jpg shows every graphic settled" : ""}`);
      if (issues.some((i) => i.level === "error")) process.exitCode = 1;
      return;
    }
    case "mix": {
      const slug = need(target);
      const dir = join(projects, slug);
      const status = args.includes("--status");
      try {
        const out = previewMix(projects, slug, status ? undefined : log, (stage) => (status ? setStatus(dir, stage) : console.log(`  ${stage}`)));
        if (status) writeJson(join(dir, "status.json"), { stage: "Mixed", done: true, at: new Date().toISOString() });
        console.log(`Mixed ${out}`);
      } catch (e) {
        if (status) writeJson(join(dir, "status.json"), { stage: "Mix failed", done: true, error: String((e as Error).message), at: new Date().toISOString() });
        throw e;
      }
      return;
    }
    case "record": {
      console.log(`Wrote ${await record(projects, need(target), log)}`);
      return;
    }
    case "capture": {
      const url = args[2];
      if (!url || url.startsWith("--")) throw new Error("capture needs a URL: npm run studio -- capture <slug> <url>");
      const num = (n: string) => (flag(n) ? Number(flag(n)) : undefined);
      const { png, json } = await capture(projects, need(target), url, { name: flag("name"), from: flag("from"), to: flag("to"), dark: args.includes("--dark"), session: flag("session"), click: flag("click"), scale: num("scale"), width: num("width"), height: num("height") }, log);
      console.log(`Wrote ${png}\n      ${json}`);
      return;
    }
    case "signin": {
      const url = args[2];
      if (!target || !url) throw new Error("signin needs a name and a URL: npm run studio -- signin <name> <url>");
      console.log(`Wrote ${await signin(target, url, log)}`);
      return;
    }
    case "stills": {
      const times = (flag("at") ?? "").split(",").map(Number).filter((n) => !Number.isNaN(n));
      if (!times.length) throw new Error("stills needs --at with seconds, e.g. --at 3.2,8");
      for (const f of stills(projects, need(target), times, log, { feed: process.argv.includes("--feed") })) console.log(f);
      return;
    }
    case "frames": {
      for (const f of frameSheets(join(projects, need(target)), parseInt(flag("every") ?? "15"), log)) console.log(f);
      console.log("Look at the sheets, pick two or three times where the speaker is on camera, then run scan with --ref.");
      return;
    }
    case "scan": {
      const refs = (flag("ref") ?? "").split(",").map(Number).filter((n) => n >= 0 && !Number.isNaN(n));
      const ranges = scanCamera(join(projects, need(target)), refs);
      const total = ranges.reduce((t, [a, b]) => t + b - a, 0);
      console.log(`On camera ${total.toFixed(0)}s, in ${ranges.length} stretches:`);
      for (const [a, b] of ranges) console.log(`  ${a.toFixed(1)}s to ${b.toFixed(1)}s (${(b - a).toFixed(1)}s)`);
      return;
    }
    case "variants": {
      const { resolveVariants } = await import("./server/variants.ts");
      const v = resolveVariants(join(projects, need(target)));
      if (!v?.items.length) {
        console.log("  ERROR  no takes in variants.json");
        process.exitCode = 1;
        return;
      }
      for (const it of v.items) for (const p of it.problems) console.log(`  ERROR  ${it.id} (${it.label}): ${p}`);
      if (v.items.some((it) => it.problems.length)) process.exitCode = 1;
      else console.log(`${v.items.length} takes, all valid.`);
      return;
    }
    case "suggestions": {
      const problems = checkSuggestions(join(projects, need(target)));
      for (const p of problems) console.log(`  ERROR  ${p}`);
      if (problems.length) process.exitCode = 1;
      else console.log("Suggestions are valid.");
      return;
    }
    case "broll": {
      // broll index | broll describe | broll [search words]
      if (target === "index") {
        const index = indexLibrary(log);
        const n = describeLibrary(log);
        console.log(`${index.length} shots in ${brollFolder()}${n ? `; described ${n} new ones` : ""}`);
        return;
      }
      if (target === "describe") return void console.log(`Described ${describeLibrary(log)} shots`);
      for (const c of searchLibrary(args.slice(1).filter((a) => !a.startsWith("--")).join(" ")))
        console.log(`  broll:${c.id.padEnd(14)} ${c.duration.toFixed(1).padStart(5)}s  light ${String(c.brightness).padStart(3)}  ${c.description || "(not described)"}  [${c.tags.join(", ")}]`);
      return;
    }
    case "render": {
      const slug = need(target);
      const dir = join(projects, slug);
      const ask = { part: flag("part"), from: flag("from"), to: flag("to") };
      let preview: ReturnType<typeof pickPreview>;
      if (ask.part !== undefined || ask.from !== undefined || ask.to !== undefined) {
        const { resolved, issues } = resolveProject(projects, slug);
        if (!resolved) throw new Error(issues.map((i) => i.message).join("\n") || "the plan does not resolve");
        preview = pickPreview(resolved.parts ?? [], resolved.duration, ask);
      }
      // One export at a time: two at once overwrite each other's sections (2026-10-25).
      const release = acquireExportLock(dir, slug);
      try {
        // QC before anything renders: errors stop the export (--force to override).
        setStatus(dir, "Checking graphics");
        const qc = await runQc(projects, slug, log, (stage) => setStatus(dir, stage), undefined, preview?.range);
        const errors = qc.issues.filter((i) => i.level === "error");
        for (const i of qc.issues) console.log(`  ${i.level === "error" ? "ERROR" : "warn "}  ${i.message}`);
        if (errors.length && !args.includes("--force")) throw new Error(`QC found ${errors.length} errors; fix them (npm run studio -- qc ${slug}) or render with --force`);
        setStatus(dir, "Rendering");
        // YouTube videos keep the original picture and only render the graphic sections; reels are
        // short and graphics-heavy, so every frame is rendered.
        const youtube = readJson<{ canvas?: string }>(join(dir, "edit.json")).canvas === "youtube";
        const scaleArg = args.includes("--4k") || flag("scale") === "2" ? 2 : flag("scale") === "1" ? 1 : undefined;
        let last = -1;
        const out = youtube
          ? await exportOverOriginal(projects, slug, (stage) => setStatus(dir, stage), log, preview)
          : await renderFinal(projects, slug, (done, total) => {
              const pct = Math.floor((100 * done) / total);
              if (pct !== last && pct % 2 === 0) setStatus(dir, `Rendering ${pct}%`), (last = pct);
            }, log, (stage) => setStatus(dir, stage), preview, scaleArg);
        writeJson(join(dir, "status.json"), { stage: "Rendered", done: true, at: new Date().toISOString() });
        console.log(`Rendered ${out}`);
      } catch (e) {
        writeJson(join(dir, "status.json"), { stage: "Render failed", done: true, error: String((e as Error).message), at: new Date().toISOString() });
        throw e;
      } finally {
        release();
      }
      return;
    }
    case "cover": {
      // The cover as images to upload as the reel's cover: full size, and the 3:4 crop the grid shows.
      const slug = need(target);
      // --prompt: the kit for Higgsfield (portrait, logos, prompt) instead of drawing it here.
      if (args.includes("--prompt")) {
        const plan = readJson<{ cover?: unknown }>(join(projects, slug, "edit.json"));
        const cover = Edit.shape.cover.parse(plan.cover);
        if (!cover) throw new Error(`${slug} has no cover in its plan`);
        const kit = await coverKit(join(projects, slug), cover);
        console.log(`${kit}\n\n${readFileSync(join(kit, "prompt.txt"), "utf8")}\nMake it in Higgsfield with portrait.* and the logo files attached, then save it as projects/${slug}/cover.png; approve uses it.`);
        return;
      }
      // The plan's layout as cover.jpg, and both layouts beside it for Owain to choose from; he picks
      // one with "layout" in the plan's cover (2026-11-26: "generate both covers per reel").
      mkdirSync(join(projects, slug, "renders"), { recursive: true });
      const file = join(projects, slug, "renders/cover.jpg");
      await coverStill(projects, slug, file, log);
      const grid = join(projects, slug, "renders/cover-grid.jpg");
      run("ffmpeg", ["-v", "error", "-y", "-i", file, "-vf", "crop=1080:1440:0:240", "-q:v", "2", grid], { log });
      const both: string[] = [];
      for (const layout of ["portrait", "photo"] as const) {
        const f = join(projects, slug, `renders/cover-${layout}.jpg`);
        await coverStill(projects, slug, f, log, layout);
        both.push(f);
      }
      console.log(`${file}\n${grid}\n${both.join("\n")}`);
      return;
    }
    case "approve": {
      const slug = need(target);
      const r = await approve(projects, slug, { log });
      console.log(`Approved ${slug}:\n  ${[r.video, r.noCta, r.cover].filter(Boolean).join("\n  ")}`);
      const w = weekCount(projects);
      console.log(`This week: ${w.count} of ${w.target} approved.`);
      return;
    }
    case "airtime": {
      const slug = need(target);
      const record = loadRecord(join(projects, slug));
      if (!record) throw new Error(`${slug} is not approved; approve it first`);
      const a = airtime();
      if (!a) throw new Error("no Airtime token: set AIRTIME_TOKEN in .env");
      const r = await syncAirtime(join(projects, slug), record, { airtime: a, log, slug });
      if (r.airtime?.error) process.exitCode = 1;
      return;
    }
    case "unapprove": {
      const r = unapprove(projects, need(target));
      console.log(`Moved to the Trash:\n  ${r.video}\n  ${r.cover}`);
      await withdrawReel(r, { log });
      return;
    }
    case "approved": {
      const list = listApproved(projects);
      const w = weekCount(projects);
      if (!list.length) console.log(`No approved reels yet. They go to ${folderLabel()}.`);
      for (const { slug, record, state } of list)
        console.log(`  ${day(new Date(record.at))}  ${record.title}  (${slug})${state === "stale" ? "  OUT OF DATE: changed since it was approved" : ""}\n              ${record.video}`);
      console.log(`\nThis week: ${w.count} of ${w.target} approved.`);
      return;
    }
    case "style": {
      const sub = target ?? "list";
      if (sub === "list") {
        const packs = listStylePacks();
        if (!packs.length) console.log("No style packs found in styles/.");
        for (const p of packs) {
          const tags = [p.extends ? `extends ${p.extends}` : "", p.refs.length ? `${p.refs.length} ref(s)` : "", p.hasSfx ? "sfx" : "", p.hasMusic ? "music" : ""].filter(Boolean);
          console.log(`  ${p.id.padEnd(18)} ${p.name}${tags.length ? `  [${tags.join(", ")}]` : ""}`);
          if (p.description) console.log(`  ${"".padEnd(18)} ${p.description}`);
        }
        return;
      }
      if (sub === "show") {
        const id = args[2];
        if (!id) throw new Error("style show needs a pack id");
        const { pack, sfxDirs, musicDirs } = loadStylePack(id);
        console.log(JSON.stringify({ ...pack, sfxDirs, musicDirs }, null, 2));
        return;
      }
      if (sub === "validate") {
        const ids = args[2] ? [args[2]] : listStylePacks().map((p) => p.id);
        let bad = 0;
        for (const id of ids) {
          const errs = validateStylePack(id);
          if (errs.length) {
            bad += errs.length;
            console.log(`  FAIL  ${id}`);
            for (const e of errs) console.log(`        ${e}`);
          } else {
            console.log(`  ok    ${id}`);
          }
        }
        if (bad) process.exitCode = 1;
        return;
      }
      if (sub === "clone") {
        const [base, newId] = [args[2], args[3]];
        if (!base || !newId) throw new Error("Usage: npm run studio -- style clone <base> <new-id> [--name \"Name\"] [--inherit]");
        const loaded = cloneStylePack(base, newId, { name: flag("name"), inherit: args.includes("--inherit") });
        console.log(`Created style pack styles/${loaded.pack.id}/pack.yaml (${loaded.pack.name}).`);
        console.log(`Use it in studio.yaml (\`style: ${loaded.pack.id}\`) or in any project's edit.json.`);
        return;
      }
      if (sub === "from-image") {
        const name = flag("name");
        if (!name) throw new Error("Usage: npm run studio -- style from-image <img1> [img2...] --name <new-id> [--base ivory-clean]");
        const images: string[] = [];
        for (let i = 2; i < args.length; i++) {
          if (args[i] === "--name" || args[i] === "--base") {
            i++;
            continue;
          }
          if (!args[i].startsWith("--")) images.push(args[i]);
        }
        if (!images.length) throw new Error("style from-image needs at least one image path");
        const { loaded, copiedRefs, agentPrompt } = scaffoldStyleFromImages(name, images, { base: flag("base"), name: flag("title") ?? name });
        console.log(`Scaffolded style pack styles/${loaded.pack.id}/ with ${copiedRefs.length} reference image(s):\n  ${copiedRefs.join("\n  ")}`);
        console.log(`\nRun this prompt with agy, claude, or codex to extract the full style:\n\n${agentPrompt}`);
        return;
      }
      throw new Error("Usage: npm run studio -- style <list|show|clone|validate|from-image>");
    }
    case "context": {
      const slug = need(target);
      const at = flag("at");
      const from = flag("from");
      const to = flag("to");
      const selection = from !== undefined && to !== undefined ? { start: Number(from), end: Number(to) } : undefined;
      console.log(buildContextPacket(projects, slug, { note: flag("note"), selection, playhead: at ? Number(at) : 0 }));
      return;
    }
    default:
      console.log("Commands: doctor, demo, serve, film <plan.json> --out <new.mp4> [--draft], style <list|show|clone|validate|from-image>, context <slug>, ingest <file>, check <slug>, qc <slug>, stills <slug> --at <s>, frames <slug>, scan <slug> --ref <s>, capture <slug> <url>, signin <name> <url>, render <slug> [--part <name> | --from <s> --to <s>] [--force], approve <slug>, airtime <slug>, unapprove <slug>, approved");
  }
}

function need(slug: string | undefined): string {
  if (!slug || !existsSync(join(projects, slug, "project.json"))) throw new Error(`no project ${slug ?? ""}`);
  return slug;
}

main().catch((e) => {
  console.error(String(e.message ?? e));
  process.exit(1);
});
