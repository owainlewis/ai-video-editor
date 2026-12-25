# Astra opening study

Rebuild of the first five seconds of [OpenAI’s Astra launch video](https://www.youtube.com/watch?v=i-dwTuumiPA). The model picker opens into a star field, the decimal dissolves into particles, and the title settles into the Codex composer. This silent study uses no footage, audio or frames from the video. Timing and geometry are estimated from the player. Inter stands in for the original typeface.

## Run locally

Install Studio dependencies with `npm ci` at the repository root. Then run the following from `studies/astra`.

```sh
npm ci
npm run build
npm test
```

Open `preview/index.html` in Chrome. It runs offline. Space toggles playback and the arrow keys step one frame. The speed menu, scrubber, loop switch and solo views share one playhead. The test uses Chrome on macOS by default. Set `CHROME` to the executable path elsewhere.

## How the comparison works

Both sides have a 1920 × 1080 canvas and a five-second, 30 fps timeline. They share the measurements in `cues.js`, the UI and lettering in `artwork.js`, and the deterministic star field and particles in `space.js`. Each instance draws its own frames.

- Remotion uses `useCurrentFrame` and `interpolate` in `Astra.jsx`. For a standalone preview run `npx remotion studio studies/astra/entry.jsx` from the repo root.
- HyperFrames uses a paused GSAP timeline in `hyperframes/animation.js`. Run `npm run build` after edits, then `npx hyperframes@0.10.15 check` from the `hyperframes` directory.
- The viewer seeks the Remotion Player and sends the committed frame time to the HyperFrames document. The test compares both canvases at 480 × 270 on every frame and repeats selected seeks in reverse order.

This isolates the two ways of driving motion. It does not benchmark encoding, compare unrelated template designs or measure similarity against the source video.
