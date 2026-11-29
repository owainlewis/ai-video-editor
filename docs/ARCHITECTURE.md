# Architecture

## The idea

The edit is data, not pixels. A project's plan (`edit.json`) says what is on screen and when, anchored to the words spoken. The editor draws the plan live in the browser from a light preview copy of the footage. Claude edits the plan; Owain watches it change. Video is rendered once, when he exports.

That keeps feedback cheap on long videos: a note costs seconds, not a re-render.

## Flow

1. **Import** (`media/ingest.ts`). A clip becomes `projects/<slug>/`: a 30 fps working copy, the voice, a 1080p preview with a keyframe every half second (for scrubbing), a word-level transcript (mlx-whisper, cleaned of invented words), and a starter plan. More clips (other takes, a screen recording) join the project's bin in `clips/<id>/` with the same import (`studio clip <slug> <file>`, or Takes in the Media tab).
2. **Cut** (`cut.json`, `engine/cut.ts`, `media/bin.ts`). What of the footage plays, in order: segments of the bin's clips, each from an in point to an out point in its own clip. The A-roll track edits it. A project with no `cut.json` plays its first clip whole, as before.
3. **Resolve** (`media/project.ts`, `engine/resolve.ts`). The plan becomes `build/edit.resolved.json`: shots with times, caption chunks and sound events, plus every house-rule check. With a cut, each clip's words are moved to where they play first, so shots anchored to spoken words follow them through any re-cut. This runs on every change.
4. **Play** (`app/`, `effects/`). The editor plays the resolved plan through the same Remotion compositions the final render uses, so the preview is the real thing. A cut plays segment by segment from the clips' previews (`effects/cut.tsx`). The gallery (`app/Gallery.tsx`) plays one graphic at a time the same way: each library card's sample, and each shot of every project on its own (`effects/preview.ts`). That is where graphics are designed and checked; nothing is rendered to a file. On a reel, the beat view (`engine/beats.ts`, `app/Beats.tsx`) steps through it a change at a time, each beat about 2 s, so every graphic is checked on its settled frame.
5. **Change** (`server/`). The server watches every `edit.json` and `cut.json`. A change, from the chat panel, from Claude Code in a terminal, from the timeline or by hand, is saved as a version (`history/`), resolved, and pushed to open editors. Undo and redo step through the versions.
6. **Chat** (`server/agent.ts`). A note becomes a headless `claude -p` run in this repo, with the selected section and its words. Claude follows `CLAUDE.md`, edits the plan and runs the checks. One Claude session per project, so follow-ups have context.
7. **Review** (`engine/review.ts`, `server/review.ts`, `app/Review.tsx`). Before an export, every graphic is an item in `review.json`: Owain approves it or asks for a change, and drops notes on the timeline. An item is known by its shot id and a hash of what it shows, so a graphic that changes later goes back to waiting with the old version kept beside it. Open notes and changes go to Claude as one run; Claude answers each in `review-replies.json`. QC runs from the editor and keeps each unchanged graphic's result (`media/qc.ts`), and the sound can be mixed for the player (`media/previewmix.ts`). Export opens a pre-flight sheet: plan errors, QC, review, notes.
8. **Export** (`media/export.ts`, `media/render.ts`). A cut is first flattened from the original files with ffmpeg (`media/cutrender.ts`: frame-exact trims, joined without encoding again, the voice crossfaded 5 ms at each join). Then mix the audio (`audio/`) and lay the graphics over the picture: YouTube renders only the graphic sections over the original, reels render every frame with the picture as footage. The picture never goes through Remotion on its own.
9. **Test a part** (`engine/parts.ts`). A plan can name its parts (intro, part 1), each starting on spoken words and running to the next. `render --part <name>` runs the export above limited to that part: only its stretch of the cut is flattened, only its graphics are QC'd and rendered, and the audio is the whole video's mix, read from there. The plan keeps the whole video's times throughout, so a graphic draws the same frames it will in the finished video; a graphic that crosses the edge of the part is just cut there.

## Modules

| Folder | What | Depends on |
|---|---|---|
| `engine/` | Plan schema, word anchoring, shot timing, lints. Pure. | nothing |
| `effects/` | Remotion compositions (`Reel` 9:16, `Wide` 16:9) and every visual. The reel kit is `effects/apps/` (app windows) and `effects/clean/` (the clean reel, its text and diagram parts). | engine, styles |
| `styles/` | Ivory tokens (the YouTube look) and the card catalog with typed slot limits. | engine |
| `media/` | Import, project resolution, the b-roll library, page recording (`record`), stills, render. Files and ffmpeg. | engine, effects, styles |
| `audio/` | The mix: voice untouched, music bed, sound effects, loudness. Python. | |
| `server/` | Local HTTP API, file serving, the plan watcher, versions, the chat bridge. | media |
| `app/` | The editor: projects, player, timeline, chat. | engine, effects |
| `electron/` | The Mac app: runs the repo's server, shows the editor in a window, menu bar, notifications, `studio://` links (`electron/README.md`). | server (as a process), engine |

`engine/`, `effects/`, `styles/` and `audio/` are ported from `ai-reel-editor` with their tests. Each carries lessons from real edits; change them deliberately.

## Not yet

- No FCPXML: graphics are laid over the original in Studio's export, not handed to Final Cut as a timeline.
- The reel kit is small. Growing it is the next work (`docs/ROADMAP.md`).
