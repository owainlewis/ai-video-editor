# Cobalt Editorial Style Guide

Adapted from minimalist technical editorial reels (see `refs/`) for high-clarity split-screen video.

## Core Aesthetic
- **Dual-polarity canvases on a subtle grid**: Alternate shots between **warm alabaster (`tone: "light"`, `#F2F0EA`)** and **deep carbon (`tone: "dark"`, `#0A0B0D`)** on a fine architectural square grid with a gentle vignette. Polarity flips reset viewer attention at section boundaries without noisy transitions.
- **Split-screen workhorse**: Lead with 45 / 10 / 45 split-screen shots (floating crisp cards, browser captures, code editors, or architecture flows on top; editorial mixed-weight caption band in the middle; speaker footage below). Punctuate major theses with short dark (`bg: "ink"`) or alabaster (`bg: "paper"`) typographic cards.

## Signature Typography
- **Sentence case, never forced lowercase**: Preserve natural capitalization (`Google`, `Claude Code`, `MCP`, `EGM`).
- **Three-voice editorial rhythm in captions (`captions: editorial`)**:
  1. Connective words (`and`, `where`, `you`, `with`, `the`) sit in muted regular Inter (400).
  2. Focal words land in crisp bold Inter (700) in high-contrast ink (`#111214` on light, `#F7F8FA` on dark), arriving with a soft blur-dissolve.
  3. Key editorial emphasis words listed in `accents` render in **Instrument Serif Italic** (`1.08x` optical scale so height matches Inter cleanly) for magazine-grade contrast (`where you *upload*`, `slow *down*`).
  4. Technical acronyms (`AI`, `EGM`, `MCP`, `API`) and numbers (`10x`, `99%`) automatically sit inside the **cobalt blue vector selection frame** (`#3B6CF5` / `#4F7EFF`) with diagonal circular anchor handles.
- **Hooks & Card Beats**:
  - Wrap the focal phrase of `hook.text` in `*asterisks*` so it renders inside the cobalt selection frame against muted Inter words (`"Google's free *AI plugin* for better code."`).
  - Inside `beats` or `list` cards, use `*phrase*` for a cobalt selection frame and `_phrase_` for Instrument Serif italic (`"Two types of _agent_"`, `"Draft the *spec* first"`).

## Visuals & Pacing
- Keep visuals crisp, airy, and monochrome-first: pure white floating cards on light stages, `#14161A` elevated cards with hairline borders on dark stages, cobalt blue (`#3B6CF5` / `#4F7EFF`) reserved strictly for the active focal node, selection frame, or highlight.
- Prefer real product captures, clean `flow` diagrams (`row`, `fan-out`, `before-after`, `cycle`), `code` views, `prompt` / `doc` cards, and `logos`.
- Change visual state or flip light/dark tone every 2–4 seconds so the top panel stays alive.
- **B-roll hybrid rhythm**: Always open on Owain's face under the hook (clean split or direct-to-camera) rather than starting on B-roll. Once the hook lands, mix in B-roll from the library without repeating clips: use `split` with `picture: { src: "broll:<id>", place: "top" }` for top-half B-roll behind a frosted dark glass diagram while Owain speaks below, `over` for full-frame B-roll behind a dark glass overlay, and short `full` B-roll breathers (`tone: "dark"`).

## Architecture & Graph Motion Graphics
For multi-step technical systems, agent pipelines, and software architecture explanations, use the registered Cobalt Editorial custom graph templates (`kind: "custom"`) shown in `refs/graph-*.jpg`. All four support both `tone: "light"` and `tone: "dark"` and anchor every stage transition to exact spoken words in `at`:
- `dag` (`refs/graph-dag-light.jpg`): branching workflow DAG (4 sequential stages splitting into emerald pass and amber dashed human-review outcomes). Props: `kicker`, `title`, `logo` (`logo:<name>`), `stages`, `pass`, `block`. Beats (`at`): 6 spoken phrases (`[stage0, stage1, stage2, gate, passBranch, blockBranch]`).
- `fanout` (`refs/graph-fanout-dark.jpg`): parallel fan-out / fan-in graph (one left trigger fanning across 3–4 concurrent workers with progress bars into a right Verifier showing live `N/M passed`). Props: `kicker`, `title`, `source`, `workers`, `sink`, `logo0`..`logo3`. Beats (`at`): 4 spoken phrases (`[hub, fanOut, workersFinish, sinkReady]`).
- `loop` (`refs/graph-loop-light.jpg`): autonomous review-and-fix state machine cycling through findings (`2 findings -> 1 finding -> 0 findings`) with a live pass counter badge before exiting to Merge Gate. Props: `kicker`, `title`, `logo`, `entry`, `review`, `fix`, `exit`. Beats (`at`): 4 spoken phrases (`[entry, round1Findings, round2Findings, cleanExit]`).
- `arch` (`refs/graph-arch-dark.jpg`): three-tier system architecture (`01 TRIGGERS`, `02 ORCHESTRATION`, `03 EXECUTION & OUTPUT`) with per-tier spotlight focus, vertical S-curve connectors, and a subtle camera glide (`camera: "travel"` or `"still"`). Props: `kicker`, `title`, `logo`, `camera`. Beats (`at`): 4 spoken phrases (`[tier1, tier2, tier3, widePullback]`).
