# Footage to edit

On an Apple Silicon Mac run `npm ci`, `npm run reel:setup` and `npm run dev`. Choose **New video** and select Instagram or YouTube.

- Instagram uses one camera take with speech. Studio transcribes the take and produces a vertical reel. Automatic edits aim for a picture change every one to two seconds where the speech gives a natural cut. Demos with a reveal or a result can run longer.
- YouTube uses a finished 16:9 SDR cut. The graphics editor preserves its original sound mix.
- Drop a video into Studio or put it directly in `~/Video/instagram` or `~/Video/youtube`. Studio also lists videos one folder down. Click the folder name to open it. Select **Refresh** after adding files. Select a take to preview it, then choose **Edit**.
- Browser uploads keep the original filename in a new subfolder named after the file. Studio adds a number on collisions. Files already in the folder can be edited in place without uploading. Keep the originals there. Project metadata, working copies and renders remain in `projects/<slug>`. Removing a project leaves the footage folder alone.
- Set `STUDIO_VIDEO_DIR` to an absolute path before starting Studio to change the root. Existing projects and library assets stay where they are.

The old script endpoints remain available for agents and compatibility. New videos in the app start with footage.

## Library

Review scenes from finished cuts, their reusable components, or the source footage. **Keep** gives a match priority, **Improve** lowers its priority, and **Retire** excludes it from new automatic selections. A scene vote follows the primary source across cuts. A component vote applies to that treatment across subjects. Clear a rating to remove its effect. Ratings live in `reel-feedback.json` beside the local b-roll folder. Existing cuts, their aligned camera passes, and manually directed shots retain their decisions. Inspiration stays separate from automatic choices.

## Public sources

Run `npm run reel:sources` to capture the [public catalog](sources.json) in a fresh Chrome session. This refreshes matching filenames under `b-roll/captures/sources`. You can also use `npm run reel:sources -- path/to/trusted-catalog.json` for your own reviewed HTTPS pages. Choose a visible text fragment, an image alt fragment or a starting video offset in seconds. Check the saved frames and reuse permissions before publishing.

New drafts use local matches automatically. Start Studio with `STUDIO_REEL_WEB=1 npm run dev` to fetch missing matches from the bundled catalog on demand. A site sees requests for its pages. Studio never submits the script or opens links pasted into it. Offline drafts and failed captures use the available local material. Rerun setup after updating the renderer.

For a local screen recording add a matching sidecar such as `build.mp4.json` next to `build.mp4` in that folder. Use `example` for an illustrative run. Other kinds are `page`, `figure` and `demo`. The optional point gives normalized x and y coordinates from the top left. One topic must be spoken in the script and a tag must occur in the shot. Explicit directions take precedence.

```json
{"file":"build.mp4","topic":["build pipeline"],"tags":["failed build","build log"],"title":"Build log","credit":"Local example","kind":"example","point":[0.35,0.6]}
```

## Local setup

- Install Node 22+, uv, current stable Rust (tested on 1.101), command line tools and FFmpeg with x264. Install whisper-cpp for A-roll and phrase alignment. Check that `whisper-cli` is on PATH.
- Use the system Helvetica collection and install the licensed Signifier-RegularItalic.otf under ~/Library/Fonts. Setup stages these fonts locally. Do not commit them.
- Setup downloads and verifies Kokoro v1.0 int8 and the voices file. With whisper-cli available it also installs the English small Whisper model. Set STUDIO_WHISPER_MODEL to a local model path to use another one. On older x264 hosts place a compatible arm64 libx264.a (tested with ABI 165) in fframes/reel/.cache/codec before building. The renderer uses GPL-enabled Fframes with Metal.
- Rerun setup after changing the renderer. After setup narration, alignment, mixing and rendering run locally. The model is a stock voice. Speaker cloning and automatic shot recognition are outside this workflow.

## How Studio chooses a shot

Open **Instagram Reel**, paste the spoken script and generate V1. Use **Add A-roll** on the same project to keep the visual choices and retime their reveals. The first draft archives the selected clips. The optional local narrator and phrase selector never write new spoken copy. Run `npm run reel:setup` after updating Fframes to enable the new illustrations.

