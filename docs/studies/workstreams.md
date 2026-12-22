# How to edit a product story

Owain singled out the screen lifts in Factory's Workstreams launch film. The best lesson is at **0:45 to 0:53**. You follow a decision from a wide view of the product to the people making it. When the surrounding app disappears, you still know where you are. The replies become the starting points of the next diagram. The film has earned that diagram by showing the underlying action first.

Use this approach for product reveals, introductions and short explanations inside a lesson. Respect the request, protected demo ranges, house style and existing sound mix. The film is a reference for decisions. Its orange, titles, UI, assets and soundtrack belong to Factory.

## Before adding a shot

Watch the unedited passage with sound. Read the transcript and plan, inspect the source at the start, middle and end, and check for an existing grade, header, music, cursor movement or zoom. Find the strongest result anywhere in the recording. For each proposed insert, be able to fill in this sentence.

> On [exact phrase], the viewer needs to see [specific evidence]. Follow [object] from [initial state] to [visible change]. Return on [phrase] because [what the speaker explains next].

If the sentence just repeats the voice, keep the picture. If the result is absent, flag the missing pickup or stay on camera. Never invent an app response, article, figure, code result or connection. For a pickup, record a clean, high resolution wide shot, pause before the action, perform it once and hold on the result. Also capture a native close view with larger text. Keep the pointer off the copy. Record the same gesture on camera if the cut will start on a hand.

## Reading the reference

The observations below use the 24 fps source. Timecodes locate examples, never project anchors.

| Film time | Picture and sound | Decision to reuse |
| --- | --- | --- |
| 0:00 to 0:03.54 | A centred speaker starts immediately. His name arrives quietly to one side and clears before the cut. The score leaves air around the first line. | Start on the person if authority matters. Otherwise start on the working result. Retain Owain's rule against unsolicited lower thirds. |
| 0:03.54 to 0:07.50 | A low hit opens the montage. A landscape breaks into a grid. Streams, wire surfaces and code trade places. The claim takes over three rows from about 0:05.3. One word gets a solid orange field. | Let one short sentence own the composition. Fix the final layout first and reveal by phrase. With Owain's footage, a single tight, centred headline over genuine action often does the whole job. |
| 0:07.50 to 0:15.50 | A network acquires labels, pulls back inside a laptop, then becomes two laptops. They part to reveal the speaker. | Choose one object that survives each change of scale. For an agent demo use the same file, task or diff across views. Establish location before showing detail. |
| 0:15.50 to 0:22.79 | A short camera reset, a particle landscape resolving under several cursors, then a closer speaking angle and a brief wide. | Let a human make the claim. Use one illustration to explain an invisible mechanism. Return for the change of argument. Skip an abstract interlude when a real demo already proves the point. |
| 0:22.79 to 0:25.21 | River footage gives way to the product name near 0:23.3. The opening grid returns. A distinct impact marks the announcement. | Save the strongest typographic and musical punctuation for a real change of meaning. Keep it clear of the product name in the voice. |
| 0:25.21 to 0:36.4 | People feed three outcomes. Their paths straighten into a calendar. Days, weeks and months accumulate with the voice while the scale changes underneath. | Preserve each lane and its meaning. Animate a change in time or scale only when the data warrants it. One developing scene can carry eleven seconds. |
| 0:36.4 to 0:45.25 | A goal is typed over the speaker. At about 0:39.9 the speaker disappears but the goal persists. A second goal joins it. Both rise to expose the work below. One merged result remains. | Hold the first goal in the same place across the cut. Let consequences appear beneath it. A diagram is useful when it explains how several real actions produced one result. |
| 0:45.25 to 0:50.75 | The merged item gives way to the workspace. The view moves towards Tasks around 0:46.3, pauses over an interaction, then sweeps to the discussion at 0:48.25. The interface fades around the replies at 0:50.5. | Give each move a destination and each destination a reading hold. Keep adjacent controls visible until viewers know what changed. Remove the surroundings only when the selected detail can stand alone. |
| 0:50.75 to 0:53.25 | The replies stay recognisable as branches grow from them, then paths converge on a single point. | If a follow-up diagram is necessary, match the rows, order and position. Use a verified relationship for every branch. End on the result. |
| 0:53.25 to 0:59.21 | The opening textures surround the mark. By 0:57 the mark is alone. The last spoken line and musical tail decay over black. | Bring back one earlier motif and simplify the finish. Leave room for the last consonant and decay. Preserve a working logo close. |

## Choose the least intervention that shows the change

- **The action already reads.** Hold full frame. Keep a runnable command and its output visible together. Avoid cuts during typing or while a new result is being read.
- **A source substantiates the claim.** Use the actual article recording. Establish publisher and headline, lift the relevant passage on its words, then restore the page before the next scroll. Keep the source and any qualification in view. Use the existing `lift` for a single excerpt.
- **Several parts of one recording matter.** Use `detail` in YouTube `media`. Start wide, follow the action and optionally isolate the result. Use a single continuous recording and leave adjoining shots full. Reframe a separate insert if the tutorial itself needs the entire screen. Never remove a `leave` range to fit a move.
- **The explanation concerns a relationship the UI cannot show.** Use the actual objects from the preceding view. Draw only the connection that matters, on its words. If deleting the diagram loses nothing, delete it.
- **The viewer needs a chapter break.** Use one short title with the active pack. When Owain asks for the Helvetica treatment, keep a single line centred over a working detail, near four fifths of the width. Honour the requested casing. Do not add a subtitle, badge or recap.

## A worked sequence

In the pull request example, the board establishes the choice. The listening indicator responds to Owain's request. The native highlight identifies the answer before the surrounding cards disappear. The recording supplies every pixel of the task, including the status. This example belongs on an unprotected excerpt. Measure fresh rectangles for every recording.

```json
[
  {
    "at": "to show only",
    "layout": "media",
    "visual": {
      "kind": "detail",
      "stops": [
        { "at": "operations repository", "region": [626, 214, 996, 480] },
        { "at": "Highlight the one", "region": [284, 326, 310, 390] },
        { "at": "recommend focusing", "region": [632, 224, 738, 224] },
        { "at": "PR first", "region": [637, 230, 235, 212], "isolate": true }
      ]
    }
  },
  { "at": "simplifying the repo", "layout": "full" }
]
```

Use one to five ordered phrases. The region is left, top, width and height on a 1920 by 1080 frame. Divide 4K coordinates by two. Inspect the actual frames for scrolls, edge clipping, transparency and cursor overlap. The regions are fixed in source space. They do not track moving objects. If a target moves during the hold, widen the crop, split the sequence or stay wide.

The camera starts moving at each resolved cue, eases for 0.56 seconds and holds still. Zoom stops at 3x. Leave at least 1.36 seconds between cues and about two seconds from the last cue to the next shot for the return. Allow longer for reading. Check fine text at delivery size and use a larger native recording if it softens. A screen move does not automatically add sounds. Keep a single musical phrase across the sequence, favour real interface audio when useful and reserve an added accent for a genuine turn. Never double a baked-in cue.

## Review before delivery

1. Mute the passage. Can you tell what changed, who did it and which result matters? Cut anything that delays the answer.
2. Listen without picture. Keep the voice intelligible through the biggest hit. Check for a clipped join or a music restart.
3. Use Studio check, stills and QC. Inspect one frame before entry, mid-move, each settled target, the last frame and the next shot. Verify the real text at phone size and the absence of a one-frame snap. Then play the whole passage at normal speed with sound.
4. For a tutorial, return to a clear, usable workspace. For a launch, finish on the result, a concise invitation and the existing mark. Keep both versions editable. Export only on request.
