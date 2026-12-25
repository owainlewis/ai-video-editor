# Script to reel

On an Apple Silicon Mac, run `npm ci` in Studio, then `npm run reel:setup` and `npm run dev`. Choose **New reel** or visit `/#/reel`. Paste a short English script and select **Generate V1**. The faster local British voice defaults to 1.12×. Use **Edit as new** to try another wording or speed without changing a finished cut.

## Local setup

- Install Node 22+, uv, current stable Rust (tested on 1.101), command line tools and FFmpeg with x264. Install whisper-cpp for A-roll and phrase alignment. Check that `whisper-cli` is on PATH.
- Install Inter-Bold.ttf and Antonio-Bold.ttf under /Library/Fonts, JetBrainsMono-Regular.ttf under ~/Library/Fonts and the macOS supplemental Georgia Italic font. These are copied into the local cache only.
- Setup downloads and verifies Kokoro v1.0 int8 and the voices file. With whisper-cli available it also installs the English small Whisper model. Set STUDIO_WHISPER_MODEL to a local model path to use another one. On older x264 hosts place a compatible arm64 libx264.a (tested with ABI 165) in fframes/reel/.cache/codec before building. The renderer uses GPL-enabled Fframes with Metal.
- Rerun setup after changing the renderer. After setup narration, alignment, mixing and rendering run locally. The model is a stock voice. Speaker cloning and automatic shot recognition are outside this workflow.

## Editing

Write one numbered item per paragraph. The parser recognises numbered chapters, a short command in backticks, a percentage, a quoted phrase, a simple A → B relationship and a closing prompt such as Comment “GUIDE”. Use **double asterisks** around a short phrase to suggest a headline in ordinary prose. The markers are silent. Watch the generated result to check names, pronunciation and automatic graphics. [Ten reference openings](../../docs/studies/reel-openings.md) explain the timing choices.

Use **Add A-roll** with a single clean, centred read of the same script under ten minutes. Trim false starts first. The whole recording plays at its own pace. Studio matches spoken words to sentence starts and cuts back to the take around graphics and B-roll. It centre-crops landscape files to portrait. Different wording can cause a mismatch. The original faceless version remains available. **Save MP4** saves whichever version is selected.

The three folder buttons open ~/YouTube/Studio/{sfx,b-roll,music}. Override the root with STUDIO_REEL_LIBRARY. Supply media you have permission to use. The folders can be empty. A texture fills missing footage. Silent footage is selected in filename order, preferring shots long enough for each line. The first audio file in music is the bed. Top-level files precede subfolders. Effects match filenames containing whoosh, thud, key, accent, chime, click or tap. Only matching cues play. Keep unselected music outside the library if you remove the main bed.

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