The [shot planner](../../engine/reel-examples.ts) uses the grammar of each sentence. An English part-of-speech tagger on the Mac returns character offsets. Studio reads the exact phrases from the script. A subject, relationship and object can become a moving diagram. Alternatives and lists branch as each member is spoken. Consecutive instructions can build up a single sequence. An interval uses both ends of the stated range. When a claim depends on a qualifier, the full line can stay on screen and the spoken phrase gets a highlight. Older example views remain readable so existing projects can still add a take.

Named captures, local visual cues and manual directions take precedence. If no example clearly fits, Studio keeps the regular storyboard and can still use a short spoken title over matched footage. For an action with no demonstration, automated review can suggest a pickup. Put the clip in the B-roll captures folder and prefix the relevant line with `[show: clip.mp4]` in a new draft. No renderer can supply missing proof of a result.

## Default reel style

The [house guide](../../docs/studies/reel-house-style.md) explains when to use each component. The [design sheet](src/style.rs) sets the reel typefaces, title tracking and leading, safe caption positions, card padding, highlight colour and reveal timings. Edit these values before changing scene logic. Run `npm run reel:setup` to rebuild, then compare a short and long title, a list, a relationship and an excerpt across different scripts.

New editorial scenes use plain ivory and charcoal stages, thin diagram connectors and clean edges. The active phrase moves into focus while adjacent phrases scroll past. Changes land on the spoken cue. Registered recordings can move closer to a selected detail. A still can follow the words you say. New drafts use the [editorial planner](../../engine/reel-direction.ts) and [native Fframes scenes](src/editorial.rs). A faceless V1 has one portrait stage with a fixed lower subtitle. Combine a capture and a diff, or a number and its chart, to show two pieces of evidence together. New titles use tightly tracked Helvetica Bold. Captions use Helvetica Bold on a fixed baseline. Signifier Italic is reserved for short editorial emphasis and relationship labels. A full-sentence excerpt carries its own words without a second subtitle. The original split layout remains available to existing projects. Rerun `npm run reel:setup` after updating. See the [25-reel study](../../docs/studies/twenty-five-reels.md) for the editorial choices.

A spoken subject can open over local footage, accompanied by a matching product mark. Supply a capture when showing a real UI. A diagram illustrates the explanation and cannot demonstrate the product working.

Once per edit a short standalone reversal such as “Nothing changed.” can cut to small gold type on black. Only a middle passage with no directed visual, demonstration or diagram qualifies. The music dips and returns under the following line while the voice continues. See the [RPN study](../../docs/studies/rpn.md) for visual references.

Separate up to ten scripts with `---` alone on a line. Generate once to queue them serially. Open individual drafts from Projects while the rest finish. The same API returns `{slugs: [...]}` for a batch. Each script can have up to 6,000 characters.

### From a script to a visual plan

The [storyboard planner](../../engine/reel-storyboard.ts) looks at adjacent sentences before assigning pictures. A line such as “Builds went from 80 seconds to 12 seconds” yields two bars on a shared scale. “Two requests. One order ID.” keeps both counts in one frame. Try a round trip with three short sentences.

```text
The client sends a query to the server.
The server sends a request to the database.
The database sends a result back to the server.
```

A filmed action can use `kind: "take"` in a capture sidecar. Its optional `result` (PNG or MP4) and `angle` (MP4) name files in the same library with their own `kind: "support"` sidecars. Studio never selects support footage alone. Missing companions drop out. A recorded presenter replaces the angle. An optional `reveal` object with `cue` and `value` replaces the heading with a short readout on the matching words. Check the value against the filmed output and keep tags specific to the action.

Follow the moving dot. Endpoints keep their positions when the direction changes. The planner only handles certain English constructions. It can miss a relationship or pick a weak subject. Inspect small labels, negations and units on a phone. A real capture usually explains a product interaction better than a generic illustration.

