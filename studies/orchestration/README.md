# Agent orchestration

One eight-second, silent motion study in four implementations. A terminal sends a brief to research, design, code, test and review agents. Five replies merge into a single completed build. The roles, glyphs and colour assignments live in `score.json`. Each study interprets the same beats in its own medium.

| View | Source | Approach |
| --- | --- | --- |
| Remotion | Orchestration.jsx | React and SVG, labels and circular progress |
| HyperFrames | hyperframes/index.html | Paused GSAP timeline driving a canvas of light trails |
| Three.js | circuit.js | WebGL, metal chip packages and luminous circuit traces |
| Blender | blender.py | Cycles, physical keycaps, area lights and an orthographic camera |

## Compare

Open the generated `preview/index.html` directly in Chrome. The file contains one 2560 × 1440 preview stream so each of the four 1280 × 720 views draws from the same frame. No network connection is needed.

Use Space to pause, arrow keys to step and the slider to scrub. Click a panel for a closer look. Blind test shuffles the panels and hides the names. Reveal names keeps the shuffled positions.

Compare first-glance clarity, motion, finish and readability at actual viewing size. This tests four creative interpretations. A ranking cannot isolate the renderer from design decisions such as typography, materials and camera movement.

## Rebuild the preview

Use Node 22+, Chrome, FFmpeg with libx264, ffprobe and uv. On systems with a different Chrome install, set `CHROME` to its executable path. Run from the repository root.

```sh
npm ci
cd studies/orchestration
npm ci
npm run capture
uv run --no-project --python 3.11 --with bpy==4.3.0 --with 'numpy<2' python blender.py
npm run compare
node verify.mjs
```

The first two installs supply the repository's React and Remotion versions and the isolated study dependencies. Browser capture and Blender can run independently. The Blender Python package uses Metal on supported Macs. Its first run may need several minutes to prepare kernels. The generated frames, local GSAP copy and self-contained viewer stay untracked.

For a spot check use `node capture.mjs 36 105 176` and append the same frame numbers after `blender.py`. Set `ONLY` to `three`, `remotion` or `hyperframes` to capture one browser study. Run a full capture after changing timing or resolution.

For standalone editing, run `npx remotion studio studies/orchestration/entry.jsx` from the repository root. Run `node assets.mjs` in the study folder before using `npx hyperframes@0.10.15 check` or `npx hyperframes@0.10.15 preview` in its hyperframes folder.
