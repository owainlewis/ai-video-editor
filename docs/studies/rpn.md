# Three cuts from the same camera

## Reference notes

I surveyed RPN’s [profile](https://www.instagram.com/rpn/) and [reel grid](https://www.instagram.com/rpn/reels/). The grid survey covered 200 distinct links across both views, including 119 with caption text. Playback was a sample. The two closest references got a separate pass through their endings with sound. These are editorial observations, not retention data.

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
