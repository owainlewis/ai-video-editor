# Logos

Official logos only, never redrawn. Use one from any visual as `"logo:<name>"` (the file name without its extension); it is inlined as a data URL when the plan resolves. The SVG is used when there is one, since it stays crisp at any size; a PNG only where the brand publishes no vector mark.

The `egm-*` and `gradient-bot` marks are Owain's own cuts and stay out of git; the rest ship with the repo.

The SVGs are the official files as published. The only change is the root `width` and `height` (the longer side set to 512 px, the `viewBox` and every path untouched), so an `<img>` with no size of its own is not drawn at 24 px.

| File | What | Source |
| --- | --- | --- |
| `google.svg` | Google "G" mark, colour | https://commons.wikimedia.org/wiki/File:Google_%22G%22_logo.svg (Google LLC, from google.com) |
| `nvidia.svg` | NVIDIA horizontal logo for dark backgrounds | [NVIDIA BioNeMo](https://github.com/NVIDIA/bionemo-framework/blob/main/docs/docs/assets/images/logo-white.svg) |
| `openai.svg` | OpenAI blossom (2025 symbol), black; use `mono: true` or a light card on dark | https://commons.wikimedia.org/wiki/File:OpenAI_logo_2025_(symbol).svg (OpenAI) |
| `anthropic.svg` | Anthropic wordmark, near-black | https://commons.wikimedia.org/wiki/File:Anthropic_logo.svg (Anthropic) |
| `claude.svg` | Claude mark (the orange spark) | https://commons.wikimedia.org/wiki/File:Claude_AI_symbol.svg (from anthropic.com) |
| `deepseek.svg` | DeepSeek whale and wordmark, blue | https://commons.wikimedia.org/wiki/File:DeepSeek_logo.svg (DeepSeek, from its GitHub) |
| `github.svg` | GitHub mark (the Invertocat), black | https://github.com/primer/octicons/blob/main/icons/mark-github-24.svg (GitHub's own icon set) |
| `xai.svg` | xAI mark, black | https://commons.wikimedia.org/wiki/File:XAI-Logo.svg (X.AI Corp., from x.ai) |
| `claude-code.png` | Claude Code mark (orange, transparent). No official vector: claude.dev's `favicon.svg` only wraps a PNG | https://claude.dev/shared/img/clawd-mark.png |
| `egm-elephant.png` | EGM's Elephant mark (blue, transparent), upscaled 3x from a 130 px cut | egm.dev, cut from Owain's EGM footage (`effects/custom/egmicons.ts`), 2026-11-11 |
| `egm-goldfish.png` | EGM's Goldfish mark (orange, transparent), upscaled 3x from a 130 px cut | egm.dev, cut from Owain's EGM footage (`effects/custom/egmicons.ts`), 2026-11-11 |
| `gradient-bot.png` | Owain's Grok Bot avatar ("Gradient Bot"), white, cut to its circle (transparent outside), upscaled 4x from a 92 px cut | Owain's screenshot of the Grok Bot app, 2026-11-13 |

Replaced on 2026-11-13 by the SVGs above: `google.png` (Owain, `~/Downloads/google.png`) and `openai.png` (https://github.com/openai.png).
| `grok.svg` | Grok logo (the mark and "Grok"), white, for dark tiles | Wikimedia Commons `Grok-feb-2025-logo.svg` (from grok.com), 2026-11-13 |
| `opencode.svg` | OpenCode mark, light on dark (for dark tiles and dark app UI) | https://t3.codes/harnesses/opencode-dark.svg (the mark as T3 Code shows it), 2026-11-27 |
