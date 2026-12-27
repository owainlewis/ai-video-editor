# Studio reel house style

A viewer should be able to point to the product, follow one change and explain why it matters. Keep one object in view across the explanation. It can be a file, a selected item, a chart, a product mark or a line of code.

## Design sheet

[Style values](../../fframes/reel/src/style.rs) live separately from [shot selection](../../engine/reel-examples.ts). Work at 1080 × 1920. Rebuild with `npm run reel:setup` after changing the compiled sheet. Typefaces stay local.

| Element | Treatment | Decision |
| --- | --- | --- |
| Opening | Helvetica Bold, tracking −0.054 em, line height 0.98, maximum 914 px wide | Keep names together when possible. Use the most concrete spoken subject. A viewer with sound off should recognise the point. |
| Editorial emphasis | Signifier Regular Italic | Reserve it for the short connective phrase between two objects, or one moment of reflection. Keep a headline in one face. |
| Captions | White Helvetica Bold on charcoal, 46 px maximum, 74 px high | Keep the baseline fixed at 1520 px in portrait or 1128 px on the split. A full spoken excerpt carries its own text. |
| Identity | Official mark with its original proportions and a contrasting mount | Establish it once. Keep a smaller mark near the action when it identifies the tool. A second logo close-up needs a new reason. |
| Technical drawing | Ink surface, single warm connectors | Use paths for a real relation. Branches need distinct named alternatives. Use one moving point to show where to look. |
| Numbers | A labelled field of 100 units for whole percentage ranges | Keep the two endpoints visible. Never turn a target into measured performance. Keep a change over time separate from an interval. |
| Screen detail | Plain edges, measured titles, 24 px between paired captures | Use space and a small push toward the action. Leave selection handles and blue outlines off the frame. |
| Moving selection | Fixed ivory window, 145 px between rows | Pass the spoken phrases through the window. Keep the neighbouring words faintly visible. This carries the caption itself. |
| Cards | 910 px wide, 67 px internal margin, 13 px corner radius | Lift one exact sentence. Reveal a warm highlight at its spoken phrase. For an actual source keep the publisher and context visible before isolating the detail. |
| Close | Hold the result or the final instruction through the last syllable | Keep one action. Never invent a comment keyword or result. |

## Decide what moves

1. Start with the action and the visible result. If the script describes a real tool changing something, favour a tagged screen recording. Use a diagram for the part the screen cannot explain.
2. Keep the geometry stable across a sequence. Bring the new part in on the words that introduce it. Dim the previous step and hold the result for reading. Preserve this order and attach the cues again when the user records a take.
3. Let the footage carry easy stretches. A silent cut can be enough. Use a click on a selection, a short movement sound on travel and a music dip on a genuine turn. Avoid counting every new noun as a beat.
4. Keep white surfaces for source material and clear contrasts. Avoid decorative rules under titles, background gradients and arbitrary switches between display fonts.

## Showing evidence

Show the real interface before the detail. Match the subject across the script and the action in the current sentence. Start wide enough to orient the viewer, then approach the relevant control or passage as the narrator names it. Hold long enough to read the result. Credit the source and identify local examples. Separate document shots. Show a filmed action alone when the detail needs room. Add a second panel for its visible result or a camera angle. Use three only when each adds new information. Recorded A-roll takes the camera position.

Keep stock footage in occasional insets. Leave at least three other shots between automatic cutaways. Prefer the code change, a useful diagram or the speaker over an unrelated desk. Avoid decorative waves and motion behind text.

## Reference observations

In Owain’s local Workstreams launch film, the clusters around 00:25 become paths at 00:29. At 00:31 the paths straighten into a timeline. The audience follows the same objects as the scale changes. At 00:37 one outcome appears over the speaker. It holds its position as a second joins and their dependencies open below. Around 00:49 the product view narrows to replies, then the replies become the diagram. Use this continuity when the material supports it.

In Nick Saraev’s [phone demo](https://www.instagram.com/nick_saraev/reel/DhAln1Yg6G2/) the product mark gives way to a network, then a grid and a single phone. In [social automation](https://www.instagram.com/nick_saraev/reel/DhavEOVPErl/) a set of integrations narrows to one role. Use scale to show the whole and selection to explain one part.

## Local reference cuts

These are timecodes in the original Desktop movies. Use the technique only when the script has the corresponding material.

| Film | Moment | What to borrow |
| --- | --- | --- |
| ASH1 · Story Cut 4 | 00:13, 00:29, 00:36, 01:05 | Hands on the laptop establish scale. Keep the left part of the product in place as the article, document and chart occupy the same space. Preserve a strip of the physical shot behind them. |
| RealUI · Main Edit | 00:20, 00:47, 07:40 | Place the multi-line chart over the desk. Move the dashboard beside the presenter when they explain it. On a large flow, leave a quiet outline of the whole graph around the selected column. |
| automations-overview | 00:04 to 00:16 | One selected trigger becomes the heading of an instruction. Show execution in the terminal, then the resulting message. Only then pull back to a wall of examples. |
| connectors-overview | 00:02 to 00:20 | Use small logos alongside verbs such as Open Pull Request. Bring these actions around the real app window, then follow the same labels into the live activity list. Fade everything except the current step. |

A selection should persist through the cut. For example, a highlighted row can become the header of the next card. If the footage already gives us a clear result, stop there. Never generate a mock receipt to fill a slot.

## Review before release

Watch the opening muted at phone size. Read the smallest card. Check the first and final frames of each diagram. Listen for names, numbers, the pause before the reveal and the tail of the voice. Compare three unrelated scripts side by side. If a graphic could move to any other sentence without losing its meaning, replace it with proof or let the speaker carry it. A transcript excerpt is an illustration of the speaker’s words, never independent evidence.

These are review criteria. Automatic checks cover timing, frame and audio defects. They cannot verify the truth of a claim, the relevance of a capture or the quality of the idea.
