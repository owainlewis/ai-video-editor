# Studio Agent Guide

Studio is an AI-native video editor driven by declarative plans (`projects/<slug>/edit.json`) and portable Edit Style Packs (`styles/<id>/pack.yaml`). Any coding agent (`agy`, `claude`, `codex`, or custom) can edit projects directly in this repository while the live editor reloads on every file save.

## Core Workflow

1. Read `projects/<slug>/transcript.txt` and `projects/<slug>/edit.json` before editing.
2. Read the active Style Pack's `styles/<pack>/pack.yaml`, `styles/<pack>/prompt.md`, and any reference images in `styles/<pack>/refs/`.
   For intros, product sequences and screen details, follow [the Workstreams study](docs/studies/workstreams.md). Before adding graphics, identify the actual action, the visible result and the moment to return. Leave clear footage alone.
3. Anchor every shot and visual reveal to exact spoken words from `transcript.txt`, never raw timestamps.
4. Edit `projects/<slug>/edit.json` directly. The editor saves a version on every change and reloads live.
5. For Instagram reels, write `projects/<slug>/caption.txt` with the call to action first, followed by a blank line, `---`, a blank line, and short body paragraphs in plain words from the transcript.
6. After every edit, run verification commands and fix every `ERROR`:

```bash
npm run studio -- check <slug>
npm run studio -- stills <slug> --at 3.2,8
npm run studio -- qc <slug>
```

Do not run `render` unless the user asks to export.

## Edit Style Packs

A Style Pack is a self-contained folder under `styles/<id>/`:

- `pack.yaml`: colors, typography, local `.woff2` fonts, stage textures/backdrop images, Remotion motion and transitions, default music and SFX mappings, and QC pacing rules. Supports `extends: <base-id>`.
- `prompt.md`: editorial taste, pacing, and layout instructions injected into the editing agent.
- `refs/`: reference screenshots or frames defining the target visual look.
- `assets/`, `fonts/`, `sfx/`, `music/`: pack-scoped media bundled with the style.

Useful commands:

```bash
npm run studio -- style list
npm run studio -- style show <id>
npm run studio -- style clone <base> <new-id>
npm run studio -- style from-image <img1> [img2...] --name <new-id>
npm run studio -- style validate [id]
npm run studio -- context <slug>
```

## Repo Boundaries

- `engine/`: pure TypeScript + Zod (`schema.ts`, `pack.ts`, `resolve.ts`, `qc.ts`). No disk or process imports.
- `effects/`: Remotion compositions (`Reel`, `Wide`, `pack.tsx`, `motion.tsx`, `clean/`, `apps/`).
- `media/`: ingest, transcription, plan resolution, pack loader, QC, export.
- `audio/`: Python audio mixer (`audio/mix.py`, `audio/library.py`).
- `server/` and `app/`: local HTTP/Vite editor server and React UI.
- Verify code changes with `npm run typecheck` and `npm test`.
