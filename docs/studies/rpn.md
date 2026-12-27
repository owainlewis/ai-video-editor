# Three cuts from the same camera

## Reference notes

I surveyed RPN’s [profile](https://www.instagram.com/rpn/) and [reel grid](https://www.instagram.com/rpn/reels/). The first grid survey covered 200 distinct links across both views, including 119 with caption text. Playback was a sample. The two closest references got a separate pass through their endings with sound. These are editorial observations, not retention data.

* [Create to serve](https://www.instagram.com/p/C9sN8PKJ240/) opens with heavy white type across quick cuts. At about two seconds everything collapses to tiny gold italics on black. Finger, screen, reflection and chess piece lead to a conversation. Around 20 seconds an interruption takes away the music. By the last few seconds a small white title and the decay of the score carry the ending. The useful device is the interruption. Find the word that overturns the premise and take the picture and score away there.
* [Claude Code](https://www.instagram.com/rpn/reel/DW_4P9gAEtu/) uses a different rhythm. The screen takes over when the command matters. A hand points, the presenter returns at a different scale, and the results share a grid. The white condensed words stay near the centre while the framing moves. Follow one object through the demonstration.
* [Agent Wars](https://www.instagram.com/rpn/reel/Ddy44PAtEs_/) establishes a physical bridge before the typography lands. [The controller](https://www.instagram.com/rpn/reel/Dg2qHdBJXiV/) cuts from a hand to the whole room. [The phone shot](https://www.instagram.com/rpn/reel/DhESPDEpo71/) leaves room for the words beside the gesture. Get the appropriate object on camera first. If all you have is a lecture, a bigger font cannot produce that interaction.

* In [Claude motion graphics](https://www.instagram.com/rpn/reel/DfknCb2p1pU/), the presenter shares the frame with a finished example at about 11 seconds. Around 17 seconds a single control fills the screen. A large pointer lands on Artifacts. At 22 seconds the presenter returns below the prompt. Keep the next action close to the last point of attention.

## Screening notes

**Code review**. Start with the recorded line about people writing more code. Cut from the terminal to paper as the speaker says “on paper”. Drop the score at the unchanged output. Use numbered paper requests as an illustration and return to those numbers waiting for one reviewer. The first pass opened too vaguely and put captions across the speaker’s mouth. The second hid some of the request numbers. Check the last frame of the queue at phone size.

**Onboarding**. Cut the abstract introduction. Start with the nightmare of a new hire, show the mess of duplicate filenames, then transfer the same three instructions from a paper list into a Markdown file. The file names and requests are illustrative graphics, not claims about production data. The real next pickup would be a close view of the speaker opening the actual file and running it. Do not invent an agent response.

**Second pass**. In the code essay the closing question comes from the actual lesson. Enlarge the two clauses on the original slide in the order spoken. In the onboarding cut, carry the Wednesday demo time from a team guide to an unsent example welcome note. Label that note as a draft. It illustrates the intended output.

**Weekly report**. Ask the viewer to find the risk. Show the first draft scroll. Kill the music and return to the speaker on “brain dump”. Bring each real column to reading size as the speaker names it. Return to a wide split and follow two amber warnings to a project, its owner and its deadline. The earlier ending stopped at the project name. Watch the last seven seconds muted and check whether you can answer who and when.

Listen for missing consonants around the edits. Watch muted for a concrete problem by the second shot. Check the face, the smallest line in the demonstration and the closing question on a phone. Compare the films with their own previous versions. A count of shots or passing a technical test cannot establish audience preference.

## Studio film previews

Use this optional local command for **authored** recuts of a recording. Standard reel generation and existing projects stay unchanged. It reads a trusted local JSON file and writes a new preview without modifying the sources. It needs FFmpeg with libx264, uv and Python 3.10 or later. Set STUDIO_FILM_PYTHON to use an existing interpreter with Pillow 10+ and NumPy 1.26+ instead of uv. First use of uv may install those two dependencies.

```sh
npm run studio -- film film.json --out checks/rough.mp4 --draft
npm run studio -- film film.json --out checks/screening.mp4
```

Use the exact phrases and their source times from your transcript. This example uses a speaker clip, a shot of writing, macOS fonts and a local key sound. Times are seconds in those recordings. A take plays continuously from its first phrase to its out point. Reorder takes to change the story. All cuts and sounds follow the words. Use a longer phrase if it occurs twice.

```json
{
  "source": "speaker.mp4",
  "style": "essay",
  "fonts": {
    "italic": "/System/Library/Fonts/Supplemental/Georgia Italic.ttf",
    "bold": "/System/Library/Fonts/Supplemental/Arial Black.ttf",
    "mono": "/System/Library/Fonts/Supplemental/Courier New Bold.ttf",
    "narrow": "/System/Library/Fonts/Supplemental/DIN Condensed Bold.ttf"
  },
  "takes": [
    {"phrases": [[31.49,"On paper,"],[32.388,"we should be going"],[33.02,"a lot faster"]],"out":33.66},
    {"phrases": [[25.37,"it hadn’t changed."]],"out":26.75,"pause":1.8}
  ],
  "shots": [
    {"on":"On paper,","layout":"full","file":"writing.mp4","start":1,"mode":"shout"},
    {"on":"we should be going","layout":"window"},
    {"on":"it hadn’t changed.","layout":"black","mode":"punch"},
    {"on":"it hadn’t changed.","offset":34,"layout":"black","mode":"end","title":"Where does the work wait?"}
  ],
  "sounds": [{"on":"it hadn’t changed.","file":"key.wav","peak":-21}]
}
```

* All files are local paths relative to the plan or absolute paths. Use the optional top-level crop array [width, height, left, top] to extract a camera from a screen recording. The optional x value controls horizontal framing from 0 to 1. Both outputs are portrait at 24 fps. Draft width is 540 pixels. Full width is 1080.
* Shots start in increasing order on unique phrases. Offset is an optional signed frame count. The first shot must start on frame zero. A pause holds the final presenter frame and clears its caption, except that shout mode holds the last phrase. Cut to black or a cutaway during longer pauses.
* Use full for a cutaway, split for a cutaway above the speaker, window for the speaker alone or black for a pause. A cutaway needs file and can set start, x and y. Use still true for an image. On split, title and subtitle can introduce the object. The demo style uses condensed capitals instead of the essay’s italic captions. Use flash true for a three-frame light hit.
* For a graphic, give the shot a title and an array of short strings called cards. Use search for filenames, pile for accumulating requests and queue for the return to a single review slot. These fit up to five items. Reuse the same array, in order, for pile and queue. Paper and document fit three instructions and use subtitle for the paper heading. Video behind a graphic is optional.
* Sounds can use start, length, attack and release in seconds. Peak is in dBFS before mastering. Use an until object with its own on and optional offset to cut music on a spoken word. Use only local audio you have rights to use.
* Run the timeline and audio tests with the same Python environment using `python -m unittest discover -s tests -p test_film.py`.


## Directing attention

Use a crop on a video cutaway to isolate a window before scaling. For a two-line opening, use mode `headline`, a short subtitle above and an italic title below. For layout `page`, give either a landscape capture in `scan` or a short UTF-8 text file in `note`. A note requires `heading` and a `body` font. The first line is the title. Shorten a note that does not fit. Page shots accept a moving background in `file`.

A mark starts on a unique spoken phrase and stays until the next mark or cut. Use a list of rectangles in left, top, right, bottom order, measured as fractions. Use the displayed image for a regular full or split shot, the page itself for a page shot. An empty list releases the highlight. On a scanned page set `lift` on a mark to enlarge one rectangle directly from the source. Keep the text clear of the caption.

For a moving view of a still, set `follow` on the shot. This uses the original image coordinates for every mark. Start wide, then move to the group of rectangles on each cue. Each group needs a target. Split a group into separate cues if it cannot fit the frame. Check this at phone size. A long row may be easier to read as separate cells.

```json
{
  "on": "Two out of three projects",
  "layout": "split",
  "file": "status.png",
  "still": true,
  "follow": true,
  "marks": [
    {"on": "are at risk.", "boxes": [[0.78, 0.16, 0.98, 0.28], [0.78, 0.47, 0.98, 0.59]]},
    {"on": "is Payouts v2.", "boxes": [[0.04, 0.16, 0.27, 0.28]]}
  ]
}
```

## Applying the study to the Chrome lesson

The visual question is why the tab disappeared. Open on it closing, then show the browser connection, the request and what came back. Keep the voice ahead of the explanation. The command can take the whole frame once. Bring the split back on the domain. Let the viewer read both the title and the navigation at the end.

The first Studio pass showed a canned prompt and then the actual one. The next pass removed the duplicate but arrived at the plugin at 6.84s, after the speaker had started that sentence at about 4.66s. A frame review alone missed the lag. Check the recording against the start of each clause before judging motion. On the next pass the pointer obscured the answer for too long. Let the pointer leave and pull back from the field label to its value.

The reference uses the presenter's hand to guide the viewer. Our desk shots bridge cuts in the original lecture. A better source take would keep the presenter in view through the result and record a close angle of the actual click. The faceless draft is useful for testing comprehension before that shoot.

## Where the split moves

I checked four more examples in the Instagram player. These times describe frames seen during playback. I sampled sections of each.

* The [design demo](https://www.instagram.com/rpn/reel/DfhuN7yAX8P/) shows a wireframe at 2.9s, a terminal around 6s and a gallery around 10s. A black tab of mono type sits on the centre seam. Around 19.5s a close view of the product fills the frame. The split returns by 24s and a comparison slider moves across the design around 27s.
* The [computer demo](https://www.instagram.com/rpn/reel/Dg8kAR9JhfH/) puts the presenter in the bottom quarter at 7.7s. The image narrows around 12s. At 15.5s and 19s the halves are equal. At 29s the monitor leans above a smaller presenter. The captions stay near the centre throughout.
* In [ChatGPT](https://www.instagram.com/rpn/reel/Dd4WsE-Pd43/), serif and wide sans type meet on the split at 3s. The speaker holds a ball. The next two samples at 8s and 11.5s are full-frame talking head with small centred type.
* [Studio automation](https://www.instagram.com/rpn/reel/DfP82wHpjx5/) uses landscape footage. Between 3s and 9s we move through the room and the caption switches from white sans to gold serif as the reply arrives. The continuous move lets the room supply the changes.

In the revised Chrome cut the presenter occupies 792px of 1920. The original camera is an inset from a 4K lesson. A half-height crop took away too much of the room. The short version opens with a mixed-type title. The longer version starts with the problem, follows two disconnects, then brings back the speaker when the tab closes. Give the whole frame to the real thread and finish with an example spreadsheet row. The title came from the recorded response. No spreadsheet tool ran during that recording.

For review, check that the first frame identifies the problem, the browser tab can be seen closing, the music break lands there and the last value is readable. A correct transcript alone missed the beginning of the following word in an early version. Listen through the end and check both audio and video stream lengths after a trim.

## Carry the result across the cut

On another pass I compared these openings in Instagram playback. The times below are sampled frames. They describe the framing at a particular moment, without inferring cuts between samples.

* [Jobs report](https://www.instagram.com/rpn/reel/Dg2vaUANMio/) goes from a report on a tablet at 2.9s to a readable five-row table above the desk at 6.2s. At 10.8s the tablet remains and the excerpt has cleared. First establish the document. Then show just the part someone needs to see.
* In the [editing demo](https://www.instagram.com/rpn/reel/DeWXikCMDBz/), the output is already visible by 7s. Editing tools appear over the presenter at 11.5s. The presenter gives two very different images a common point of reference.
* The [delivery demo](https://www.instagram.com/rpn/reel/DeKA0-lNACW/) puts the drone above a raised hand at 3s and clears it by 7.4s. A gesture can do the work of a pointer. The [night shot](https://www.instagram.com/rpn/reel/DfiGkH8Agew/) opens on the sky. By 7s the speaker looks up and a single phrase turns italic. Both use the space the presenter is looking into.
* At about 2s, the [essay](https://www.instagram.com/rpn/reel/DgglcFStQQU/) fits the type into the room above a seated speaker. [Warehouse](https://www.instagram.com/rpn/reel/DdX1ExRts3I/) and [renovation](https://www.instagram.com/rpn/reel/DebCNPBsSc9/) use tiny type over a full room. The [printer comparison](https://www.instagram.com/rpn/reel/DekDo8lpPIl/) puts two printers on either side of a single word. The [desk](https://www.instagram.com/rpn/reel/DfsRZEyJpW0/) opens on a hand sweeping across actual monitors.
* At the same point [Starship](https://www.instagram.com/rpn/reel/DfvkPbNp_eb/) gives the rocket more space than the face. [Roadster](https://www.instagram.com/rpn/reel/Deia4C-NPwx/) pairs a wordmark with an italic question above the split. [The model announcement](https://www.instagram.com/p/DgdO5w-poMH/) matches two faces across the split. [Life with Claude](https://www.instagram.com/rpn/reel/DdmBks7tKga/) stacks serif words over the car. [Microsoft](https://www.instagram.com/rpn/reel/DgA2Dk5N0R6/) lets archival footage fill the frame. Pick the frame for the thing doing the work in that sentence.

For the Chrome comparison, use the same spoken lines in two orders. One starts with the tab closing. The other starts with the request. Keep the last submission visible, including on the faster read. In the first test the thread was still scrolling when the title was spoken. Trim the lead on the source, then lift the title and navigation together from the actual response. Narrow the excerpt to the single value being copied. The next frame is an explicitly illustrative spreadsheet. The short photographic cut on the domain uses the creator's portfolio images. It does not show the site loading.

## Fit the evidence to the shot

Another pass through the grid covered 21 opening samples, including repeat visits. These are playback observations at the stated times. I have not watched every grid item through to the end.

* In the [three inserts](https://www.instagram.com/p/DbQehwzOQiB/) at 2.1s, three portrait clips share the space above the seated presenter. A small gold italic sits much lower. For the code review cut, open on one phone, add code and then a notebook. Two adjacent crops of the same screen failed this test.
* At about 2s a CRT sits [beside a boxing glove](https://www.instagram.com/p/DP9Pr6BAKqM/) or [outside a barn](https://www.instagram.com/p/DJohgTqNm7O/). Another [screen](https://www.instagram.com/p/DeKeXZqp8KL/) goes from a pedestal at 2s to a monitor over the shoulder at 5.6s. The object belongs to the story. A full frame of hands typing does little to explain a queue.
* In the [portrait](https://www.instagram.com/p/C1UZL9dsWqa/), the small italic at 2.1s gives way to a room with an enormous red year above the computer by 7.3s. The [rollercoaster](https://www.instagram.com/p/DecWaVFJC4v/) shifts from an animated example and a serif word at 3s to a speaker and small capitals at 8.9s. Reserve changes of type scale for changes of thought.
* Other openings at about 2s used the setting itself. Compare the [mountain laptop](https://www.instagram.com/p/DePHVBJti8Y/), [held laptop](https://www.instagram.com/p/DNqBt0JNyRA/), [red TV](https://www.instagram.com/p/C97h0zrsPe-/), [gas pump](https://www.instagram.com/p/DY069uQtMrp/) and [cabin](https://www.instagram.com/p/DZOEUKaJ_PB/). A [ball](https://www.instagram.com/p/Dd4WsE-Pd43/) and [bird](https://www.instagram.com/p/DcwrmGAp9Mb/) take the centre. The [drone](https://www.instagram.com/p/DeKA0-lNACW/) and [desktop](https://www.instagram.com/p/DeWXikCMDBz/) put the product there.
* Type treatments varied from [red over monochrome](https://www.instagram.com/p/DdG9xwqNqxY/) to [dense white](https://www.instagram.com/p/DYsRz23J6W6/), [left stacked](https://www.instagram.com/p/C56KWH6unA8/), [yellow](https://www.instagram.com/p/DdHWQ3CJb6i/), [staggered italics](https://www.instagram.com/p/DTrrJfXgI3d/) and [lateral blur](https://www.instagram.com/p/DUhNFwyidGj/). Keep the reading position predictable within a sequence.

### Code review screening

Try two openings on the same lesson. One asks whether AI saves time. The other cuts from the speaker's own expectation to a silent black frame on the unchanged output. The [Faros study](https://www.faros.ai/blog/ai-software-engineering) compares groups. Label tasks per developer and pull request review time separately. In the diagram one ticket ships and the next takes its place. The tickets illustrate the mechanism. Close with an actual example and distinguish time to the first bot response from total elapsed time to merge. Neither timestamp identifies why work waited.

For a film plan, `"style": "seam"` uses small mono capitals at the split. Use `mono`, `italic`, `narrow`, `bold` and optionally `body` in the font map. The following shot fragments illustrate three independent choices. Supply the spoken phrases in the takes. The first panel starts with its shot. Each later panel needs a distinct, later frame inside the shot. Offsets are in frames at 24 fps. Video start positions are in seconds.

```json
[
  {
    "on": "Teams with", "layout": "triptych", "title": "Does AI save time?",
    "panels": [
      {"on": "Teams with", "file": "phone.mp4", "x": 0.33},
      {"on": "high AI usage", "file": "editor.mp4", "start": 1, "offset": -4},
      {"on": "completed", "file": "notebook.mp4", "offset": -7}
    ]
  },
  {
    "on": "21% more tasks.", "layout": "ledger",
    "title": "Teams with high AI use", "source": "FAROS AI  /  JUL 2025",
    "panels": [
      {"on": "21% more tasks.", "value": "+21%", "label": "Tasks per developer"},
      {"on": "91%.", "value": "+91%", "label": "PR review time"}
    ]
  },
  {
    "on": "Faster individuals", "layout": "queue",
    "cards": ["01", "02", "03", "04", "05"],
    "stages": ["Built", "Review", "Shipped"],
    "release": {"on": "make a team faster."}
  }
]
```

A ledger can take a video `file` below the numbers instead of the speaker. An optional `"cutaway": {"on": "But"}` starts that clip on the chosen phrase. Use this across stitched takes or a long final pause. Leave eight frames for each new triptych angle and the first figure, and nine for the second figure. Check the moving figures for overlap. For the staged queue, leave at least 12 frames before release and 10 from release through the end. Allow 12 frames for the first ticket and six more per additional ticket. Watch once muted and ask which ticket moved and where the others went.

## What to clear when the example starts

In the [Dispatch demo](https://www.instagram.com/p/DWQR6QjDQj4/), the desktop and headline fill the top at 3.6s. By 8.7s the phone conversation has that space to itself, the speaker is still below it and the caption is in the same place. In the [monitor comparison](https://www.instagram.com/p/DafEHaRN8Cd/) at 3s the question sits in the room. At 8.2s the price is visually attached to the monitor under discussion. In [Muse](https://www.instagram.com/p/DdCZOUjpZbR/) at 9s, the phone fits below the speaker's hand. A fixed caption position makes changes in scale easier to follow.

I compared a further run of public profile posts using Next post. Each group below describes frames observed in playback. The references in a row share a device, although some have very different subjects. The times for the openings are approximate. Some neighbouring posts were stills or carousels.

| Frame | What to study |
| --- | --- |
| 2.8 to 3.0s | [Gym](https://www.instagram.com/p/DZfk1TQpatL/) puts the intended outcome above a laptop in hand. [Merger](https://www.instagram.com/p/DalTyjspblX/) gives the action two heavy lines. [Computer](https://www.instagram.com/p/DV1wdtHAOKz/) clears everything except a small switch. [Skills](https://www.instagram.com/p/DYNgA5OJByH/) gives the wordmark almost two thirds of the frame. |
| 3.5 to 3.7s | [Terminal](https://www.instagram.com/p/DY5yKZ8Jgke/) and [model demo](https://www.instagram.com/p/DXHyXtiCWD4/) use a horizontal split. [Workshop](https://www.instagram.com/p/DadKgqwAB07/) preserves a wide shot between black bars. [Factory](https://www.instagram.com/p/DXwqxDtAL10/) and [portrait](https://www.instagram.com/p/DXrtiGWAO8H/) use the full frame. The [browser demonstration](https://www.instagram.com/p/DW_4P9gAEtu/) lines up a physical finger and the host pointing up. |
| First half second | Compare the italic and sans combinations in [design](https://www.instagram.com/p/DQc8cTRCR_p/), [learning](https://www.instagram.com/p/DPABm16Cf3Z/), [coding](https://www.instagram.com/p/DRNMKZSiUPS/), [video](https://www.instagram.com/p/DWy_IeQAK8h/) and [restoration](https://www.instagram.com/p/DLP_LZTstlQ/). In each, the headline and the spoken phrase have different jobs. [Terminal](https://www.instagram.com/p/DVwl2NOCZ5l/) has a small italic directly on the split. |
| First half second | [Five portraits](https://www.instagram.com/p/DQt5WVfAPXm/), [second set](https://www.instagram.com/p/DPglJjXACXG/) and [third set](https://www.instagram.com/p/DNnc3LotCvh/) place circular moving inserts around the host. Compare the [side-by-side example](https://www.instagram.com/p/DRmkSjmEUW0/) and the [three horizontal strips](https://www.instagram.com/p/DKH9CXBt_ov/). The geometry explains how many subjects to compare. |
| First half second to 5s | The [board](https://www.instagram.com/p/DP2vyCrgMhu/) opens overhead. At 4.9s a hand fills the foreground by a pinned note. The [apartment block](https://www.instagram.com/p/C4qhTw6JY9D/) opens with lit windows. At 5s there are television screens in the trees. Compare the [TV wall](https://www.instagram.com/p/C7mT2jPMW7B/) and [tower](https://www.instagram.com/p/C4f5fmEsW9i/). The repeated rectangles connect very different pictures. |
| First half second | The [cabin](https://www.instagram.com/p/C3LJEuLuPSr/), [desk](https://www.instagram.com/p/C4DvvmuOrTd/) and [reading scene](https://www.instagram.com/p/DN8c6_KgFbA/) leave the room visible around small type. The [forest](https://www.instagram.com/p/DM0hqwVssxE/) puts a staircase of type into the trees above a seated speaker. The [phone](https://www.instagram.com/p/DAYhVWBv7HF/) has the item in hand from the start. |
| First half second | Earlier [upper window](https://www.instagram.com/p/C_tSlQCyY41/) and [interview](https://www.instagram.com/p/C_dUPaBxjWV/) openings use black margins and small captions. [Suitcase](https://www.instagram.com/p/CyUhfZHN7Gc/) repeats a product colour in the caption. Compare the [heavy stacked question](https://www.instagram.com/p/Cynw6lOOdnB/) and the [serif statement](https://www.instagram.com/p/Co-mdGeNV68/). |

For an automatic Studio draft, use the existing cue title, match its background to the story and put the change on a spoken phrase. Keep a clear view of the example once the headline leaves. In the first test the same headline returned above the diagram immediately after the cut. That made the typography feel like two competing templates. On the second pass, track one ticket from the left column to the right and let the remaining tickets fill the space it leaves. Watch at phone size and check that the last label is visible before the next shot.

## Follow the same page

The full Reels tab exposed 453 distinct links at the time of the second pass. I inspected every cover and sampled playback on selected reels. The counts overlap with the first pass. A cover shows composition. Only playback tells us when to cut.

* In the [business playbook](https://www.instagram.com/reel/DWjYv8PAOsz/) the booklet appears from two angles. Around 4.7 seconds the headline leaves. At 8.3 seconds the same page turn connects both angles. The [jobs report](https://www.instagram.com/reel/DEph_iVxGr9/) goes from tablet to full page around 3.8 seconds, then returns to the speaker. The [memo](https://www.instagram.com/reel/DIKKBRdvNe9/) lowers to reveal the face.
* The [Claude Skills demo](https://www.instagram.com/reel/DVwl2NOCZ5l/) starts with terminal and host, gives the host the frame around four seconds and returns to the example by eight. In the [Cowork demo](https://www.instagram.com/reel/DTbjMtaiUy2/) the presenter stays while the switch gives way to the terminal. Keep the presenter only when the viewer can still read the action.
* Earlier compositions worth studying include the [three wide winter strips](https://www.instagram.com/reel/BtGxPL_BcKw/), the [desk as title space](https://www.instagram.com/reel/CyRHmAhJ_VT/) and [hands arranging paper cards](https://www.instagram.com/reel/DEU-HgJRjDq/).

The automatic skills excerpt lists examples. The authored cut takes one problem from the longer recording. The first version showed a phone with unrelated text. Now the real report grows to fill the top half. The music drops on “a brain dump”. The four columns arrive in spoken order, then the view pulls back to reveal the two warnings. End with the reusable instruction for next week. A filmed page turn would give the speaker a physical role in that first transition.

For an authored film, set `document` on a split headline. Use a screenshot framed for the upper panel. Repeat its path on the next centred split still and start a mark there to hold the crop. Adjust the box to the text in your own image. The last six frames of the headline are the move, so allow time to read it first.

```json
[
  { "on": "The AI has generated", "layout": "split", "file": "desk.mp4", "mode": "headline",
    "title": "Find the risk.", "subtitle": "Claude’s report", "document": "report.png" },
  { "on": "this weekly report.", "layout": "split", "file": "report.png", "still": true,
    "marks": [{ "on": "this weekly report.", "boxes": [[0.04, 0.355, 0.947, 0.548]] }] }
]
```