Setup compiles the offline Natural Language helper when swiftc is available. For an SDK mismatch, set SDKROOT to a compatible macOS SDK and rerun setup. Without the parser, Studio can use the optional Apple Foundation Models phrase selector or the basic storyboard. Manual directions and screen recordings retain priority.

Use **Music** on a new draft to choose a file from your library. Set **Start** in seconds to cue the part you want, for example `105.3`. **Default** keeps the existing library order. Studio checks a selected track and cue before queuing the batch. A-roll keeps the same cue, so listen again if your read changes the timing.

### Automatic cutaways

Put demonstrations you want Studio to reuse in `b-roll/captures/auto/`. Try `Review queue--github pull requests.mp4`. Before the double hyphen is a short display title (36 characters maximum), after it are matching words. Without the separator, the filename serves both purposes. Use MP4, MOV, M4V, WebM or a top-level PNG, JPEG or WebP. Frame the detail tightly at source. An automatic screen must fit at least 900 × 540 inside the panel. Keep private captures outside this folder.

The [director](../../engine/reel-director.ts) scores matches across the whole script and reserves each screen for one line. A single recognised product such as `Notion.png` can match on its own. More specific files need two matching terms. Explicit directions, manual captures and data graphics take priority. Studio uses filenames, so check the actual action and result before posting.

Use `b-roll/atmosphere/` for general coverage such as desk shots. Use at least 1080px on the shorter edge, ideally 4K for portrait crops. Studio can also use numbered clips, common desk or B-roll filenames and topical matches outside captures. It limits these shots to one per three beats rounded up, separates them and weighs the last five projects when choosing media and openings. With no suitable media it keeps the storyboard. A recording retimes the draft’s saved copies. Keep the project workspace alongside the render plans. **Automated review** lists the screen and B-roll counts.

### Real screen captures

Save a recording or screenshot under **B-roll → captures**. Start a line with a silent cue to use it over the first spoken beat on that line.

```text
[show: signup.mp4] See how this **button sits too low**?
Open the Elements panel.
[show: styles.png] Here is the **extra margin**.
```

Record a close view of the action at source, ideally 2160 × 1728 or larger. Increase browser zoom before capturing small text. Studio initially fits the entire screen inside the panel without enlarging it and rejects fitted pictures below 480px wide or 144px tall. A screenshot cannot recover detail lost before import. The composer uses the local files you specify. It does not browse, invent product results, or put screen captures in the random B-roll pool. It saves a project copy for a later take.

### Following a demonstration

Run `npm run reel:setup` to update the renderer. With local Tesseract and its English data installed, editorial drafts can reframe a still named by `[show: …]`. Studio looks for unique words or short phrases from the narration on a single line of the image. It saves the coordinates and cue times, then moves over the original pixels, up to 1.75×. The pointer fades and the frame opens back out to show the answer. Ambiguous matches, missing OCR and clips under one second keep the fitted view. An explicit visual direction takes priority. Check the results on a phone, especially where short labels have long values.

With at least three named captures across half or more of the beats, Studio puts a short dark caption on the split. This crops about 6% from each side of the presenter. Keep hands and faces clear of the edges. A short first screen (up to 600px high after fitting) can carry an italic lead and bold final word from a `capture` direction with no pointer.

For one full-height cutaway use a portrait recording at least 900 × 1440 with width divided by height between 5/9 and 3/4. Allow at least a second of speech. With no explicit direction, population or diff, the editorial renderer fits the recording to the portrait canvas, keeping the edges. Check text under the subtitle and cut back to the presenter on the next line.

 Put a portrait clip in `b-roll/atmosphere/` to let an interior screen with several targets take over the frame. Leave that folder empty to keep the split. An A-roll take can reuse the saved clip and realign the picture to the new voice. On the default English small model, Studio tries Whisper token timing and falls back to segment times if unavailable.

## Editing

Write one numbered item per paragraph. The parser recognises numbered chapters, a short command in backticks, a percentage, a quoted phrase, a simple A → B relationship and a closing prompt such as Comment “GUIDE”. Use **double asterisks** around a short phrase to suggest a headline in ordinary prose. The markers are silent. Watch the generated result to check names, pronunciation and automatic graphics. [Ten reference openings](../../docs/studies/reel-openings.md) explain the timing choices.

