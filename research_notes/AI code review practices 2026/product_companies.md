# How product companies and engineering leaders review agent-written code (2026)

Scope: software product companies and named leaders, not AI labs. Today is 2026-11-27. "Commercial interest" means the source sells a review, merge or agent product. Items marked SNIPPET were seen only in search result summaries, not on the page itself.

## Stripe Minions: still human-reviewed? Any 2026 change?

### Takeaway
Stripe's last primary figure is from February 2026: over 1,300 minion PRs merged a week, every one reviewed by a human. I found no later Stripe post that changes the review policy or reports auto-merge.

### Cited Findings
- Part 2 (Alistair Gray, 2026-02-19): "Over 1,300 Stripe pull requests (up from 1,000 as of Part 1) merged each week are completely minion-produced, human-reviewed, but containing no human-written code." — [Stripe.dev Part 2](https://stripe.dev/blog/minions-stripes-one-shot-end-to-end-coding-agents-part-2)
- CI is capped: local lint loop, then one run of the full CI suite with autofixes; after the second push and CI run the branch goes "back to its human operator for manual scrutiny". No numbers on reverts or defects, no mention of auto-merge. — [Stripe.dev Part 2](https://stripe.dev/blog/minions-stripes-one-shot-end-to-end-coding-agents-part-2)
- Part 1 dated 2026-02-09 with "over a thousand" PRs a week. — [Stripe.dev Part 1](https://stripe.dev/blog/minions-stripes-one-shot-end-to-end-coding-agents) (dates per [Towards AI summary](https://pub.towardsai.net/stripes-ai-software-factory-how-1-300-minion-prs-get-merged-each-week-1adf9fa17cd2))
- Secondary coverage repeats that human review is a required gate. — [InfoQ, Mar 2026](https://www.infoq.com/news/2026/03/stripe-autonomous-coding-agents); [Hans India](https://assets.thehansindia.com/technology/tech-news/stripe-says-ai-now-writes-thousands-of-code-updates-weekly-but-humans-stay-in-charge-1050314)
- Commercial interest: low for review tools (Stripe sells payments, though it also pitches agent payments). — [ZenML summary](https://www.zenml.io/llmops-database/ai-powered-developer-productivity-with-minions-and-machine-to-machine-payments)

### Inferences
- Stripe is the clearest large-company example of "agents write, humans review everything". The absence of any public change in nine months suggests the policy stands, but that is absence of evidence.

### Gaps
- No Stripe figure after Feb 2026; no revert or incident data; no public example PRs (a point made by third parties).

## Dash0 AutoMerge (Nov 17 2026)

### Takeaway
Verified. Dash0 scores each PR on four weighted criteria, auto-approves above a threshold, never auto-approves protected paths, and reports 46% of merges skipping human review with bugs per merged PR down 81%. Dash0 sells AutoMerge, so this is a vendor case study on its own monorepo.

### Cited Findings
- Author Judith Redi, 2026-11-17; six weeks on Dash0's monorepo, late August to mid-October 2026. — [Dash0 blog](https://www.dash0.com/blog/moving-fast-with-ai-without-losing-control)
- Four criteria: author track record, blast radius, review evidence, change scope and hygiene. Some deterministic (authorship, reverts), others judged by an AI evaluator. Weighted to one score vs a threshold (75 in the main description); example weights from one PR about 0.31 blast radius, 0.31 review evidence, 0.21 scope, 0.20 author. Each criterion can have a floor that forces a human. Every verdict posts a written reason on the PR. — [Dash0 blog](https://www.dash0.com/blog/moving-fast-with-ai-without-losing-control)
- Who decides: agents alone for low-risk merges that pass policy and bug fixes; agents assist, humans decide for incidents and big blast radius changes; humans only for architecture, specs, taste, priorities. Protected paths are never auto-approved whatever the score; their share of PRs rose from 8% to 18% as the team learned where risk sits. — [Dash0 blog](https://www.dash0.com/blog/moving-fast-with-ai-without-losing-control)
- Rollout: weeks of dry run, auto-approve default from mid-September. 46% of merges skip human review (weeks of Sep 28 and Oct 5). — [Dash0 blog](https://www.dash0.com/blog/moving-fast-with-ai-without-losing-control)
- Policy accuracy: under 1% incorrect approvals, 33% correct approvals, 5% correct holds, 61% unnecessary holds. — [Dash0 blog](https://www.dash0.com/blog/moving-fast-with-ai-without-losing-control)
- Outcomes: merges per day +133%; PRs opened per week +117%; median wait for first review -55%, slowest 25% -60%; median time to merge -49%; bugs opened per week -56% (week 1 to 6); bugs per merged PR -81%; incidents "stable"; headcount +58% over the same period; features shipped +83%. — [Dash0 blog](https://www.dash0.com/blog/moving-fast-with-ai-without-losing-control)
- Product page and changelog for AutoMerge (Darkplane line). — [Dash0 AutoMerge](https://www.dash0.com/darkplane-automerge); [changelog](https://www.dash0.com/changelog/automerge-approves-your-pull-requests)

### Inferences
- The -81% bugs per PR is partly a denominator effect (PRs +117%) and overlaps with a bug-reminder bot launched July 15 and a 58% headcount rise. It is not a controlled result.
- "61% unnecessary holds" means the policy is conservative: most held PRs could have merged.

### Gaps
- No revert counts; incidents given only as "stable", no number.

## Shopify, Uber, Ramp, Linear, Coinbase, Airbnb (and Spotify, Duolingo, Monzo, Intercom)

### Takeaway
Most large product companies report huge agent PR shares but keep a human reviewer on agent PRs (Shopify, Ramp, Stripe, Coinbase, Monzo, Duolingo). The ones that let code merge without a human are Spotify (fleet maintenance PRs, "vast majority" auto-merged) and Intercom (19.2% of all PRs fully AI-approved). I found nothing primary for Linear, Airbnb, Datadog, Notion.

### Cited Findings
**Intercom (strongest non-vendor auto-approve case)**
- Kesha Mykhailov and Niamh Young, 2026-04-21. Over 93% of PRs in the two main codebases are agent-driven; about 60% evaluated by AI; 19.2% fully auto-approved with no human reviewer; 497 PRs went fully autonomous in the first four weeks of rollout. — [Intercom blog](https://intercom.com/blog/ai-is-approving-our-pull-requests-heres-how-we-made-it-safe)
- Rules: the review agent will not approve large, complex or broad PRs (asks to split); any engineer can ask for a human review; the shipping engineer stays accountable and must watch production; every AI-approved PR is labelled and logged. No formal risk tiers or protected paths are published. — [Intercom blog](https://intercom.com/blog/ai-is-approving-our-pull-requests-heres-how-we-made-it-safe)
- Numbers: pilot of 100+ PRs with zero reverts of AI-approved PRs; revert rate backend 0.53% AI-authored vs 5.39% human-authored, frontend 0.22% vs 2.00%; downtime from breaking changes -35% while deploys doubled; average 12 min merge to production; product changes that did cause outages were all human-approved. Auditor Schellman engaged; SOC 2, HIPAA, ISO 27001, ISO 42001, AIUC-1 cited. — [Intercom blog](https://intercom.com/blog/ai-is-approving-our-pull-requests-heres-how-we-made-it-safe)
- Rootly's CTO notes the revert comparison is by authorship and does not isolate the effect of auto-approval. — [Rootly](https://rootly.com/blog/when-should-ai-be-allowed-to-approve-a-pull-request)
- Commercial interest: Intercom sells Fin (support AI), not review tools.

**Spotify**
- Spotify Engineering, 2026-06-03: more than 2.5 million automated maintenance PRs merged, "the vast majority auto-merged with no human in the loop"; "we now have 76% more PRs to review"; "auto-merging what's safe, focusing review where it matters most". No incidents or reverts given; no exact auto-merge share. — [Spotify Engineering](https://engineering.atspotify.com/2026/6/code-with-claude-coding-is-no-longer-the-constraint)
- QCon London 2026 talk on Honk, which rewrites code across the fleet. — [InfoQ](https://www.infoq.com/news/2026/03/spotify-honk-rewrite/)
- A "77% auto-merged" figure appears only in a Medium guide; untraced. — [Medium](https://medium.com/@wasowski.jarek/spotify-honk-fleet-management-ai-coding-system-complete-guide-05cacd6a1d48)

**Shopify**
- Tobi Lütke (internal post, reproduced on careers site, dated May 2026 per search): "About one in eight pull requests merged into our codebase last week was authored by River, reviewed by us"; River opened 1,870 PRs in a week in the main monorepo. — [Shopify careers](https://www.shopify.com/careers/candidate-guide/shop-floor) (SNIPPET)
- Engineering blog: one in eight merged PRs coauthored by River; 3,536 River-coauthored PRs merged in a 30-day window. — [Shopify Engineering, Under the River](https://shopify.engineering/under-the-river) (SNIPPET)
- Date conflict: Dealroom attributes the one-in-eight line to an October 19 X post. — [Dealroom](https://dealroom.co/news/163841-river-threads-jump-to-121-804-as-shopifys-ai-agent-floods-its-slack/)

**Uber**
- Uday Kiran Medisetty (VP, Distinguished Engineer), 2026-08-27: "More than 70% of pull requests are attributed to local or cloud agents"; uReview does AI review on PRs; managed agents work "with human reviews/escalations". No auto-approve or auto-merge policy stated; no PR counts, reverts or incidents. Other numbers: 3,600+ agent skills, 30K+ skill runs a day, weekly active users 7x Feb to Aug 2026, cost per session -52% from June peak. — [Uber blog](https://www.uber.com/us/en/blog/efficient-software-factory/)
- A claim that Uber auto-approves a third of PRs via a risk classifier comes only from Port's aggregator page (Port sells developer portal tooling); not confirmed by Uber. — [Port](https://software-factories.port.io/companies/uber) (SNIPPET)

**Ramp**
- Inspect launch post, 2026-10-27: Inspect accounts for 74% of merged PRs; 99% of engineering, design and product used it in the past month. — [Ramp blog](https://ramp.com/blog/introducing-inspect) (SNIPPET); earlier ~30% (Jan 2026) per [InfoQ](https://www.infoq.com/news/2026/01/ramp-coding-agent-platform)
- Review: Ramp engineers reportedly refused a shared service account: "You do not want to knowingly create a vector for unreviewed code to go into the codebase." — [Pragmatic Engineer](https://newsletter.pragmaticengineer.com/p/why-ramp-built-inspect) (SNIPPET, quote via search summary). Ramp Labs: "no code is merged without engineer review" for its self-maintaining Sheets agent. — [Ramp Labs](https://labs.ramp.com/research/ramp-sheets-self-maintaining/) (SNIPPET)
- Figures conflict across sources (40%, ~50%, 60%, 75%, 74%), partly because "PRs started by", "PRs merged" and "code merged" differ. — [Modal](https://modal.com/blog/how-ramp-built-a-full-context-background-coding-agent-on-modal); [Tessl](https://tessl.io/blog/merge-rate-measures-whether-ai-adoption-is-real)

**Coinbase**
- Brian Armstrong (Sept 2025, older): about 40% of code from AI; reviews and human oversight "remain critical". — [CryptoSlate](https://cryptoslate.com/coinbase-ceo-reveals-40-of-the-companys-code-is-ai-generated-as-critics-label-it-red-flag/)
- 2026 Coinbase engineering pages reportedly say nearly all new code is AI-generated "and overseen by humans". — [Coinbase engineering](https://www.coinbase.com/en-au/blog/landing/engineering) (SNIPPET, page not opened)
- Q1 2026 earnings call claim (human engineers review all code before production; PRs per engineer up ~80%) and a risk-scored review framework (one AI reviewer at low risk up to several mandatory humans at high risk) come only via aggregators and Greptile (a review-tool vendor). Unverified. — [Greptile report](https://www.greptile.com/reports/ai-code-review-for-financial-services); [bankingnewsai](https://www.bankingnewsai.com/fintech/coinbase)

**Monzo**
- 2026-09-01: in-house agent "Agent Chip" authors about 10% of merged PRs and runs 1,800+ tasks a day; for work started by non-engineers "An engineer still reviews and merges that work"; Monzo is expanding PR review and safety infrastructure. Cites a Monzo blog by Fabien Deshayes and Oli Haley, not linked. — [HotMinute](https://hotminute.co.uk/2026/09/01/monzos-new-ai-agent-is-now-writing-10-of-the-banks-code/)

**Duolingo**
- AI Engineer talk (Kush Agrawal): 700+ agent test PRs, about 225,000 lines of tests, each reviewed and approved by a human; Claude and Codex review every PR and an agent resolves P0 comments before a human looks. — [BigGo summary of talk](https://finance.biggo.com/podcast/35b9996808665a3f) (secondary)

**Linear, Airbnb, Datadog, Notion**
- No primary 2026 source found on agent PR review or auto-merge. Linear appears only as a customer page for Ramp. — [Linear customers](https://linear.app/customers/ramp)

### Inferences
- The industry splits by change type, not company: bulk mechanical changes (Spotify fleet migrations) auto-merge at scale; feature code at the big names still gets a human reviewer, even at 70 to 93% agent share.
- Intercom is the clearest large non-vendor company that publishes both an auto-approve share and revert data.

### Gaps
- Shopify and Ramp primary pages were not opened in full (snippets only).
- No incident data from any of Shopify, Uber, Ramp, Coinbase.

## Experience reports: the "15%" post and similar

### Takeaway
I could not find the "We now auto-approve and merge 15% of PRs" post on daily.dev. I found several similar 2026 reports with named authors and numbers, ranging from 19% to over 60% auto-approved. Many authors sell related products.

### Cited Findings
- "15% of PRs" daily.dev post: not found in two searches. Untraced. — n/a
- Rewind (Dave North, head of technical operations, 2026-06-01): bot "Diff Vader" (a council of a dozen-plus specialist reviewers) posts APPROVE on low-risk PRs but never merges; ~40 PRs/day across 400+ repos; ~40% auto-approved (target 30 to 40%); ~99% human agreement on bot calls humans also reviewed (gate was 90%); zero reverts or incidents linked to bot-approved PRs; about $0.73 per PR. Always human: auth, authz, secrets, encryption, infrastructure, governance files (CODEOWNERS-protected policy file); locking migrations, IAM widening, tenant-boundary changes escalate to HIGH; diffs over ~10,000 lines; PRs by a non-human author need a human to click merge. Commercial interest: Rewind sells SaaS backup, not review tools. — [Rewind](https://rewind.com/blog/ai-approve-pull-requests-safely/)
- Rootly (Quentin Rousseau, CTO, 2026-11-17): policy proposed, not yet enabled. Audit of 3,661 PRs (Aug 1 to Nov 5, 2026): 90.5% approved with no human review comment; 1.1% got a human change request; 24.4% approved faster than 500 lines/hour; main repo merged PRs 356 (Oct 2025) to 2,053 (Oct 2026); approvals per person ~28 to ~70 a month. Historical check: of 19 PRs that would have qualified despite human pushback, the AI fully raised 1 issue, partly 4, missed 3 substantive issues. Two incident-linked PRs were risk:high, touched sign-in code, and were approved with no comment. Proposed rule: risk:low, score 5 on the head commit, no sensitive paths (migrations, auth, billing, CI/deploy config, dependencies), shadow mode first. Commercial interest: Rootly sells incident management with AI features. — [Rootly](https://rootly.com/blog/when-should-ai-be-allowed-to-approve-a-pull-request)
- Customer.io (Joey Bates, date not shown): 500+ AI-approved PRs over 3 months; over 60% of all PRs; zero production incidents from AI-approved PRs; median merge 3.5 h to 33 min; architecture, infrastructure, breaking and security changes go to humans; "We choose safety over approval rate." — [Customer.io](https://customer.io/learn/how-we-work/how-we-taught-ai-to-approve-pull-requests)
- Ona (Benjamin Stark, 2026-04-09; Ona formerly Gitpod, sells agent tooling, page says "Part of OpenAI"): low-risk = under 1,000 lines, no protobuf, migrations, infra/CI, auth, or audit logging changes; classified by automation, not by authors; "A human always merges." 4 weeks before vs after Mar 13 2026: median first approval 2h49m to 3.8 min; PRs merged 1,316 to 4,149; deploys/week 329 to 1,037. — [Ona](https://ona.com/stories/auto-approving-low-risk-prs)
- Vercel: "58% of PRs in our largest monorepo merge without human review"; LOW-risk PRs auto-approved by Vercel Agent; median merge 0.5 h for PRs that skipped review; a rollback the classifier flagged still got through because a human approved it. Commercial interest: Vercel sells Vercel Agent. — [Vercel](https://vercel.com/blog/58-percent-of-prs-in-our-largest-monorepo-merge-without-human-review) (SNIPPET; page returned 404 when fetched)
- Cortex: AI as first reviewer on every PR, 769 PRs/month, per-PR human review ~0% ("human-on-the-loop"). — [dev.to, Ryan Tsuji](https://dev.to/ryantsuji/human-on-the-loop-ai-reviewing-ai-prs-at-cortex-769-prsmonth-while-raising-the-quality-bar-4lh5) (SNIPPET)

### Inferences
- A common recipe across Dash0, Rewind, Rootly, Ona, Customer.io: a risk grade, a hard list of protected paths (auth, migrations, infra/CI, billing, secrets), a size cap, shadow or dry-run first, and a human escape hatch. Several still keep a human clicking merge (Rewind, Ona), so "auto-approve" is not always "auto-merge".
- Rootly's audit is the most useful counterweight: humans were already rubber-stamping (90.5% no comment), so the real comparison is AI review vs thin human review.

### Gaps
- The daily.dev 15% post. Vercel page content (404). Cortex details.

## Leader claims: Theo Browne and others

### Takeaway
The "27 of 32 AI PRs merged without human review" claim traces to Theo Browne's own t3.gg livestream, known only through BigGo summaries dated Oct 2026. It is self-reported, on his own projects, and he co-founded T3 Code, an agent tool.

### Cited Findings
- BigGo summary (published 2026-10-15) of a 337-minute t3.gg stream: over a recent weeks-long stretch, 27 of 32 PRs merged without him opening them; "Full send" skill merges when proof covers every change, checks are green and no human requests changes; review loop capped at 3 rounds (5 for security or data-loss risk). Episode URL and date not given. — [BigGo](https://finance.biggo.com/news/edd2a2fc77a07445); [BigGo podcast page](https://finance.biggo.com/podcast/8e41e2f0b5a7a374)
- Earlier episode: about 150 autonomous PRs with 2 minor regressions. — [BigGo](https://finance.biggo.com/news/9cd56007f9f6cd22)
- Another summary: T3 Code went from 2 to 400 merged PRs a day with three engineers. — [BigGo](https://finance.biggo.com/news/8152715d604b4e26)
- Commercial interest: Browne co-founded T3 Code (open source coding tool, ~550K users per the summary) and runs a sponsored YouTube channel. BigGo pages are AI-illustrated summaries with an editorial-team byline. — [BigGo](https://finance.biggo.com/news/edd2a2fc77a07445)

### Inferences
- Treat as an anecdote from a small team on its own product, not a policy at a regulated or large company.

### Gaps
- Primary video not located; "84% right" figure in one summary does not match 27/32 (84.4% does match, so it may be the same number restated). No other named startup CTO posts on X/LinkedIn found in this pass beyond Rootly and Rewind above.

## Regulated industries: does every change still need a human?

### Takeaway
Yes, in practice and in supervisory expectation. Banks and fintechs in this sample (Monzo, Coinbase, Ramp, Stripe) report a human reviewing agent code, and New York DFS (May 2026) asked for human oversight of AI-generated code before production. None of these is a binding rule specific to AI code.

### Cited Findings
- NYDFS industry letters, 2026-05-21 (Frontier AI advisory): asks for "testing, validation, and human oversight for AI-generated code before deployment in production environments", particularly where not already in place; no new legal requirements. — [Willkie](https://www.willkie.com/publications/2026/05/nydfs-issues-two-industry-letters-addressing--heightened-cybersecurity-risks-from-frontier-ai-models); [Davis Wright Tremaine](https://www.dwt.com/blogs/privacy--security-law-blog/2026/05/nydfs-frontier-ai-cyber-risk-guidance); [Mayer Brown](https://www.mayerbrown.com/en/insights/publications/2026/05/nydfs-issues-two-industry-letters-on-responding-to-a-heightened-cybersecurity-threat-environment-including-frontier-ai-models)
- OCC examiner framework (Nov 4 2026) reportedly says a person who only clicks "approve" is not real oversight. — [PYMNTS](https://www.pymnts.com/news/artificial-intelligence/2026/occ-gives-bank-examiners-new-playbook-reviewing-ai/) (SNIPPET)
- FSB Oct 2026 final report, Sound Practice 10: extra human oversight for highly autonomous agents, names AI code defects as a risk. — [bankingnewsai](https://www.bankingnewsai.com/agentic-banking/regulation) (aggregator, unverified)
- Change management sits under SOC 2 Trust Services Criteria CC8.1 (cited by Rootly as the audit lens). — [Rootly](https://rootly.com/blog/when-should-ai-be-allowed-to-approve-a-pull-request)
- Counterpoint: Intercom (SOC 2, HIPAA, ISO 27001/42001) runs 19.2% fully AI-approved PRs after engaging auditor Schellman, so certification does not by itself forbid AI approval. — [Intercom](https://intercom.com/blog/ai-is-approving-our-pull-requests-heres-how-we-made-it-safe)
- Monzo: "An engineer still reviews and merges that work." — [HotMinute](https://hotminute.co.uk/2026/09/01/monzos-new-ai-agent-is-now-writing-10-of-the-banks-code/)

### Inferences
- The reason given is accountability and change-management audit, not a belief that AI review is worse. Regulators also stress that the human must be able to reject or stop, which argues against rubber-stamp review too.

### Gaps
- No primary NYDFS, OCC or FSB text opened. No health-sector company statement found. Coinbase's risk-tiered framework unverified.
