# Motion lab (2026-11-27)

Six reels Owain sent (`~/Desktop/reels`), studied for motion: what changes, when, and how. Each has an `overview.jpg` (one frame a second), `cuts.txt`, and 8 fps `motion-<t>.jpg` strips of the best moments.

| Reel | What it is | The move worth taking |
| --- | --- | --- |
| `pe188mn6z8q2` | Augment course promo, "Claude Artifacts" | **One chart, many states.** A dark dashboard holds still while each spoken instruction changes it: "make the bars *blue*" recolours them, "sort by *revenue*" re-sorts them, "add a *slider*" grows a slider. A data table in perspective is swept by a line, one column lights, and its cells fly into bars. KPI numbers roll up beside a line that draws. Captions above, two lines, the key word in the accent. |
| `6ilurjqpyptf` | AIS, "GPT-6 Astra" editing | **Hero numbers over a picture.** A huge italic serif number counts 0s to 65s above a small framed shot, then holds. "16 min" to "18 min" in a glowing pill. A doc with one phrase highlighted in a red marker. Split with a floating card on top, like ours. |
| `xsfjhkisk6cy` | AIS, "copy any creator's style" | **Logos as cinema.** Two dark cards, CLAUDE. and YouTube, each wordmark landing with a glow, then its brand mark drawing in (the red dot, the red play button). Chrome 3D shapes morph across a HUD frame for "the style". |
| `rvufgssgb58q` | "Five design skills" listicle | A pixel mascot with five numbered dots landing round it in an orbit, one per tool. Huge yellow "#3" over the face. A wall of real landing pages. Technical drawings building line by line. |
| `bkgf7sk28eul` | David Ho, "Claude erased my digital footprint" | Real Claude app screens, the prompt typing in, red boxes on the line that matters, results ticking green. Close to our kit already: it confirms the approach. |
| `7nqjes3lsvv2` | Replit, invoice app | Cinematic b-roll (top-down desk, monitor, keyboard macro), the app in shallow focus. Serif italic title for the series. |

## What the best of them share

1. **The graphic is an object that changes state on a word**, not a new card per word. The eye stays put; the thing it is looking at moves. Our kit cuts to a new composition more often than it changes one.
2. **Continuity between beats.** A table column becomes the bars of a chart; a prompt becomes the chart it asked for. Nothing pops: it travels.
3. **Depth and light on real marks.** Logos on tiles with long soft shadows, a sweep of light, soft focus pulling sharp. Not 3D for its own sake: one lift, then still.
4. **Hero numbers.** The one number said is the biggest thing on screen, and it rolls into place on its word.

## Built today

Both live in `effects/custom/` as lab pieces, used as `{ "kind": "custom", "name": ..., "props": ..., "at": [...] }`. Each holds the locked look: light card, Helvetica, one green accent, real logos.

- **`delta`**: a living before-and-after chart. One card, two metrics. Bars rise, then the After bar grows or shrinks on its word, crossing from grey to green, leaving a dashed line at the old level (and a ghost of what was cut away); the change rolls up into a mask above. The other metric eases back while one acts. Values are relative (Before = 1), so it shows only what was said. Tried in `projects/lab-ship` on "more than doubled ... reduced their revert rate by over 40%", replacing a page crop and a `40%+` card.
- **`logostage`**: real logos with depth. The hero rises out of soft focus onto a white tile and lifts its shadow; on a second beat its edge turns green and light sweeps it; the others are dealt out from behind it on their names. `wide` for wordmarks. Tried in `projects/lab-neon` on "the first time we've had a serious competitor to Anthropic and OpenAI", replacing a flat `logos` row.

`lab-ship` and `lab-neon` are copies of `showcase-ship` and `reels25-1` (cloned, no extra disk). The approved reels are untouched.

### Round two (same day)

- **`morph`**: a table that turns into its own chart. The table lies tilted, a green line sweeps it, it turns to face us, the two columns that matter light, and each cell flies into the bar it becomes; an ≈ lands over each pair. Tried in `projects/lab-neon` on "roughly equivalent to Opus 5.5", with the real numbers from the Machinist page: pass rate 99% vs 100%, merge rate 100% vs 94%.
- **`hero`**: the one number said, huge. Each character rolls up into a mask; optional meters make it concrete (24 hour ticks, 7 day blocks filling). Tried in `projects/lab-grok` (a copy of a1-reel-2) on "it works 24/7", cut in after the Grok Bot profile.

**A fact check the morph turned up.** On the Machinist page Neon's median duration is 4m 21s against Opus's 2m 53s, so the page does not show "much faster". Neon's costs are lower bounds ("+"), with 67 of 68 steps unreported, so "much cheaper" is not shown cleanly either. The morph lights only the columns that back what was said ("roughly equivalent").

### Round three: lab-t3 (same day)

A copy of the approved T3 Code reel (reels25-4), rebuilt to show the product.

- **`t3app`**: T3 Code's own window, drawn live from the real app screenshot on t3.codes (`projects/lab-t3/assets/app/.source.webp`). Your message, the subagents row with each agent's mark stacking in, the line naming them, and the Lineage card where each agent starts on its name with a ticking timer; the card lifts on "single user interface" and Codex finishes on "work with them". Replaces the fan-in diagram, its generic browser icon and the blank second before its first node.
- The home page is two framings, not one 8 s hold: the headline with its subtitle on "T3 Code", then a tight crop of the title on "control plane".
- The README shot on "work with them" is gone (its grey highlight sat on names never said). "your workflow" and the call to action are `mid`.
- `library/logos/opencode.svg` added. The beat-length check now measures the fitted size, so it no longer contradicts the call-to-action check.

## Next, in order

1. **Logo cards with their brand mark drawing in** (the CLAUDE. dot, the YouTube play): needs each mark split into wordmark and symbol in `library/logos`.
2. **Orbit**: a hub with numbered parts landing round it, for "five tools" or "three agents in a loop".

A piece Owain picks twice joins the kit as a schema kind with a QC check.
