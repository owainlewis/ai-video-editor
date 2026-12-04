# How frontier AI labs review AI-agent-written code internally (2026)

Scope note: every company here sells AI coding or review products (Anthropic: Claude Code, Code Review, Claude Ship; OpenAI: Codex; Google: Gemini, Antigravity; Meta: internal tools and Llama; Microsoft: GitHub Copilot). Their numbers double as marketing. Research date 2026-11-27. "Primary" means the company's own blog, docs, paper, or an employee speaking on record.

## Anthropic: tiers, classifier, numbers, caveats, related products

### Takeaway
Anthropic's Claude Code team (Oct 15, 2026, primary) runs a classifier-set risk tier: low-risk changes merge with zero human approvals once automated and security review are green, medium needs one person, high needs two. Claude writes about 90% of Claude Code's code; merged PRs more than doubled June to September 2026 while the revert share fell more than 40%. The team says itself it lacks circuit breakers to tighten approvals when reverts rise.

### Cited Findings
Primary: "How the Claude Code team does code review", claude.dev Blog (Engineering), Oct 15, 2026, by Addy Osmani, Morgan Westlee Lunt, Qing Wang — [claude.dev](https://claude.dev/blog/solving-code-review-at-anthropic)
- Claude writes about 90% of Claude Code's own code — [claude.dev](https://claude.dev/blog/solving-code-review-at-anthropic)
- From June to September (2026), merged PRs to Claude Code more than doubled; the share reverted fell by more than 40% — [claude.dev](https://claude.dev/blog/solving-code-review-at-anthropic)
- Anthropic monorepo (not Claude Code's repo): changes landing per day rose from about 2,500 in May to more than 30,000 in September — [claude.dev](https://claude.dev/blog/solving-code-review-at-anthropic)
- Goal: most PRs in the Claude Code repos (CLI, desktop, web, mobile) merge with at most one human in the loop (the author can count), with no rise in reverts or incidents. Metrics: human approvals per PR (median and p95), human comments, time waiting on a person. Guardrails: revert and incident rates — [claude.dev](https://claude.dev/blog/solving-code-review-at-anthropic)
- Risk tiers — [claude.dev](https://claude.dev/blog/solving-code-review-at-anthropic):
  - Low (docs, copy, internal-only features, additive changes behind a flag): no human approval once automated and security checks are green.
  - Medium (ordinary product changes; sensitive areas like caching, auto-updater, system prompts): one person.
  - High (highest-risk code, plus paths that always need two): two people.
- How risk is decided: a classifier reads the change and sets the tier (not the author). A second classifier asks whether the change needs a person regardless of tier. Owner-listed sensitive paths and any CI workflow file always need a person. Only authors on the repo's trusted list (mostly the owning team) get lighter paths; others need a second approver. Agent approvals never count as a person's. On agent-written PRs the person who directed the agent is a required reviewer. Approvals cover one commit; new unvouched commits (agent pushes, hand-resolved merges) need re-approval — [claude.dev](https://claude.dev/blog/solving-code-review-at-anthropic)
- Automated layers: pre-PR (Claude runs tests/build/lint, a fresh-context subagent reviews the diff); required CI on every PR; Claude code review on every PR (parallel bug-hunting agents, separate verifier agents vote, only agreed findings post, tagged Important/Nit/Pre-existing; style findings dropped); separate security review; open findings from either block merge until fixed or closed with a reason; merge queue re-runs checks on latest main; feature flags, staff-first rollout, `latest` before `stable` channel; weekly on-call and flag rollback — [claude.dev](https://claude.dev/blog/solving-code-review-at-anthropic)
- Review effectiveness: internal PRs with substantive review comments rose from 16% to 54% at the research preview launch. Convergence after changes: pass after one review-and-fix round 65% to 78%; five or more rounds 8.9% to 1.5%; mean reviews to pass 2.08 to 1.32. About 59% of repeated flags were code present since the first pass. One PR went more than fifty review-fix rounds overnight. Round cap: after three rounds the reviewer asks the author to rethink the approach — [claude.dev](https://claude.dev/blog/solving-code-review-at-anthropic)
- Eval loop: past incidents and reverts confirmed by experts form an eval set; the reviewer is scored daily against it; prompt/tool/model changes kept only if the score improves — [claude.dev](https://claude.dev/blog/solving-code-review-at-anthropic)
- Caveats stated by the authors: no circuit breakers yet that tighten approval when revert/incident numbers move (engineers want them before more code moves to zero-human merges); noticing bad merges still depends on author, on-call and dashboards; agent-vs-agent review can loop without caps — [claude.dev](https://claude.dev/blog/solving-code-review-at-anthropic)
- The post gives no share of PRs auto-merged (zero-human), no absolute PR counts, no incident numbers — [claude.dev](https://claude.dev/blog/solving-code-review-at-anthropic)
- Claude Ship announcement, Nov 23, 2026 (primary, product page): Code Review GA; PR Steward (beta; fixes CI, conflicts, review feedback; does not approve or merge); Claude Approvals (beta; applies a team-written policy file in the repo, "like a smarter CODEOWNERS", can approve routine changes on its own or require human sign-off, signals include Code Review findings or custom natural-language classifiers; recommended to start observe-only, then require it via branch protection); `/ship` command. Team and Enterprise on GitHub only; not for ZDR, HIPAA, or CMEK orgs. Repeats the "merged PRs more than doubled, reverts down 40%+" figure. Token-billed; $10,000+ credit promo for eligible Enterprise orgs by Jan 15, 2027 — [claude.com](https://claude.com/resources/articles/introducing-claude-ship)
- Boris Cherny (head of Claude Code) has said 100% of his own code is written by Claude Code since about November 2025, and estimated 80 to 90% of Anthropic's code company-wide is written by Claude Code. Sources are secondary podcast write-ups and an auto-generated transcript, not verified against the recordings — [note.com summary of Lenny's Podcast](https://note.com/ai_eng_tech/n/nf940a6dc47e6?hl=en); [sozai.app transcript](https://sozai.app/transcript/fireside-chat-boris-cherny-claude-code/)
- Unrelated but often confused: Anthropic made "auto mode" (a classifier screening each tool call in a Claude Code session) the default from Aug 14, 2026. This is about agent actions on a machine, not PR merges — [Help Net Security](https://www.helpnetsecurity.com/2026/08/10/anthropic-claude-code-auto-mode/)

### Inferences
- The "reverts down 40%+" is a share of merged PRs, measured on one team over one quarter while volume doubled. It is not shown to be caused by the review system, and there is no control group.
- The 2,500 to 30,000 changes/day figure is monorepo-wide and not tied to the tiered policy; it shows pressure, not outcomes.
- The internal practice and the Claude Approvals product launched five weeks apart; the post is also a product case study.

### Gaps
- No share of Claude Code PRs that merged with zero humans, and no incident counts.
- No primary transcript found for Cat Wu or Boris Cherny 2026 statements on review or auto-merge.
- Whether "claude.dev" is Anthropic's engineering blog was taken from the user's brief and the post's framing; secondary coverage treats it as Anthropic's.

## OpenAI: internal Codex review, human approval, 2026 updates

### Takeaway
OpenAI says on record that Codex reviews 100% of its PRs (Feb 2026, executive on a podcast). One internal team (Harness engineering, Feb 2026, primary) made human review optional and lets agents merge their own PRs. An AI security review can reportedly block merges with no human override (Sep 2026, secondary). I found no OpenAI-wide policy on when a human must approve, and no auto-merge or revert numbers.

### Cited Findings
- Sherwin Wu (head of engineering, API and developer platform), Lenny's Podcast, Feb 12, 2026: about 95% of engineers use Codex, often with 10 to 20 parallel agents; topic listed as cutting code review times from 10-15 minutes to 2-3 minutes — [Lenny's Newsletter](https://www.lennysnewsletter.com/p/engineers-are-becoming-sorcerers)
- Same episode, from transcripts and summaries (not verified on the paywalled transcript): "100% of our PRs are reviewed by Codex"; heavy users open about 70% more PRs; review attention going "from 100% attention to 30% attention" — [podwise](https://podwise.ai/episodes/7171472); [Towards Deep Learning summary](https://www.towardsdeeplearning.com/openais-platform-team-has-codex-review-every-pull-request-and-the-roadmap-is-now-planned-in-67ef6d457d35?gi=4e4fd0e71270)
- "Harness engineering", OpenAI blog, Feb 11, 2026, Ryan Lopopolo (primary, one internal product team, not company policy): ~1M-line repo with "0 lines of manually-written code"; about 1,500 PRs opened and merged in five months by three engineers (about 3.5 PRs/engineer/day), more after growing to seven; agents review their own changes and request more agent reviews; "Humans may review pull requests, but aren't required to"; "almost all review effort" moved to agent-to-agent review; "minimal blocking merge gates"; agents "often squash and merge their own pull requests"; small cleanup PRs are "automerged"; the team calls this right for its setup, not a general recommendation — [OpenAI](https://openai.com/index/harness-engineering/)
- Thibault Sottiaux (Codex engineering lead), via The New Stack, Sep 2026: every OpenAI engineer's PR gets an automated AI security review that can block the merge with no human override; he calls the models "superhuman" at catching correctness and security issues. I could only read the daily.dev summary (The New Stack returned 403) — [daily.dev summary](https://daily.dev/posts/openai-gave-an-ai-the-power-to-block-its-own-engineers-code-ibrzoo8ix); original [The New Stack](https://thenewstack.io/openai-ai-code-review/)
- Performance Factory (VentureBeat exclusive, 2026): Codex diagnoses ChatGPT performance issues and opens a PR; an engineer reviews and decides whether to merge. Secondary, not opened — [VentureBeat](https://venturebeat.com/orchestration/exclusive-openai-reveals-performance-factory-a-codex-powered-software-optimization-system-that-keeps-chatgpt-fast)
- Product side: Codex code review can run automatically on every opened PR if turned on; a user-filed issue reports that since about Oct 6, 2026, @codex mentions on PRs run Code Review instead of a task — [openai/codex issue #54382](https://github.com/openai/codex/issues/54382)

### Inferences
- "Codex reviews every PR" means an AI reviewer comments; it does not by itself say humans stopped approving. Wu's "30% attention" suggests humans still look, with less effort.
- The Harness team is the clearest primary example at any lab of zero-human merges as the norm, but it is a greenfield internal product, not OpenAI's core systems.

### Gaps
- No primary OpenAI figure for share of PRs merged without a human, reverts, or incidents tied to AI review.
- No primary OpenAI document on a codebase-wide approval policy or risk tiers.
- The security-review blocking claim could not be read in the original.

## Google (incl. DeepMind): AI code share, Critique, human review

### Takeaway
Pichai's own post (Apr 22, 2026, primary) says 75% of all new code at Google is "AI-generated and approved by engineers", up from 50% last fall. Google frames every line as human-approved. I found no 2026 primary source on changes to Critique or any zero-human merge path.

### Cited Findings
- "Today, 75% of all new code at Google is now AI-generated and approved by engineers, up from 50% last fall." A complex migration by agents and engineers finished "six times faster than was possible a year ago with engineers alone." Engineers now direct agent teams. Cloud Next '26 post, Apr 22, 2026 — [blog.google](https://blog.google/innovation-and-ai/infrastructure-and-cloud/google-cloud/cloud-next-2026-sundar-pichai/)
- Older trajectory: "more than a quarter" of new code AI-generated, Q3 2024 earnings call, Oct 2024 (older) — [Fortune](https://dc.fortune.com/2024/10/30/googles-code-ai-sundar-pichai)
- Coverage notes Google has not said how much AI code is rejected or rewritten before shipping, or how it measures "AI-generated" — [Semafor](https://www.semafor.com/article/04/24/2026/google-ceo-says-75-of-companys-new-code-is-ai-generated); [dev.to analysis](https://dev.to/simon_paxton/googles-75-ai-generated-code-claim-hides-the-real-shift-abe)
- Figures of AI handling ~15% of review comments and 42% vs 38% acceptance circulate on blogs but I could not trace them to a Google primary — [dev.to](https://dev.to/rahulxsingh/will-ai-replace-code-reviewers-what-the-data-actually-shows-47c8)

### Inferences
- "Approved by engineers" signals Google keeps a human approval on every change, at least publicly. That is the strongest stated human-in-the-loop policy among the labs.
- Google's 75% is "new code", a different measure from Anthropic's "90% of Claude Code's code"; they are not comparable.

### Gaps
- No 2026 primary source on Critique, ML-suggested edits, or readability rules changing for agent code.
- No DeepMind-specific statement found.
- No 2026 earnings-call update found beyond the April post.

## Meta

### Takeaway
Meta's RADAR paper (arXiv, May 28, 2026, primary, Meta authors) is the most detailed public account of zero-human merges at scale: 535K+ diffs reviewed, 331K+ landed, eligible bot diffs and some human diffs land with no human review, and RADAR diffs show 1/3 the revert rate and 1/50 the incident rate of other diffs (not causal, pre-filtered). Meta's AI code-share targets come only from leaks.

### Cited Findings
- RADAR (Risk Aware Diff Auto Review), arXiv 2605.30208, v1 May 28, 2026, v2 Jun 12, 2026; 31 authors including Peter Rigby and Nachiappan Nagappan — [arXiv](https://arxiv.org/abs/2605.30208)
- Pressure: lines per human-landed diff up 105.9% year over year, per-developer diff volume up 51%, agentic AI over 80% of that growth; share of diffs reviewed on time declined — [arXiv](https://arxiv.org/abs/2605.30208)
- Funnel: classify by authorship and source; eligibility gates; static heuristics; ML Diff Risk Score (DRS); LLM Automated Code Review (ACR, needs confidence at least 8/10 and no risk signals); deterministic validation — [arXiv](https://arxiv.org/html/2605.30208v1)
- Who lands with no human: bot diffs that pass all layers land after a delay in which a human can still reject; deterministic codemods get blanket AutoAccept; AI-generated codemods must pass DRS and ACR per diff; runbooks need a clean 60-day record (zero incidents, low revert/rejection), daily caps, not denylisted. Eligible human-authored diffs can get "RADAR Approval": "no human review is required—not even deferred"; others ship with deferred review. Exclusions: open source, SOX-scoped, diffs needing extra review, WIP/RFC, previously rejected, blocklisted files. Author must have an eligible role and an on-call rotation. DRS thresholds: P50 for allowlisted runbooks, P20 other bots, P5 default for human diffs; orgs can configure. Failures go to normal human review — [arXiv](https://arxiv.org/html/2605.30208v1)
- Outcomes: 535K+ reviewed, 331K+ landed; moving the DRS threshold from P25 to P50 raised approve rate to 60.31%; revert rate 1/3 and production incident rate 1/50 of non-RADAR diffs; median time to close down "over 330%", review wall time down 35% — [arXiv](https://arxiv.org/abs/2605.30208)
- Paper's own caveats: diffs not randomly assigned, possible confounding, "not a causal estimate"; no exact deployment dates given — [arXiv](https://arxiv.org/html/2605.30208v1)
- Zuckerberg, LlamaCon, Apr 2025 (older): aimed for AI to do about half of Meta's development within a year — [Yahoo Tech](https://tech.yahoo.com/ai/articles/mark-zuckerberg-wants-ai-half-014631495.html)
- Reported internal targets (Mar 2026, leaked documents via outlets, unconfirmed): 65% of engineers in one org writing 75%+ of committed code with AI by mid-2026 — [dev.ua](https://dev.ua/en/news/meta-zmushuie-spivrobitnykiv-vykorystovuvaty-shi-1774611791); [blockchain-council](https://www.blockchain-council.org/news/meta-ai-asking-engineers-75-percent-code-ai-tools/)

### Inferences
- The 1/3 revert and 1/50 incident ratios compare a pre-selected low-risk set to everything else, so they mostly show the risk score sorts well, not that AI review is safer than human review.
- Meta, like Anthropic, ties zero-human paths to risk scores plus a track record and caps.

### Gaps
- No primary Meta statement on share of code written by AI in 2026.
- No engineering.fb.com post found on RADAR.

## Microsoft

### Takeaway
Microsoft's internal AI reviewer covers over 90% of PRs, about 600K a month (2025, older, primary blog). Nadella's "20 to 30% of code" figure is from April 2025 (older). I found no 2026 primary figure on AI code share or any zero-human merge policy; its 2026 Copilot review for Azure Repos does not approve PRs or block merges.

### Cited Findings
- Internal AI code review assistant supports over 90% of PRs company-wide, more than 600K PRs per month, 10 to 20% median faster PR completion across 5,000 onboarded repos; learnings fed into GitHub Copilot code review. Engineering@Microsoft, about Jul 2025 (older) — [Microsoft devblogs](https://devblogs.microsoft.com/engineering-at-microsoft/enhancing-code-quality-at-scale-with-ai-powered-code-reviews/); date from [securityonline](https://securityonline.info/microsofts-ai-assistant-now-reviews-90-of-all-internal-pull-requests-powering-github-copilot/)
- Nadella, LlamaCon Apr 2025 (older): "maybe 20%, 30% of the code that is inside of our repos today and some of our projects are probably all written by software" — [SiliconANGLE](https://siliconangle.com/2025/04/29/satya-nadella-says-ai-now-writing-30-microsofts-code-warns-real-change-still-many-years-away/)
- Copilot code review for Azure Repos GA (2026): it does not approve PRs or block merges — [Azure DevOps Blog](https://devblogs.microsoft.com/devops/copilot-code-reviews-for-azure-repos-is-generally-available/)

### Inferences
- Microsoft's public line keeps AI as a commenter with humans as approvers; no sign of a tiered auto-merge like Anthropic's or Meta's.

### Gaps
- No 2026 Microsoft statement on AI code share or internal review policy found.
- Did not open the Microsoft devblog original; figures via secondary.

## Cross-lab summary of what is primary

### Takeaway
Only Anthropic (blog, Oct 2026) and Meta (paper, May 2026) publish a risk-tiered policy with zero-human merges and outcome numbers. OpenAI has a primary zero-human example for one team. Google and Microsoft publicly keep a human approver on every change.

### Cited Findings
- Primary with policy and outcomes: Anthropic — [claude.dev](https://claude.dev/blog/solving-code-review-at-anthropic); Meta — [arXiv](https://arxiv.org/abs/2605.30208)
- Primary, one team: OpenAI Harness — [OpenAI](https://openai.com/index/harness-engineering/)
- Primary, share only: Google — [blog.google](https://blog.google/innovation-and-ai/infrastructure-and-cloud/google-cloud/cloud-next-2026-sundar-pichai/)
- Executive on podcast: OpenAI Wu — [Lenny's Newsletter](https://www.lennysnewsletter.com/p/engineers-are-becoming-sorcerers)

### Inferences
- Common pattern at the two labs with detail: AI review on every change, a classifier or risk score decides who must look, sensitive paths and CI always need a person, approvals bound to a track record, rollback and flags as the backstop.
- No lab has shown causal evidence that AI review lowers reverts; all outcome numbers are before/after or pre-selected comparisons.

### Gaps
- No lab publishes the share of all merged code that had zero human approval.
