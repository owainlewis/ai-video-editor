# AI developer-tool vendors: internal review practice and what their products allow (2026)

Research date: 2026-11-27. About 16 searches and fetches. "Primary" means the company's own blog, changelog, docs or a founder's own post. "Secondary" means a third-party blog or aggregator. Every vendor here sells AI coding or AI review, so each has a commercial interest in saying less human review is safe.

## Amp (Sourcegraph / ampcode.com): internal practice and statements

### Takeaway
Amp (about 20 people) pushes straight to main with no PRs and no required human review. Its controls are restricted push access, signed commits, CI that blocks main on failure, and an audit trail from commit to deploy. Its auditors accepted this for SOC 2. Thorsten Ball's framing is that review is scaled to risk, not removed: deep review on load-bearing code, risky changes behind feature flags, and agents prove their own work first.

### Cited Findings
- "That's not SOC 2 compliant", Aug 13 2026, by Will Dollman (primary). Amp has used no pull requests since its first commit. Engineers push directly to `main`. About 20 people, mostly engineers. — [Amp](https://ampcode.com/notes/thats-not-soc-2-compliant)
- Same post: push access restricted by business function (in practice nearly all engineers). GitHub enforces verified (signed) commits on main. CI runs tests, infra and security checks, and failures block main. Commits link to the Amp threads that produced them. CI/CD records commit to deploy. No second human looks at diffs. — [Amp](https://ampcode.com/notes/thats-not-soc-2-compliant)
- Same post: Amp asked its auditors whether PRs were required, and they said no. The Trust Services Criteria require changes to be authorized, tested, approved and recorded, and do not mention git or PRs. Key line: "SOC 2 doesn't require pull requests. It requires that you think about your risks." The post says a 2,000-person company should not let everyone push to main. — [Amp](https://ampcode.com/notes/thats-not-soc-2-compliant)
- "Liberating Code Review", Feb 4 2026 (primary, no author named). The review agent is split out from the UI: `amp review` in the CLI, or ask for a review in any thread. Its output can feed the main agent to fix issues. Custom checks live in `.agents/checks/`, and the `code_review` tool starts a separate agent per check. No statement on whether humans should review. No numbers. — [Amp](https://ampcode.com/news/liberating-code-review)
- "Review" post (primary, date not confirmed in this research): a VS Code panel for reviewing agent-written code. It says the bottleneck has moved from writing code to reviewing it. — [Amp](https://ampcode.com/news/review); described by [Tessl](https://tessl.io/blog/amp-adds-agentic-code-review-to-its-coding-agent-toolkit) and [HackerNoon](https://hackernoon.com/amps-code-review-agent-tries-to-cut-the-low-signal-noise) (secondary, Jan 2026)
- Thorsten Ball, "How Thorsten Ball Uses Amp", Time Capsule 6, Oct 13 2026 (primary; a talk he gave at a large bank). No PRs, because asking people to stamp changes is a waste. Push to main, because bugs are fixed faster, they dogfood, they use feature flags, and agents watch what happens after a ship. He reviews load-bearing code deeply and tolerates more error at the edges ("a CSS error is not the same as a broken database migration"). Agents must prove their work (demo videos, test matrices, logs) before review. Risky changes ship behind flags to a small group. No deploy counts given. — [Amp](https://ampcode.com/time-capsules/6); talk summary [gist](https://gist.github.com/vivekhaldar/fa48924260891d8ed752e150077e500b) (secondary)
- Thorsten Ball on X (primary, 2026; exact date not checked): "No pull requests, no code review. We push to main." Agents read production logs, watch deploys, grant feature flags, and check their own work end to end. — [X](https://x.com/thorstenball/status/2110035978685747457). A follow-up says a team can now ship with "no code reviews, no PRs, without yoloing to main." — [X](https://x.com/thorstenball/status/2111484962444841395)
- Quinn Slack (CEO) on Latent Space, "Amp: The Emperor Has No Clothes". The show notes say Amp ships about 15 times a day with no code reviews. The episode date is unclear: one listing says Sep 25, but page metadata suggests late 2025. — [Latent Space](https://latent.space/p/amp-the-emperor-has-no-clothes/); [YouTube](https://www.youtube.com/watch?v=b4rOVZWLW6E)
- Secondary: a Sulat piece (Nov 27 2026) reports Slack saying there is no mandatory review by another human, and that in July 2026 he said it is very rare that he ships without reviewing the code himself. I did not trace this to a primary source. — [Sulat](https://news.sulat.com/2026/11/27/thorsten-ball-agent-habits/)

### Inferences
- Amp's position is "no mandatory second-human gate", not "no review". The author (or their agent) still reviews, and depth is set by risk. A summary of "Amp doesn't review code" would overstate it.
- Amp sells the agent and its review agent, so "humans don't need to stamp PRs" fits its commercial interest. The SOC 2 post is still checkable: it describes concrete controls, and the scale limit is stated by Amp itself (20 people, not 2,000).

### Gaps
- "El code review no protege tu producto" (Sep 2026): no search result for this exact title. I could not confirm the speaker, venue or content. Do not cite it until it is found.
- The exact date of the "Review" post and of the two Thorsten Ball X posts was not checked.
- No primary number for deploys per day beyond the Latent Space show notes (about 15 a day, date unclear).

## Cursor (Anysphere, Bugbot): internal practice, Bugbot numbers, agents merging

### Takeaway
Cursor says 35% of the PRs it merges internally are opened by autonomous cloud agents (Feb 2026). It does not say those PRs skip human review. Cursor reports that Bugbot's resolution rate (flagged bugs fixed by merge, as judged by an LLM) rose from 52% at launch to about 80% by May 2026. All of these numbers are Cursor's own.

### Cited Findings
- Michael Truell (CEO), "The Third Era" (Feb 2026): "Thirty-five percent of the PRs we merge internally at Cursor are now created by agents operating autonomously in cloud VMs." He says the human role is defining the problem and setting review criteria. Primary post not fetched here; the quote is as reported. — [OfficeChai](https://officechai.com/ai/35-of-merged-prs-at-cursor-now-created-by-autonomous-agents-says-ceo-michael-truell/) (secondary); [Truell on X](https://x.com/mntruell/status/2026736314272591924) (primary link)
- An X post claiming "30% of PRs shipped end to end by an agent" (from a keynote) is unsourced and conflicts with the 35% figure. — [X, zostaff](https://x.com/zostaff/status/2058596082419204254) (secondary, weak)
- Secondary report (Jun 29 2026) on Cursor's Developer Habits Report: AI-generated changes committed without manual review rose from 7% at the start of 2026 to 38.5% by May. This is about Cursor's users in general, not Cursor's own team. I did not fetch the primary report. — [WebAndITNews](https://www.webanditnews.com/2026/06/29/ai-coding-agents-win-more-trust-as-human-reviews-fade/)
- Bugbot resolution rate over time (Cursor's own figures): 52% at the July 2025 launch; over 70% across 40 experiments (Jan 2026, "Building a better Bugbot"); 76% (Autofix post); 78% (Apr 8 2026 changelog, measured on public repos); about 80% at default effort and 35% more bugs found at high effort with the rate held at 80% (May 2026). — [Building a better Bugbot](https://cursor.com/blog/building-bugbot); [Autofix](https://cursor.com/blog/bugbot-autofix); [Apr 2026 changelog](https://cursor.com/changelog/04-08-26); [May 2026 update](https://cursor.com/blog/may-2026-bugbot-changes); [learned rules](https://cursor.com/blog/bugbot-learning)
- Secondary: 0.7 bugs per run at default and 0.95 at high, plus a June 2026 update (3x faster, 22% cheaper, 10% more bugs per review). Not checked against the primary posts. — [hitchhikers-guide notes](https://github.com/steveash/hitchhikers-guide-to-ai-native-engineering/blob/main/source-notes/blog-cursor-bugbot-updates-june-2026.md); [aihola](https://aihola.com/article/cursor-bugbot-improvements-2026)
- Customer: PlanetScale reports about 80% of Bugbot comments addressed before merge, across more than 2,000 PRs a month (a Cursor-hosted case study). — [Cursor/PlanetScale](https://prod.cursor.com/blog/planetscale)
- Independent check (secondary): developers acted on 72.5% of Bugbot comments, against 67% to 79% for the top four tools. — [cubic](https://www.cubic.dev/blog/cursor-bugbot-review) (cubic sells a competing reviewer)

### Inferences
- "Resolution rate" is a vendor-defined metric judged by an LLM. It shows that flagged issues get fixed. It does not show that bugs were real, or that nothing was missed.

### Gaps
- No 2026 Cursor statement found on letting agents merge their own PRs, or on whether Cursor's own agent PRs need a human approval.
- The primary Developer Habits Report was not fetched.

## GitHub: can a Copilot approval satisfy required reviews?

### Takeaway
Yes, since 2026. Copilot code review approvals entered public preview on Sep 1 2026 and became generally available on Oct 28 2026. The setting is off by default. When an admin turns it on, Copilot's formal approval counts toward the repository's required approvals, limited to allowed file paths and dismissed on a new push. GitHub's changelog gives no recommendation on keeping a human reviewer.

### Cited Findings
- Sep 1 2026 changelog (primary): every Copilot review now carries an approval assessment, which "alone does not count toward merge requirements." "By default, Copilot will not approve pull requests." When enabled, Copilot submits a formal approval that counts toward required approvals. Enterprise admins can keep it off or let orgs decide. Org admins can enable it org-wide, per repo, or delegate. Repo admins choose which file paths Copilot may approve. New commits dismiss the approval, as with a human's. Plans: Pro, Pro+, Max, Business, Enterprise. Public preview. — [GitHub Changelog](https://github.blog/changelog/2026-09-01-copilot-code-review-can-now-approve-pull-requests/)
- Secondary detail: the approval counts only when every changed file matches an allowed path glob, with up to 15 globs. — reported by the search summary of the changelog; also [datastudios](https://www.datastudios.org/post/github-copilot-code-review-max-multi-agent-reviews-approvals-generally-available)
- Oct 28 2026 changelog (primary): approvals are generally available. "That approval counts toward your repository's required approvals." Off by default. Path limits. Dismissed on new commits. The approval "behaves like a human reviewer's approval." Also adds a Max review effort (public preview): several review agents on models from different providers, plus an aggregation agent, positioned for higher-risk changes. Admins can cap the effort level. — [GitHub Changelog](https://github.blog/changelog/2026-10-28-copilot-code-review-merge-with-confidence-with-max-and-approvals/)
- Neither changelog says whether a Copilot approval counts as a code owner review, satisfies "approval of the most recent reviewable push", or triggers auto-merge. A mid-September analysis said the docs did not answer these. — [DEV, pwd9000](https://dev.to/pwd9000/copilot-can-now-approve-pull-requests-should-it-count-toward-your-branch-protection-2b78); [stepto.net](https://stepto.net/blog/copilot-pull-request-approval-separation-of-duties-ai-code-review-2026) (secondary)
- Before this change, Copilot reviews were always "Comment" reviews and could not count toward or block required approvals. — [ClawdBytes, Aug 26 2026](https://clawdbytes.com/article/2026-08-26-copilots-code-review-cannot-block-your-merge-it-says-so-in-the-docs) (secondary)
- GitHub docs for Copilot code review: [docs](https://docs.github.com/copilot/using-github-copilot/code-review/using-copilot-code-review). One source says the docs lagged the GA changelog. — [datastudios](https://www.datastudios.org/post/github-copilot-code-review-max-multi-agent-reviews-approvals-generally-available)

### Inferences
- This is the biggest product shift in the set. On GitHub, an AI approval can now formally satisfy a required-review rule, but only if an admin opts in, and the path globs let a team approve low-risk paths (docs, tests, CSS) by AI while keeping human review elsewhere. That matches the risk-tier idea Amp describes. GitHub sells Copilot, so it benefits from approvals being turned on.

### Gaps
- Code owners, "most recent push" approval, auto-merge, and rulesets for Copilot-authored PRs (for example, whether the person who asked the Copilot coding agent to open a PR can approve it) were not confirmed from 2026 primary docs.
- GitHub's own internal practice (does GitHub let Copilot approvals count on its own repos?) was not found.

## Graphite, CodeRabbit, Greptile: positions on human review

### Takeaway
They split. Greptile predicts much company code will be auto-approved by a review agent and argues humans stamping machine-checked code is theatre. Graphite and CodeRabbit position their AI as a co-reviewer that runs before a human, who still approves and merges. All three sell AI review.

### Cited Findings
- Greptile, "There is an AI Code Review Bubble", Daksh Gupta (CEO), Jan 24 2026 (primary): predicts "a large percentage of code at companies will be auto-approved by the code review agent." Says the reviewer must be separate from the code writer (Greptile has never shipped code generation). Compares a human supervising machine-checked code to a driver sitting silently in a self-driving car. Says Greptile has no review UI and is a background "pipes" product. Claims two of the Mag 7 as enterprise users. No accuracy numbers beyond saying its benchmarks are strong. — [Greptile](https://www.greptile.com/blog/ai-code-review-bubble)
- Greptile's own July 2025 benchmark (older): 82% of bugs caught versus CodeRabbit's 44%, with 11 false positives against CodeRabbit's 2 (as reported). — [Pickuma](https://pickuma.com/for-dev/ai-code-review-tools-coderabbit-greptile-diamond-2026/) (secondary)
- Graphite guide (primary, undated): AI should "support, not replace, human reviewers; maintain oversight and ownership." Graphite Agent / Diamond is presented as complementing human review. — [Graphite](https://graphite.com/guides/ai-review-ai-generated-code-guide)
- CodeRabbit guide (primary, undated): required checks and human approvals govern merge. Accountability stays with the human, and the agent cleans the diff before the human reviewer arrives. — [CodeRabbit](https://www.coderabbit.ai/guides/agentic-code-review); see also [CodeRabbit blog](https://www.coderabbit.ai/blog/how-i-learned-to-stop-worrying-and-trust-agentic-code)
- A CodeRabbit post cites a LeadDev survey: 26% of developers are very confident they understand an AI-generated PR as well as human-written code. Not traced to LeadDev. — via search summary of [CodeRabbit](https://www.coderabbit.ai/blog/how-i-learned-to-stop-worrying-and-trust-agentic-code)
- Secondary: CodeRabbit topped Martian's 2026 benchmark at 51.2% F1. Not traced to Martian. — [NisAI](https://nisai.dev/guides/ai-code-review-tools-2026/) and similar comparison blogs

### Inferences
- Greptile's view helps it whether or not humans stay: if AI approval becomes the gate, an independent reviewer becomes a must-have. Graphite and CodeRabbit sell into teams with human review workflows (stacked PRs, PR comments), so "AI before the human" protects their seat.

### Gaps
- Dates for the Graphite and CodeRabbit guides were not confirmed. No 2026 data from any of the three on their own internal practice (do they require a human approval on their own repos?).
- Benchmark numbers conflict across sources and are mostly vendor-run.

## Factory and Cognition (Devin, Windsurf): autonomous merge

### Takeaway
No primary 2026 data was found on either company's internal review practice or on customers merging without a human. Devin's merge-rate figures mean PRs that human reviewers merged, so a human is still in the loop.

### Cited Findings
- Cognition's 2025 review (older) put Devin's PR merge rate at about 67%, up from about 34%. A merge here is a human reviewer merging without major rework. — reported by [agentmarketcap](https://agentmarketcap.ai/blog/2026/04/07/devin-67-percent-pr-merge-rate-autonomous-coding-agent-performance) (secondary)
- Customer example: Gumroad, 1,583 merged Devin PRs, about ten a day, 85% merge rate (as reported; primary not traced). — [agentmarketcap](https://agentmarketcap-1.onbex.co/blog/2026/07/13/cognition-devin-67-percent-pr-merge-rate-vendor-production-metric) (secondary)
- Independent: an arXiv study of 33,596 agent-authored PRs across five agents found 71.5% merged, 21.6% closed, 6.9% open. Codex 82.6%, Devin 53.8%, Copilot 43.0%. — [arXiv 2602.19441](https://arxiv.org/pdf/2602.19441)
- Factory: no disclosed merge rate. One third-party tracker measured a 42.9% merge rate for Factory Droid PRs on public GitHub over eight weeks (Oct 2026). — [the-ai-future](https://the-ai-future.com/reviews/factory-ai) (secondary, weak)

### Gaps
- No Cognition or Factory primary statement on whether agents may merge, on risk tiers, or on their own engineering review rules. Windsurf review practice not found.

## Vercel (v0, Vercel Agent) and Replit

### Takeaway
Vercel's agent reviews PRs and proposes fixes, and its docs leave the merge to the human. No 2026 statement on Vercel's internal practice was found. Nothing was found for Replit.

### Cited Findings
- Vercel Agent Code Review runs on PR open and on new commits, posts findings and patches, and validates suggested fixes in a sandbox against the repo's builds, tests and linters. It is read-only by default, and the docs say you review the PR and merge when ready. — [Vercel docs](https://vercel.com/docs/agent); [Vercel KB](https://vercel.com/kb/guide/vercel-agent-code-review); [changelog](https://vercel.com/changelog/on-demand-vercel-agent-code-reviews)
- Vercel Security Review (beta) scans every push, not only PRs, and the agent can open fix PRs. Vercel says it is coming to CLI and v0 deployments. — [Vercel blog](https://vercel.com/blog/vercel-security-review)
- v0 with Git integration works on a branch per chat and goes through a PR, not straight to main. — [humai](https://www.humai.blog/v0-dev-review-vercels-ai-that-builds-beautiful-uis-in-seconds/) (secondary)

### Gaps
- Vercel internal review practice in 2026: not found.
- Replit (Agent, internal practice, merge policy): one search, no results. Not covered.
