# Reel preflight (plan-only)

Before a faceless cut, show the proposed story as individual spoken beats and their visuals. The pure `engine/reel-preflight.ts` module uses the same parser, exact-phrase overrides and storyboard as Studio's existing Fframes workflow. No renderer, speech synthesis, screen recording, network or asset access is involved.

Each shot has the original spoken words, proposed panel, optional explicit direction and capture/change cue, optional evidence note and its unverified status. The deterministic warnings use selected visual kinds as heuristics for a weak opening or a missing source. They do not detect every spoken factual claim or determine whether a visual actually shows a result. Evidence references are unverified. These are review aids, not proof of taste, truth, pronunciation, permissions or quality.

Review the shot list and update the input's `visuals` or `evidence` fields. Both anchor to a unique spoken phrase. The `preflightSnapshot` helper identifies the exact plan and input being reviewed; `matchesPreflight` rejects changes to that snapshot. This snapshot is not authentication. Production integration must record human approval, pin verified assets and phrase selections, and check the approved snapshot against the submitted request before the worker begins. The worker must retain the approved visual decisions and derive only measured timing from speech; take changes that alter editorial decisions should return to review. No existing API, worker, export, publishing or editor behavior changes in this prototype.

Test with `npx vitest run tests/reel-preflight.test.ts`. A synthetic client/server/database example checks visual continuity with no real capture or soundtrack.
