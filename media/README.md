# Media

## Overview

Everything that touches footage on disk: import, transcription, turning a plan into what the compositions render, the cut, stills, export, QC in a headless browser, the b-roll library, voice cleaning and camera scans. Plan logic lives in `engine/`, and this package feeds it files.

## Interface

- `project.ts`: `resolveProject(projects, slug, exportCut?)` returns `{ resolved?, issues }`. Also `LIBRARY`, and `useLogo(name)`: `library/logos/<name>.svg` (else `.png`) as a data URL.
- `ingest.ts`: `ingest(projects, file, slug, log?, choices?)`, `addClip(projects, slug, file, id, log?, name?)`, `transcribe`, `cleanWords`, `starterPlan`, `slugFor`, `projectMeta`, `setStatus`, `liveStatus`, types `Status` and `Choices`.
- `bin.ts`: `clips(dir)` (main first), `clipDir`, `clipPath`, `loadCut(dir)`, `clipWords`, `timeline(dir)`, `cameraOnTimeline(dir, cut)`, `clipLevels(dir, id)`, type `Clip` (a bin clip).
- `strip.ts`: the timeline's filmstrips. `makeStrip(dir, id)` draws a clip's strip (`build/strip.jpg`, one row of frames from its preview, a frame a second or sparser for a long clip, `stripPlan`) in the background with ffmpeg, once, and again only when the preview changes; `stripInfo` says where it is when current. `makeStrip` resolves true when it wrote a new strip, so the server sends a status event.
- `render.ts`: `renderFinal(projects, slug, onProgress, log?, onStage?, preview?)`, `prepareExport(projects, slug, onStage, log?, range?)`, `mixAudio(projects, slug, log?, flat?)`, `stills(projects, slug, times, log?)`, `coverStill(projects, slug, file, log?)` (the plain cover card as an image, never part of the reel; async), `noteFrame(projects, slug, t, marks, out, log?)` (the frame a review note was drawn on, with its marks over it; async), `verifyReel(out, length, size)`. A whole reel export renders to `build/render.mp4`, holds its last frame `END_HOLD` (0.6 s) on the way to `renders/final.mp4`, and also writes `renders/final-no-cta.mp4` and checks both into `checks/export-check.json` (`noCta`: length, loudness).
- `nocta.ts`: `renderNoCta(dir, resolved, final, config, size, log?)` makes the reel without its call to action from the finished export: the picture to `cta.end`, its last frame held `CTA_TAIL`, and its own mix (`build/audio.nocta.json`: the voice stops at `voiceEnd`, sounds after it dropped, the music fading at the new end). `NO_CTA` is its path. `holdEnd(from, out, length, seconds, log?)` holds a video's last frame in silence.
- `approve.ts`: `approve(projects, slug, opts?)` (async) returns the `ApprovalRecord`; `unapprove(projects, slug, opts?)`, `approval(dir)` (`state`, `ready`, `reason`, `record`), `approvalFacts(dir)`, `listApproved(projects)`, `weekCount(projects, now?)`, `moveToTrash(file, trash?)`, `loadRecord`, `approvedFolder()`, `trashFolder()`. Options: `folder`, `trash`, `now`, `log`, `cover`. It copies `reel-no-cta.mp4` beside `reel.mp4` when the plan names a `cta`, and refuses without a current one. The pure rules are in `engine/approve.ts`.
- `cardlibrary.ts`: `readCardLibrary(file?)` returns `{ cards, removed }` from `styles/library.json`; `setInLibrary(lib, id, on)` (pure); `saveInLibrary(id, on, file?)` writes it, refusing an unknown card or one the library never held. Read on each request, so no restart.
- `cutrender.ts`: `renderCut(projects, slug, onStage, log?, range?)` returns `FlatCut`. Also `hasCut`, `segmentFrames`, `XFADE`.
- `export.ts`: `exportOverOriginal(projects, slug, onStage, log?, preview?)`, `sections(r)`, `verifyExport(original, out, files, remove?, part?)`, type `Section`.
- `qc.ts`: `runQc(projects, slug, log?, onStage?, at?, range?, cached = false)`, `qcState(dir, r)`, `qcHash(r, i)`, `codeStamp()`, types `QcItem` and `QcReport`, and `runLibraryQc(opts, log?, onStage?)` return `QcResult`. Also `footageCuts`, `libraryVariants`, `LIBRARY_QC`.
- `previewmix.ts`: `previewMix(projects, slug, log?, onStage?)` writes `build/preview-mix-<key>.m4a`; `mixState(dir, slug)` returns the file and whether it is still fresh.
- `config.ts`: `loadConfig(root?)` (reads and checks `studio.yaml`; no file is `{}`, a bad one throws naming the setting), `safeConfig` (the same, or `{}` with one warning, so a typo never stops the editor), `configProblem`, `folderSetting(env, key, fallback)` (the environment, then `studio.yaml`, then `.env`, then the default), `coverCard(image)`, `Config`, `CONFIG_FILE`.
- `doctor.ts`: `runChecks(root?)` (the tools, settings and library this Mac has), `report(checks)`.
- `demo.ts`: `makeDemo(projects, log, { force })`, the sample reel `studio demo` makes from a `say` voice-over.
- `broll.ts`: `brollFolder()` (the library folder: `STUDIO_BROLL` in the environment, else `broll` in `studio.yaml`, else `.env`, `~` expanded, a relative path from the repo; `library/broll/` when unset), `clipsFolder()`, `loadLibrary`, `indexLibrary`, `describeLibrary`, `searchLibrary`, `useClip(projectDir, id)` (falls back to the project's own copy when the library no longer holds the shot), type `Clip` (a library shot, not the same as the bin `Clip`). `indexLibrary` keeps each shot at its source size (scaled down only past 4K) and frame rate.
- `auphonic.ts`: `cleanVoice(dir, title, log?)`, `cleanProject(projects, slug, log?)`, `ALGORITHMS`, `OUTPUTS`.
- `scan.ts`: `frameSheets(dir, every = 15, log?)`, `scanCamera(dir, refs)`.
- `capture.ts`: `capture(projects, slug, url, opts, log?)` returns `{ png, json, page }`. The json also lists the page's form fields (`fields`: label, box, the text's font, size, colour and background; disabled and read-only fields left out), and beside the PNG it saves each field with focus (`<name>-focus-<i>.png`, the page's own ring) and each box ticked (`<name>-check-<i>.png`), for an agent's `actions`; `pageName(url)`. Options: `name`, `from`, `to`, `dark`, `session` (a saved sign-in), `click` (a tab or button's text, clicked after load), `scale` (3), `width` (900), `height` (1400). CLI: `npm run studio -- capture <slug> <url> [--name n] [--from "heading"] [--to "next heading"] [--dark] [--session name] [--click "Tab"] [--scale 3] [--width 900] [--height 1400]`.
- `session.ts`: `signin(name, url, log?)` opens Owain's Chrome on `url` in a fresh profile and saves the session's cookies and local storage to `.sessions/<name>.json` (gitignored) every two seconds until he closes the window; `loadSession`, `cookieParams`, `storageScript` put it back into a headless browser. `capture --session <name>` and `record.json`'s `session` use it. CLI: `npm run studio -- signin <name> <url>`.
- `tools.ts`: `run`, `ffmpeg`, `ffmpegProgress`, `hasHardwareH264`, `probeDuration`, `probeAudioDuration`, `loudness`, `envValue(name)` (the environment, else `.env`), `probeSize`, `mediaProbe(dir)`, `probeRate`, `speechEnd`, `imageSize`, `readJson`, `writeJson`, `ROOT`, `FPS` (30), type `Log`.

## Invariants

### Resolving

- `resolveProject` returns no `resolved` and writes nothing when `cut.json` is invalid, `edit.json` fails the schema, or a filmed reel has no `face`. Other error issues are returned and the build files are still written.
- `project.json` and `edit.json` must exist. A missing one throws.
- An `image` visual whose source has a page json beside it (`assets/pages/<name>.json`, from `capture`) gets its `phrase` marks and cameras turned into rects (`engine/page.ts`). A phrase the page lacks, or any phrase on an image with no page json, is an error.
- With a cut, an empty cut or a non-empty `remove` is an error.
- `exportCut` writes separate `build/edit.export.json` and `build/audio.export.json`, so the editor cannot swap the flattened cut out from under a running export.
- A `video` visual's source can be used once in a plan. Kept shots do not count.

### Export

- This package takes no export lock and does not call QC before exporting. `cli.ts` does both for `render`: it holds `build/export.lock` and refuses on QC errors unless `--force` is passed.
- `renderFinal` and `exportOverOriginal` throw on resolve errors.
- `exportOverOriginal` does not throw when verification finds a problem. It logs the issues and writes them to `checks/export-check.json`.
- `verifyExport` errors: length more than 0.15 s from the original minus removals, a different pixel size, an `over` section that looks the same as the original, or another graphic section that does not match its render. It warns when loudness is above -10 or below -18 LUFS.
- `sections` skips kept shots and `full` shots. Alpha is used only for `over`.
- `renderCut` throws if the project has no cut, if a segment's frame count is wrong, or if picture or voice drift from the timeline.

### QC

- `runQc` returns errors instead of throwing. It renders nothing to video.
- `runQc` writes `checks/qc/report.json` (with one entry per graphic: id, hash, strip, issues) and `checks/qc/cache.json`. With `cached`, a graphic whose `qcHash` and `codeStamp` match the last run keeps that result and is not measured again. Without it (the CLI default and every export) each wanted graphic is measured afresh. Graphics a partial run leaves out keep their last result if it is still good.
- `codeStamp` is the newest change time in `effects/`, `styles/`, `engine/qc.ts`, `app/qc.tsx` and `media/qc.ts`. A change there makes every kept result stale.
- `qcState` lists as `stale` every graphic with no result for its current hash, so an old pass is never read as a pass.
- `previewMix` is the real mix on the plan as it is, written beside the export's files, never over them (`build/preview/`, `build/audio-preview/`). With a cut it joins the voice from the clips' voice tracks end to end, without the export's crossfades.
- With no `resolved`, it returns early and leaves `checks/qc/` alone.
- It checks shots with a visual, not `keep`, and not `full`.

### Approving

- `approve` refuses (409) a YouTube project, a reel with no `renders/final.mp4`, an export not newer than both `edit.json` and `cut.json`, an export check older than the export or with errors, and a reel whose export is running (`build/export.lock` held by a live pid).
- Each reel gets its own folder, `<YYYY-MM-DD> <title>/`, holding `reel.mp4`, `image.jpg` (the cover) and, when the project has one, `caption.txt`. The date is local and the title comes from `edit.json` through `fileTitle` (no `/ \ : * ? " < > |` or control characters, single spaces, no dots at either end, 80 characters at most). When the folder name is taken by anything that is not this reel's own folder, ` (2)`, ` (3)` and so on is added. Unapproving moves the folder to the Trash.
- Each file is copied in under a hidden `.<name>.partial` and renamed, so the folder never holds half a file. The reel's earlier files go to the Trash only after the new ones are in place; a file with the same name is replaced in place.
- `approve` fails if `renders/final.mp4` changed while the cover was drawn.
- `approved.json` is the record: `{ at, video, cover, title }`, paths absolute. The week count reads these records, not the folder, so moving files on from the folder does not change it.
- `moveToTrash` never replaces a file in the Trash: a taken name gets the time, as Finder does.

### Status and clips

- `setStatus` writes `done: false` with the pid. `ingest` and `addClip` end with `done: true`, as Ready or Failed, and rethrow on failure.
- `liveStatus` reports `Interrupted` when a job is not done and its pid is dead.
- The main clip lives at the project root and uses `project.json`. Others live in `clips/<id>/` with `clip.json`.
- `ingest` never overwrites an existing `edit.json`.
- `slugFor`: lowercase, other characters become `-`, 40 characters at most, falling back to `clip`.
- Nothing in this package checks that slugs or clip ids are unique. `server/index.ts` numbers them on upload.

### Capture

- A page is captured light unless `dark` is set, since pages honour `prefers-color-scheme`.
- `from` finds a heading that starts with the text, else the smallest element whose text (or image alt text) starts with it. `to` is searched after it. Without `from` the capture starts at the top of the page and runs to `to` or `height` CSS px.
- With `from`, the section is scrolled into view, every fixed or sticky element that does not hold it is hidden, and the capture is the section's column (`article`, `main` or `.markdown-body`) with 24 px of page each side.
- Everything is measured in viewport coordinates, and the window grows (up to twice) until the section fits, because some pages scroll an inner panel that paints only what is on screen.
- The json's boxes are normalised 0 to 1 of the PNG, one per word, with its block. `scale` and `size` (CSS px) let `resolveProject` judge how large page text shows.

### Tools and voice

- `run` throws on a non-zero exit and defaults its working directory to the repo root.
- `cleanVoice` always uploads `source/voice.original.wav`, which is created once. It throws rather than replace the voice when the cleaned length differs by more than 0.05 s.
- Auphonic is polled every 5 s with no timeout.

## Side Effects

- Child processes: `ffmpeg`, `ffprobe`, `npx remotion`, `uvx --from mlx-whisper mlx_whisper`, `uv run ... python -m audio.mix`, and `claude -p` for b-roll descriptions.
- Network: `https://auphonic.com/api`, with `AUPHONIC_API_KEY` from the environment or `.env`.
- Network: `capture.ts` opens the page in headless Chrome (its user agent without "Headless") and fetches its favicon.
- Local server: `qc.ts` runs an HTTP server on 127.0.0.1 and opens headless Chrome through `openBrowser`.
- Writes in a project:
  - `ingest` and `addClip`: `project.json`, `edit.json`, `status.json`, `transcript.json`, `transcript.txt`, `source/`, `build/preview.*`, `build/whisper/`, `checks/frame.jpg`, and `clips/<id>/`. `ingest` also creates `renders/` and `history/`.
  - `resolveProject`: `build/edit.resolved.json` and `build/audio.json`, or the export pair. It copies b-roll into `assets/broll/`.
  - `capture`: `assets/pages/<name>.png`, `<name>.json` and `<name>-icon.<ext>`.
  - `clipLevels`: `build/level.json`. `footageCuts`: `build/cuts.json`. `scanCamera`: `build/camera.json`.
  - `makeStrip`: `build/strip.jpg` and `build/strip.json` in each clip's folder.
  - `mixAudio`, and so `renderFinal` and `exportOverOriginal`, through the `audio.mix` child process: `build/mix.wav` and `build/audio/`.
  - `renderFinal` and `exportOverOriginal`: `renders/final.mp4`, or `renders/part-<name>.mp4` with a `preview`, and `checks/export-check.json` (with a `preview`, `checks/part-<name>-check.json`). `exportOverOriginal` renders its graphics into `build/export/` and deletes the folder once the export is checked. A reel's check (`verifyReel`) errors on a length more than 0.15 s from the plan, a size other than 1080x1920, or sound missing or shorter than the picture, and warns on loudness outside -18 to -10 LUFS.
  - `approve`: `build/cover.jpg` and `approved.json`. `unapprove` removes `approved.json`.
  - `renderCut`: clears and writes `build/cut/`.
  - `runQc`: clears and writes `checks/qc/`. `stills`: clears and writes `checks/stills/`. `frameSheets`: clears and writes `checks/frames/`, writes contact sheets to `checks/frames-<k>.jpg`, and returns their paths.
  - `cleanVoice`: replaces `source/voice.wav`, and writes `source/voice.original.wav`, `build/auphonic/` and `build/preview.m4a`.
- Writes outside the repo: `approve` writes to the approved folder (`STUDIO_APPROVED`, else `approved` in `studio.yaml`, else `~/Reels/Approved`, made if missing; on Owain's Mac, Google Drive's `My Drive/Content/Reels/Approved`); `approve` and `unapprove` move files to the Trash (`STUDIO_TRASH`, else `~/.Trash`).
- Writes in the b-roll library folder (`brollFolder()`; on Owain's Mac `~/YouTube/b-roll`, outside the repo): `index.json`, `.clips/`, uploaded clips and `job.log`.
- Writes in the library: `library/qc/` (cleared by `runLibraryQc`).

## Verification

- Run: `npm test` and `npm run typecheck` from the repo root.
