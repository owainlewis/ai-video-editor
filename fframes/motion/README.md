# Studio motion

A path dependency for native Fframes projects. Add studio-motion to Cargo.toml and import studio_motion::* in a composition. See the [six-second example](../../productions/claude-setup/examples/proof.rs) and [media preparation](../../productions/claude-setup/assets.mjs).

All positions use 1080 × 1920 design coordinates. Use local seconds for timing. Use ramp for linear movement and ease for a cubic landing. Wrap a subtree in push to move the camera around a focal point.

| Component | Inputs and behavior |
| --- | --- |
| stage, finish | Choose a paper or carbon grid, composite the layers, then apply animated grain and the SVG root. Supply paper.png, carbon.png and grain.png. |
| footage, chapter | Crop letterboxed vertical footage around a center, add lens.png and a shade, then reveal a number and two title lines across a split. |
| title, marker | Position a centered Inter Bold title on a baseline or sweep a monochrome selection under text. Both take progress from 0 to 1. |
| terminal | Animate a JetBrains Mono prompt, three rows and an optional selected row. Keep the command under 26 characters and rows under 29. |
| browser | Place a subtree in a window with an address. Body positions start 100 units below the top of the window. |
| Population | Set the exact total, selected count and column count. Animate the fraction of selected marks. The marks share two paths. |
| node, wire | Set node centers, widths and polarity. Connect the edges with a cubic curve and move a signal along it. |

The library has no CLI or project data. The host chooses the renderer, codec, assets and timing.

## Split reels

Import `studio_motion::split` for [the reel workflow](../reel/README.md). Each surface is 1080 × 864. Put the lower one at y=1056. Compose the two surfaces, apply `transition` using time relative to the incoming cut, then draw `rail` last. The renderer keeps the same upper panel when a take replaces the lower one.

- Use `rows`, `label` or `excerpt` for spoken or supplied copy. Pass already wrapped lines.
- Use `tool` for a single mark or a sequence of named tools. Setup rasterizes the bundled SVGs. An empty mark gives a text label.
- Use `terminal` for a real command and `action` for a named click target. The terminal stops typing early enough to read the whole command.
- Use `flow` for an explicit relationship, `Population` for a measured part and whole, and `waveform` for the audio envelope at 30 Hz.
- See the [Antonio study](../../docs/studies/ant-lon.md) for reference shots and suggested experiments.
