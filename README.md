# Studio

Choose **New video** in Studio. Select Instagram or YouTube, upload a video or choose local footage, then click **Edit**. The browser connects to a local server on your Mac.

Keep originals in `~/Video/instagram` and `~/Video/youtube`. Studio lists videos directly in each folder and one level below. Uploads go into separate subfolders so matching camera filenames stay separate. You can set an absolute `STUDIO_VIDEO_DIR` before startup to use another root.

Every graphic is anchored to a spoken word, so it lands on what you say and follows your words through any re-cut. The graphics come from a kit of real components: Claude Code and Codex windows, real web pages, diagrams, code, charts and text cards.

## Instagram Reel

[Set up the local renderer](fframes/reel/README.md) once. Use a camera recording with sound. Studio transcribes your words and makes a vertical cut with timed visuals. Check names and wording before publishing.

## YouTube

Choose **YouTube** and drop in a finished 16:9 edit. Select words or a time range to add graphics, or use **Suggest graphics**. The cut and mix are locked. Export composites the graphics over the original source and encodes an SDR Rec. 709 MP4. Full exports copy the original AAC stream. Other audio formats and partial exports use AAC encoding. Existing timeline projects keep their editing tools.

## Quick start

You need an Apple Silicon Mac (M1 or later). Transcription runs on the Mac with mlx-whisper.

1. Install the tools, if you don't have them:

   ```bash
   brew install node ffmpeg uv
   ```

   ```bash
   npm install -g @anthropic-ai/claude-code
   ```

   Then run `claude` once and sign in. Studio uses your Claude Code login to make edits.

2. Get the code and its packages:

   ```bash
   git clone https://github.com/owainlewis/ai-video-editor.git
   ```

   ```bash
   cd ai-video-editor && npm install
   ```

3. Check your setup. It lists anything missing and how to fix it:

   ```bash
   npm run studio -- doctor
   ```

4. Make the sample reel. Your Mac reads a short script aloud and Studio builds a 20-second reel from the kit. The first run downloads the Whisper model (about 1.6 GB), so allow a few minutes:

   ```bash
   npm run studio -- demo
   ```

5. Start the editor and open the sample:

   ```bash
   npm run dev
   ```

   Then go to <http://localhost:4747/#/p/demo>. Press space to play.

## Your first edit

In the editor, select a few words on the timeline, type a note in the chat panel ("put a diagram here showing the three steps") and send it. Claude changes `projects/demo/edit.json`, runs the checks, and the editor reloads with the change. Every change is saved as a version, so you can undo.

You can also edit from a terminal. Run `claude` in this folder and ask it to change a project. It reads `CLAUDE.md`, which tells it how plans work.

## Your own video

For the classic timeline editor, import a clip from the terminal.

```bash
npm run studio -- ingest ~/Movies/my-take.mp4
```

The CLI infers the format from the footage. Use `--canvas youtube --graphics-only` to lock a finished cut. Studio transcribes it and writes a starter plan in `projects/<name>/`. Then ask Claude for an edit.

When you're happy, press Export in the editor. It checks every graphic first and writes `renders/final.mp4`.

## Make it yours

Studio ships with Owain Lewis's house style. Change these to make it yours:

- `CLAUDE.md`: how Claude edits, the look of a reel and the rules it holds to. It mentions Owain's own folders and accounts in places; change them to yours.
- `docs/RULES.md`: dated notes from real edits. They win over everything else, so replace them with your own as you go.
- `library/music/`: add your own licensed tracks. The repo ships none, so reels have no music until you do. See `library/music/README.md`.
- `library/sounds/`: sound effects, one folder per kind (whoosh, pop, key). None ship; reels are silent apart from the voice and music until you add some.
- `library/covers/`: a blank portrait card of yourself for reel covers. Name it in `studio.yaml` (`cover: me`).
- `library/logos/`: the official logos the graphics use (`"logo:claude"`). Add more as SVGs.

## Settings

Your settings go in `studio.yaml`. Copy the example and change what you like; every setting is optional:

```bash
cp studio.example.yaml studio.yaml
```

- `music`: the track a new reel starts with, where in it to begin, and how far under the voice it sits.
- `broll`: a folder of your own b-roll, shared by every project.
- `approved`: where `approve` copies finished reels.
- `cover`: your blank portrait card in `library/covers`, for reel covers.