For a direct recording, select **Add A-roll** before generating a draft. Paste the matching script or leave it blank for local transcription. Select **Create reel**. Check the transcript before posting, especially technical terms. **Cover** downloads a still from the selected cut and **Caption** saves the caption text.

Agents can POST `{"script":""}` or one matching script to `/api/reels?input=camera`, then POST the recording bytes to `/api/reels/<slug>/camera?name=take.mp4`. No faceless job starts in this mode.

Use **Add A-roll** with a single clean, centred read of the same script under ten minutes. Trim false starts first. The whole recording plays at its own pace. Studio aligns the graphics to your words and retimes screen footage to preserve the visible action. The take fills the lower 696px between full-frame cutaways. Frame your face near the centre of a landscape shot or in the upper half of a vertical one. Drop the file on the reel to upload it. Different wording can cause a mismatch. The original faceless version remains available. **Save MP4** saves whichever version is selected.

The three folder buttons open ~/YouTube/Studio/{sfx,b-roll,music}. Override the root with STUDIO_REEL_LIBRARY. Supply media you have permission to use. The folders can be empty. Editorial drafts can use named captures and local B-roll automatically. Studio prefers the local “Salt Lamp” recording by Jobii, followed by “You Took My Breath Away” by Magnus Ludvigsson. Otherwise Studio uses the first audio file in music. Top-level files precede subfolders. Effects match filenames containing whoosh, thud, key, accent, chime, click or tap. Only matching cues play. Keep unselected music outside the library if you remove the main bed.

## Reviewing a draft

Open **Automated review** to jump to a flagged moment. **First cut** and **Revised** keep the same playhead position. **Save MP4** uses the selected cut. A recorded take has a separate report.

Studio checks the encoded file for timing, dimensions, decode errors, audio levels and missing sound. It examines the portrait image or compares the two panels at four samples per second, excluding the caption bar. It also checks the edit plan for repeated captions, filler panels, runs of stock footage, small captures and some common scripted reactions. Those checks can miss bad edits or flag a deliberate hold. They cannot verify facts, pronunciation, taste, the relevance of a clip or a claim about audience retention.

A sustained hold can get a slow push. Studio also checks consecutive text panels, long passages that echo captions and measured peaks in the encoded mix. When there is enough loudness headroom, Studio can lower an over-peaking audio track and verify the resulting file while stream-copying the picture. Consecutive titles get flagged for a human edit. Older split drafts can replace echoing text with a chart, a tool from the script or local footage. A revision must clear at least one finding without introducing another. Studio can restore a regressed shot and check once more. If the revision fails, the first cut stays active. If the first encode fails technical validation, the job fails before updating the active version.

For a code change, add a silent note to the end of the capture line. Use a short label and two different values of up to 24 characters each. Verify them against the actual code. The first spoken beat gets the diff below the capture. With A-roll, the top panel cuts from a still image to the diff. A screen recording plays through instead so its result stays visible.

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

GET `/api/reels/music` lists tracks relative to the local music folder. The optional JSON fields `music` and `musicStart` select a filename relative to the music folder and a cue in seconds, for example `{"music":"Alternates/Strings.wav","musicStart":12.5}`. Music uses light compression, a small dip around the speech band and a longer fade. This choice stays with the project for A-roll. Separate requests can run concurrently.

### Directing a specific moment

Pass optional `visuals` to the same POST. Pick an exact phrase within one sentence. Studio finds that phrase again in the take and uses its timed caption to cue the illustration. The instruction is silent. Keep these directions in the agent request so the script box stays speakable.

```json
{
  "script": "[show: layout.png] See the orange button?\nOur REVIEW.md flags this.\nFor this example the review reads main, ignoring the feature branch.",
  "visuals": [
    { "on": "orange button", "kind": "capture", "title": "Spot the bug", "target": [0.72, 0.91] },
    { "on": "flags this", "kind": "file", "title": "REVIEW.md", "lines": ["Flag top margins", "on buttons."] },
    { "on": "reads main", "kind": "branches", "title": "REVIEW.md", "lines": ["main", "feature"] }
  ]
}
```

