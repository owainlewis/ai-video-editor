# Script to reel

On an Apple Silicon Mac, run `npm ci` in Studio, then `npm run reel:setup` and `npm run dev`. Choose **New reel** or visit `/#/reel`. Paste a short English script and select **Generate V1**. The faster local British voice defaults to 1.12×. Use **Edit as new** to try another wording or speed without changing a finished cut.

## Local setup

- Install Node 22+, uv, current stable Rust (tested on 1.101), command line tools and FFmpeg with x264. Install whisper-cpp for A-roll and phrase alignment. Check that `whisper-cli` is on PATH.
- Install Inter-Regular.ttf and Inter-Bold.ttf under /Library/Fonts, JetBrainsMono-Regular.ttf under ~/Library/Fonts and the macOS supplemental Georgia Italic font. These are copied into the local cache only.
- Setup downloads and verifies Kokoro v1.0 int8 and the voices file. With whisper-cli available it also installs the English small Whisper model. Set STUDIO_WHISPER_MODEL to a local model path to use another one. On older x264 hosts place a compatible arm64 libx264.a (tested with ABI 165) in fframes/reel/.cache/codec before building. The renderer uses GPL-enabled Fframes with Metal.
- Rerun setup after changing the renderer. After setup narration, alignment, mixing and rendering run locally. The model is a stock voice. Speaker cloning and automatic shot recognition are outside this workflow.

## Default reel style

New reels use two 1080 × 864 panels. Graphics and screen evidence stay above the fixed 192px off-white caption band. A supporting graphic, voice waveform or B-roll plays below. Each caption uses the same 78px Inter font and baseline. The native [motion library](../motion/src/split.rs) includes logo cards, typing, excerpts, linked steps, action buttons and transitions. The [picture planner](../../engine/reel-art.ts) chooses from the actual words. Most cuts are straight. Chapter boundaries can get a warm burn, terminal and repository scenes a short glitch. Effects are spaced by at least three seconds.

Separate up to ten scripts with `---` alone on a line. Generate once to queue them serially. Open individual drafts from Projects while the rest finish. The same API returns `{slugs: [...]}` for a batch. Each script can have up to 6,000 characters.

### Real screen captures

Save a recording or screenshot under **B-roll → captures**. Start a line with a silent cue to use it over the first spoken beat on that line.

```text
[show: signup.mp4] See how this **button sits too low**?
Open the Elements panel.
[show: styles.png] Here is the **extra margin**.
```

Record a close view of the action at source, ideally 2160 × 1728 or larger. Increase browser zoom before capturing small text. Studio fits the entire screen inside the panel without enlarging it and rejects fitted pictures below 480px wide or 144px tall. A screenshot cannot recover detail lost before import. The composer uses the local files you specify. It does not browse, invent product results, or put screen captures in the random B-roll pool. It saves a project copy for a later take.

## Editing

Write one numbered item per paragraph. The parser recognises numbered chapters, a short command in backticks, a percentage, a quoted phrase, a simple A → B relationship and a closing prompt such as Comment “GUIDE”. Use **double asterisks** around a short phrase to suggest a headline in ordinary prose. The markers are silent. Watch the generated result to check names, pronunciation and automatic graphics. [Ten reference openings](../../docs/studies/reel-openings.md) explain the timing choices.

Use **Add A-roll** with a single clean, centred read of the same script under ten minutes. Trim false starts first. The whole recording plays at its own pace. Studio aligns the graphics to your words and retimes screen footage to preserve the visible action. The take fills the lower panel throughout. Frame your face near the centre of a landscape shot or in the upper half of a vertical one. Drop the file on the reel to upload it. Different wording can cause a mismatch. The original faceless version remains available. **Save MP4** saves whichever version is selected.

The three folder buttons open ~/YouTube/Studio/{sfx,b-roll,music}. Override the root with STUDIO_REEL_LIBRARY. Supply media you have permission to use. The folders can be empty. The voice waveform fills missing footage. Silent footage is selected in filename order, preferring shots long enough for each line. The first audio file in music is the bed. Top-level files precede subfolders. Effects match filenames containing whoosh, thud, key, accent, chime, click or tap. Only matching cues play. Keep unselected music outside the library if you remove the main bed.

## Reviewing a draft

Open **Automated review** to jump to a flagged moment. **First cut** and **Revised** keep the same playhead position. **Save MP4** uses the selected cut. A recorded take always owns the lower panel and has a separate report.

Studio checks the encoded file for timing, dimensions, decode errors, audio levels and missing sound. It compares both panels at four samples per second, excluding the caption bar. It also checks the edit plan for repeated captions, filler panels, runs of stock footage, small captures and some common scripted reactions. Those checks can miss bad edits or flag a deliberate hold. They cannot verify facts, pronunciation, taste, the relevance of a clip or a claim about audience retention.

Studio can replace an echo with a chart, a tool from the script or local footage. A long stat can get a slow push. A revision must clear at least one finding without introducing another. Studio can restore a regressed shot and check once more. If the revision fails, the first cut stays active. If the first encode fails technical validation, the job fails before updating the active version.

For a code change, add a silent note to the end of the capture line. Use a short label and two different values of up to 24 characters each. Verify them against the actual code. The first spoken beat on the line gets the diff in the lower panel. A-roll replaces it.

```text
[show: styles.png] The extra margin pushes this button down. [change: #tickets | margin-top: 32px -> margin-top: 0]
```

Agents can read `review` or `takeReview` from the reel endpoint. Each report includes `selected.issues` with seconds, codes and messages, integrated LUFS and true peak in dBTP. Accepted comparisons add `first` and `original`. Rejected attempts keep their findings under `rejected`. Render plans sit beside their MP4s. Old reels without reports stay playable.

See the [three-reel review](../../docs/studies/reel-qa.md) for the viewing test.

## Agent access

Use the local Studio server, with its actual port in place of 4747.

```sh
curl -sS -H 'Content-Type: application/json' -d '{"script":"Can a model catch its own mistakes?\nOne. Write a test.","speed":1.12}' http://127.0.0.1:4747/api/reels
# Use the returned slug, then wait until status.done and check for status.error.
curl -sS "http://127.0.0.1:4747/api/reels/$slug"
curl -sS --data-binary @take.mov -H 'Content-Type: video/quicktime' "http://127.0.0.1:4747/api/reels/$slug/camera?name=take.mov"
```

The optional JSON fields `music` and `musicStart` select a filename relative to the music folder and a cue in seconds, for example `{"music":"Alternates/Strings.wav","musicStart":12.5}`. Explicit selections use light compression, a small dip around the speech band and a longer fade. This choice stays with the project for A-roll. Separate requests can run concurrently.

The project folder contains reel.json, workspace/ for takes, and renders/ for versioned 1080 × 1920, 30 fps MP4s and timing plans. The status endpoint returns the active faceless and camera filenames. Read /<slug>/renders/<filename> from the same server. This is a separate Fframes workflow. Import a finished video to use the classic edit.json timeline.
