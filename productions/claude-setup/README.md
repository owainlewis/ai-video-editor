# Five Claude Code setup changes

A 77.2 second faceless Reel in Fframes. The [script](script.txt), [subtitles](claude-setup.srt) and [Instagram caption](caption.txt) belong to this cut. The keyword in the closing shot is AGENT. Publishing and comment replies are separate.

## Rebuild locally

Use macOS on Apple Silicon with Metal, Rust 1.101, command line tools, Node and FFmpeg with x264. Run these commands from this directory. Install Inter Bold in /Library/Fonts and JetBrains Mono Regular in ~/Library/Fonts.

```sh
npm ci
npm run prepare-media -- /path/to/studio/library /path/to/takes
cargo test --release --locked
cargo build --release --locked
target/release/claude-setup audio analyze
target/release/claude-setup frame 7.3s --renderer gpu -o out/cover
target/release/claude-setup render --renderer gpu -o out/claude-setup.mp4
cargo run --release --locked --example proof -- render --renderer gpu -o out/library.mp4
```

The default inputs are ../../library and takes. The first needs broll/1.mp4 and the effects named in [assets.mjs](assets.mjs). The second holds three private Sound WAVs. Use the 22.6 second corrected take as intro.wav, the 80 second take as voice.wav and the 80 second instrumental as score.wav. The earlier narration is muted until the first tip. The score starts 2.8 seconds in. Sound effects use the Studio mechanical key and Ben Maclean packs. The six-second example is silent and demonstrates different content.

Keep footage, audio, fonts, local builds and renders out of Git. On hosts with an older x264 ABI, the Fframes distribution used here needs a compatible static arm64 libx264.a in .cache/codec before building. Tested with x264 ABI 165. The project links the GPL-enabled H.264 build of Fframes.

## Editing

- [mix.rs](src/mix.rs) maps video time to narration time. Source seconds 15.10 through 17.90 are removed. Section boundaries, data reveals and the CTA drive both motion and sound. Subtitle times use the finished video clock.
- [main.rs](src/main.rs) cuts the studio footage, opening, chapters and demos. The B-roll is a 2160 × 1216 picture centered in a 2160 × 3840 file. The camera never exposes a face. Each chapter uses a different part of that file.
- [opening.rs](src/opening.rs) animates the prompt and data. [demos.rs](src/demos.rs) shows a Git history change, sandbox boundaries, a session test, a Stop hook and an independent review. These are explanatory simulations. No commands run and the article window summarizes the study.
- [studio-motion](../../fframes/motion) supplies the drawing primitives. The [alternate example](examples/proof.rs) shows how to reuse them in another composition.

## Sources

The five tips adapt [Anthropic’s setup guide](https://claude.dev/blog/rethinking-claude-code-best-practices/). The [controlled auto-mode study](https://claude.com/resources/articles/auto-mode-default-in-claude-code) gives 143 of 1,053 people declining, leaving 910 approvals. Auto mode blocked 937 of 1,053 requests, rounded to 89%. The example force push illustrates a permission risk. The study tested a range of planted requests.