Supply your own layout.png in the captures folder. A target is the fraction across and down the uncropped image. The capture headline appears in portrait and on eligible demo openers. Add one `lines` entry alongside `target` to call out an exact value at readable size. Verify this text against the source. Studio draws it from your instruction. One direction per beat. Use a unique phrase, including its case. A capture requires a `[show]` line. A `[change]` cue already directs its own shot.

For a real interaction, trim a local recording to one action, including enough time to see its result. Use `playThrough` to fit that entire clip into the line on both the draft and a later take. Without it Studio keeps the original playback speed in the draft and retimes the visible interval for a take. Use it sparingly. A long recording fitted into a short phrase can become unreadable.

```json
{
  "script": "[show: submit.mp4] Then the page title comes back.",
  "visuals": [
    { "kind": "capture", "title": "Result", "on": "page title", "playThrough": true, "lift": [0.08, 0.30, 0.57, 0.12] }
  ]
}
```

`lift` moves a detail to the centre of the panel on the spoken phrase. Specify the left, top, width and height as fractions of the displayed source. The rectangle follows live pixels at that fixed location, so choose an area that stays put. Keep related words together. On short opening captures with a lift up to half the image height, the title can sit below the excerpt. Tall video excerpts use the full frame. Keep the selection compact to clear captions. Use either a lift or a pointer. A lift works on both screenshots and video. Rebuild with `npm run reel:setup` before using it. Watch the result at phone size and check that the caption leaves the value legible.

- **branches** highlights the first of two labels and rules out the second. Check that choice yourself.
- **example** shows two supplied lines in order. For example, `{"on":"whole cents","kind":"example","title":"Checkout","lines":["10¢ + 20¢","30¢"]}` reveals the second line at the cue. Studio displays the supplied values literally and never executes them.
- **compare** replaces the first line with the second in a diff. **sequence** shows two or three steps.
- Add `"dropMusic": true` to a directed visual for an interruption. The score fades down over 110ms, stays out for 460ms from the selected phrase and returns over 380ms. This leaves the voice and effects in place. Use sparingly.
- **file**, **quote** and **title** take optional supporting lines. **terminal** types its title. A title or supporting line can have up to 32 characters.
- Edit as new preserves the directions when changing speed. Rewriting the script in the text box clears the directions to avoid attaching a cue to the wrong sentence. Use separate requests for individually directed scripts.

The project folder contains reel.json, workspace/ for takes, and renders/ for versioned 1080 × 1920, 30 fps MP4s and timing plans. The status endpoint returns the active faceless and camera filenames. Read /<slug>/renders/<filename> from the same server. This is a separate Fframes workflow. Use the YouTube workflow for a finished landscape video.

### Reusable visual cues

After running `npm run reel:setup`, a fresh editorial draft can turn a literal list such as “Three files: README.md, build.ts and index.html.” into a folder. Ordered steps can become a numbered list. These work without a media library. For matching real screen recordings, save an optional JSON array at `b-roll/captures/auto/cues.json` in your Studio library.

```json
[
  {
    "on": ["project status"],
    "layout": "print",
    "screen": "Status.png",
    "title": "Check the deadline",
    "focus": [0.35, 0.61]
  }
]
```

Use whole spoken phrases in `on`. At least one must occur in the beat. Optional `topic` requires one of its phrases anywhere in the script. Set `opening` to true for an opener only. More specific matches win. Include the negative phrase for warnings. Manual directions and existing data graphics take priority. Studio uses each cue and screen at most once per draft. It saves the chosen sequence and source media, then retimes the reveals for a camera take. Rebuild the draft to change the choices.

New automatic scripts use print cues with a screen and no added lines. Those can include a vertical focus interval from 0 to 1. The original saved sequences still play when adding a take. For a custom composition use explicit visual directions.
