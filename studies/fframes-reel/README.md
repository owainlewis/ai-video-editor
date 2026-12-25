# In parallel

A 15-second vertical motion study for Apple Silicon. Two independent implementations show one code review splitting into code, tests and documentation. No generated video, source footage, private sound or fonts are committed.

| Frames | Shot |
| --- | --- |
| 0–29 | Desk and opening title |
| 30–71 | Keyboard close-up |
| 72–167 | Animated Claude Code terminal recreation over the laptop |
| 168–269 | Three reviewers on an architectural grid |
| 270–371 | Camera moving through three bundles of 3D curves |
| 372–449 | Return to a diagram on the laptop |

Both renderers decode the same 2160 × 3840 source and crop its letterboxed image. They use the same static assets, cut frames, easing, Inter Bold and JetBrains Mono. Each implementation calculates its own SVG geometry, including the perspective projection of 180 lines through 101 points each. The terminal illustrates a workflow. No live code review is invoked.

## Run

Use Studio’s Node environment, FFmpeg with ffprobe and libx264, Rust 1.101, the macOS command-line tools and a Metal GPU. The study expects Inter Bold in `/Library/Fonts` and JetBrains Mono Regular in `~/Library/Fonts`. Run from the repository root.

```sh
npm ci
cd studies/fframes-reel
npm ci
npm run prepare-media -- /path/to/library/broll/1.mp4
cargo build --release --locked
../../node_modules/.bin/remotion browser ensure
npm run benchmark
node compare.mjs
```

The default input is Studio's local `library/broll/1.mp4`. For an isolated checkout, pass its path in the main checkout as above. The media step only copies source assets and makes static overlays. It does not pre-render animation.

The prebuilt Fframes FFmpeg package on this Mac required x264 ABI 165. On a machine with an older system ABI, put a compatible arm64 static library in `.cache/codec/libx264.a` before building. The build script uses this local library first. This run used Homebrew x264 r3222.

Open `out/index.html` in a browser. Both panels share a single synchronized viewing copy in `out/comparison.mp4`, with Fframes on the left. Inspect `out/fframes.mp4` and `out/remotion.mp4` for the original encoded outputs. The comparison copy is a separate re-encode and is excluded from the timings.

## Measurement

- 1080 × 1920, 450 frames, 30 fps, H.264 via libx264, CRF 18, veryfast, yuv420p, BT.709. Silent picture only.
- Fframes 1.5.1-rc.3 in release mode uses the Skia Metal backend. Remotion 4.0.532 uses its bundled Headless Shell and default concurrency (five on the test Mac).
- One full warm-up per implementation. Six serial runs in F/R, R/F, F/R order. Each measurement starts just before launching the export command and ends when it exits. This includes process startup, Remotion bundling, source decoding, compositing, encoding and writing to disk.
- Dependency installs, Rust compilation, initial browser download, asset preparation, output validation and viewer packaging are excluded. This measures repeated exports with the program already built. A Rust source change requires a separate rebuild.
- The engines manage their own threads, internal pixel conversions, intermediate formats and encoder builds. The comparison measures the two complete workflows for this reel. It cannot isolate GPU rasterization or predict export times for a different edit.
- The benchmark checks the streams after each export and records seconds, file sizes, commands and machine details in `out/timings.json`. The comparison step also checks 450 aligned frames with FFmpeg SSIM. Use it to locate visual differences between outputs. It does not indicate which version looks better.