Secrets go in `.env` instead (copy `.env.example`). Today that is only `AUPHONIC_API_KEY`, to clean up the voice with [Auphonic](https://auphonic.com) (`npm run studio -- auphonic <slug>`).

`npm run studio -- doctor` checks `studio.yaml` and names any setting that is wrong.

Google Chrome is only needed to film pages behind a login (`signin`).

## The Mac app

`npm run app` opens Studio in its own window, with no server to start. `npm run app:build -- --install` puts `Studio.app` in Applications. See `electron/README.md`.

## Troubleshooting

- **Something is missing.** Run `npm run studio -- doctor`. It names each missing tool and the command that installs it.
- **Import hangs on "transcribing".** The first import downloads the Whisper model. Later imports start in seconds.
- **Claude doesn't answer in the chat panel.** Run `claude` in a terminal and sign in again.
- **Port 4747 is busy.** Run `npm run studio -- serve --port 4760`.
- **A check fails.** `npm run studio -- check <slug>` lists every problem in the plan, with what to change.

## Reference

- `CLAUDE.md`: how Claude edits a project.
- `docs/ARCHITECTURE.md`: how it fits together.
- `docs/FORMATS.md` and `docs/HOOKS.md`: reel formats and hooks that work.
- `docs/RULES.md`: the house rules, learned from notes.
- `CONTRIBUTING.md`: working on Studio itself.

## License

The code is MIT licensed (`LICENSE`). The logos in `library/logos/` belong to their companies and are included only to show their products.

## System Overview

One file drives everything: the plan, `projects/<slug>/edit.json`. Claude or the editor changes it. `resolveProject` in `media/project.ts` joins the plan to the transcript and writes `build/edit.resolved.json`, which is what the compositions render. The editor plays those compositions live. An export renders the same ones to a file.

The packages sit in layers:

- `engine/` is pure logic: the schema, timing and checks.
- `effects/` and `styles/` draw the picture.
- `media/` and `audio/` do the work on disk.
- `server/` and `app/` are the editor.

## Local Interface & Invariants

`cli.ts` is the command line. Run it with `npm run studio -- <command>`. `npm run dev` runs `serve`.

| Command | Arguments and flags | Calls |
| --- | --- | --- |
| `serve` | `--port` (default 4747) | `startServer` |
| `ingest` | `<file>`, `--slug`, `--canvas reel\|youtube`, `--title` | `ingest` |
| `clip` | `<slug> <file>`, `--id`, `--name` | `addClip` |
| `auphonic` | `<slug>` | `cleanProject` |
| `check` | `<slug>` | `resolveProject` |
| `qc` | `<slug>`, `--at` | `runQc` |
| `qc --library` | `--canvas`, `--card` | `runLibraryQc` |
| `stills` | `<slug>`, `--at` | `stills` |
| `frames` | `<slug>`, `--every` (default 15) | `frameSheets` |
| `scan` | `<slug>`, `--ref` | `scanCamera` |
| `variants` | `<slug>` | `resolveVariants` |
| `suggestions` | `<slug>` | `checkSuggestions` |
| `broll index` | none | `indexLibrary`, then `describeLibrary` |
| `broll describe` | none | `describeLibrary` |
| `broll` | `[words]` | `searchLibrary` |
| `render` | `<slug>`, `--force` | `runQc`, then `exportOverOriginal` or `renderFinal` |

Invariants in `cli.ts`:

- `need` throws unless `projects/<slug>/project.json` exists. `auphonic` and `ingest` do not call it.
- `render` allows one export per project. It throws if `build/export.lock` holds the pid of a live process. A lock with a dead pid is replaced.
- `render` runs QC first. Any error stops it unless `--force` is set.
- `render` uses `exportOverOriginal` only when the plan's `canvas` is `youtube`. Everything else uses `renderFinal`.
- `check`, `qc`, `variants` and `suggestions` set exit code 1 when they find errors. An unknown command prints usage and does not fail.

Side effects in `cli.ts`:

- `render` writes and removes `build/export.lock`, and writes `status.json` in the project.
- The other file, process and network effects are in the packages it calls.

`remotion.config.ts` sets global Remotion config when it loads:

- JPEG frames at quality 95 and the `h264` codec.
- CRF 17, unless `REEL_PRORES` is set.
- Public dir `projects`, entry point `effects/index.ts`.

## Subdirectories & System Boundaries

- `app`: [./app/README.md](./app/README.md) - The React editor UI, and the page headless QC measures.
- `audio`: [./audio/README.md](./audio/README.md) - The Python mix of voice, music and sound effects into `build/mix.wav`.
- `effects`: [./effects/README.md](./effects/README.md) - The Remotion compositions and every visual.
- `engine`: [./engine/README.md](./engine/README.md) - The plan schema, word-anchored timing, cut maths and checks. No side effects.
- `media`: [./media/README.md](./media/README.md) - Import, transcription, plan resolution, stills, export, QC, the b-roll library and Auphonic.
- `server`: [./server/README.md](./server/README.md) - The local API: project files, plan watching, versions, jobs and headless Claude.
- `styles`: [./styles/README.md](./styles/README.md) - The style tokens and card catalog.

Not covered by a contract: `docs`, `research`, `library` and `projects`, which hold no code of their own, and `hyperframes`, whose only code is GSAP scripts inside its HTML compositions. The tests are in `tests`.

## Global Invariants

- `Edit` in `engine/schema.ts` defines the plan. When `edit.json` fails it, `resolveProject` returns no resolved plan and writes nothing.
- Shots and reveals anchor to spoken words, not seconds (`engine/resolve.ts:resolveShots`). A missing shot anchor is an error and drops the shot. A missing reveal anchor is an error, keeps the shot and shows the reveal at the shot's start. With a cut, both are warnings: the shot is left out, or the reveal shows at the start.
- `engine/` imports only `zod` and its own files, so it stays free of disk and process access.
- The editor and the export use the same compositions in `effects/`.

## Global Side Effects

- Files: `media/` and `server/` read and write under `projects/<slug>/`. They also write `library/broll/` and `library/qc/`. `server/` also writes uploads to `projects/.uploads/` and moves deleted projects to `projects/.trash/`.
- Child processes: `ffmpeg`, `ffprobe`, `npx remotion`, `npx tsx cli.ts` (the server's long jobs, run detached), `uvx mlx_whisper`, `uv run python -m audio.mix`, `claude -p`, and headless Chrome for QC.
- Network: Auphonic, at `https://auphonic.com/api`, with `AUPHONIC_API_KEY`. Render can also load image paths that start with `http` or `https`.
- Local servers, all on `127.0.0.1`: the editor on 4747 or one of the next 20 ports, and a QC server on a random port during QC.

## System Verification

- Run: `npm test`
- Run: `npm run typecheck`
