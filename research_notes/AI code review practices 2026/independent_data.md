# Independent 2026 data on AI-written code and reduced human review

Scope note: researched 2026-11-27. Nearly every 2026 paper below studies code written in 2025. The main dataset, AIDev, has a cutoff of 1 August 2025. The latest data window I found ends November 2025. I found no independent study of code written in 2026. Numbers that came only from abstracts or search summaries are marked. Most papers are arXiv preprints; peer-review status is noted where the page stated it.

## 1. 2026 papers on agent-authored PRs: merge rates, follow-up fixes, defects, reverts

### Takeaway
Agent PRs (2025 code) merge less often than human PRs in most cuts (about 65 to 77% against about 83 to 85%), with wide spread by agent. Merged agent PRs need follow-up fixes more often than human ones (verified-fix odds ratio 1.62), but the absolute rates are small (3.7% against 2.3% within 30 days). One study finds bug-inducing rates "comparable or lower". None measures reverts or production incidents directly.

### Cited Findings

**The AIDev dataset (the base for most studies)**
- Li, Zhang, Hassan (Queen's University). 932,791 agent-authored PRs from five agents (OpenAI Codex, Devin, GitHub Copilot, Cursor, Claude Code), 116,211 repos, 72,189 developers. Cutoff 1 August 2025. Curated subset: 33,596 PRs from 2,807 repos with over 100 stars, with reviews, comments and commits. arXiv submitted 9 Feb 2026. — [AIDev, arXiv 2602.09185](https://arxiv.org/html/2602.09185v1)
- One study using the popular subset gives its own analysis window as May to July 2025 (25,264 agentic PRs). I did not find a stated collection start date. — [search summary of AIDev papers](https://arxiv.org/html/2602.09185v1)

**"Who Finishes the Job?" (arXiv 2609.26847), the strongest defect-proxy study**
- Who: Wannita Takerngsaksiri, Nhat Duong (Applied AI Initiatives, Deakin University, Australia), Scott Barnett. v1 22 Sep 2026, v2 24 Sep 2026. Manuscript formatted for Empirical Software Engineering. — [arXiv abs](https://arxiv.org/abs/2609.26847); [HTML](https://arxiv.org/html/2609.26847v1)
- Funding: Australian Composites Manufacturing CRC, Grant HPN003 ("ForgeX.ai, AI factory management, Phase 1"). Not a coding-tool vendor, but an industry research grant on AI factories. — [HTML](https://arxiv.org/html/2609.26847v1)
- Data window: 6,774 merged agent PRs in 891 AIDev-pop repos (500+ stars), merged 24 Dec 2024 to 30 Jul 2025. Human baseline: 5,044 merged PRs from the same repos, 1 Jan to 28 Jun 2025. Shared cutoff 28 Jun 2025. Fix window 30 days after merge. — [HTML](https://arxiv.org/html/2609.26847v1)
- Method: link each merge to candidate fix PRs by file overlap within 30 days. Human annotators and an LLM judge verify them (judge vs human kappa 0.78, human vs human 0.77; direct-fix precision 90%). — [HTML](https://arxiv.org/html/2609.26847v1)
- Shared window: candidate fix 20.9% agent vs 14.7% human; verified fix 3.68% agent vs 2.34% human. Within-repo odds ratios (218 strata): 1.41 candidate, 1.62 verified (95% CI 1.10 to 2.39). — [HTML](https://arxiv.org/html/2609.26847v1)
- Full agent window: candidate 22.9%, verified 4.5% (precision-adjusted 4.1%). By day 30, verified cumulative incidence 4.5% agent vs 2.6% human; half of it lands in the first week. — [HTML](https://arxiv.org/html/2609.26847v1)
- Per agent, verified fix rate: Codex 5.5%, Cursor 5.2%, Devin 3.7%, Copilot 3.5%, Claude Code 3.2% (n=63, small). — [HTML](https://arxiv.org/html/2609.26847v1)
- Who fixes: 69.6% of verified fixes to agent merges come from the same agent, 27.4% from humans, 3.0% from other agents (n=263). Human merges: 89.1% fixed by humans (n=110). — [HTML](https://arxiv.org/html/2609.26847v1)
- Merge-time signal: within repos, ten times more commits on a PR raises the odds of a verified fix 6.1 times. — [HTML](https://arxiv.org/html/2609.26847v1)
- Limitations (authors): verified rates are floors (file-overlap linking misses cross-file and slower fixes); Codex does not sign commits; unmarked agent PRs may sit in the human group; popular repos and five agents only. — [HTML](https://arxiv.org/html/2609.26847v1)

**"How Do AI Coding Agents Contribute to Software Development?" (arXiv 2607.21832)**
- Who: Iren Mazloomzadeh, Mohammad Mehdi Morovati, Foutse Khomh (Polytechnique Montreal). Posted 23 Jul 2026; venue listed as POMACS. Funding not found in the part I read. — [arXiv abs](https://arxiv.org/abs/2607.21832); [HTML](https://arxiv.org/html/2607.21832v1)
- Data window: AIDev (Hugging Face update of 10 Aug 2025) plus the GitHub API, PRs to 20 Nov 2025. Agent start dates: Devin Nov 2024, Copilot and Cursor Jan 2025, Claude Code Feb 2025, Codex May 2025. Python repos with over 100 stars. — [HTML](https://arxiv.org/html/2607.21832v1)
- Sample: 489 repos, 220,612 closed PRs, 9,428 agentic PRs (7,293 merged, 2,135 rejected). Codex 6,057; Devin 1,355; Copilot 1,259; Cursor 541; Claude Code 219. — [HTML](https://arxiv.org/html/2607.21832v1)
- Human merge rate by quarter: 0.850, 0.840, 0.856, 0.853. Model-adjusted agent merge probability by agent: Claude 84.3%, Codex 73.5%, Cursor 63.9%, Copilot 59.6%, Devin 43.0%. Adjusted agent rate by quarter 65.4%, 63.7%, 68.2%, 67.7%, no significant change over time. — [HTML](https://arxiv.org/html/2607.21832v1)
- A secondary write-up summarises the result as "agent pull requests merge at 65%, humans at 85%". — [Robert Stowe](https://robertstowe.com/agent-pull-requests-merge-at-65-humans-at-85/)
- Defects: the paper says agentic PRs show "comparable or lower defect proneness" than human PRs on bug-inducing commits, mostly not significant. The full numbers sat in a part of the paper I could not read. — [HTML](https://arxiv.org/html/2607.21832v1)
- Task types: documentation is the largest category; CI, dependency, docs and typo PRs merge at 0.80 or more; LLM integration, model evaluation and function implementation merge lower. — [HTML](https://arxiv.org/html/2607.21832v1)

**Task-stratified acceptance (arXiv 2602.08915, MSR 2026 Mining Challenge)**
- Who: Giovanni Pinna, Jingzhi Gong, David Williams, Federica Sarro. v1 9 Feb 2026, v2 7 May 2026. — [arXiv abs](https://arxiv.org/abs/2602.08915)
- 7,156 AIDev PRs, five agents, nine task types. Documentation 82.1% accepted vs new features 66.1%. Codex 59.6% to 88.6% across categories. Claude Code leads docs (92.3%) and features (72.6%); Cursor leads fixes (80.4%). Devin is the only agent with a steady rise (+0.77% per week over 32 weeks). No human baseline in the abstract. Data window: AIDev, so 2025. — [arXiv abs](https://arxiv.org/abs/2602.08915)

**Other AIDev merge-rate figures (from search summaries, not checked in full)**
- AIDev-pop subset: agentic PRs merged 76.80% vs human 82.82%. — [arXiv 2601.17627](https://arxiv.org/pdf/2601.17627)
- In 19,450 AIDev PRs, agent-only PRs merged 45.20% vs 68.37% for human-only PRs; code review agents without human oversight are linked with low-signal feedback and more abandonment. — [arXiv 2604.03196](https://arxiv.org/pdf/2604.03196)
- 40,214 AIDev PRs: who submits the PR dominates merge outcomes for both groups. — [arXiv 2601.18749](https://arxiv.org/abs/2601.18749)
- PRs with a human co-author trailer merged 53.8% vs 79.8% for fully autonomous ones; authors argue this is confounding, not proof human input hurts. — [arXiv 2606.22711](https://arxiv.org/html/2606.22711v1)
- Another study found Claude and Codex PRs merged at higher rates than human PRs, Copilot and Devin lower. — [arXiv 2604.00917](https://arxiv.org/html/2604.00917)
- Failed agent PRs: "Where Do AI Coding Agents Fail?" (MSR 2026). — [arXiv 2601.15195](https://arxiv.org/html/2601.15195v1)

**Security in agentic PRs (arXiv 2601.00477)**
- Who: Mohammed Latif Siddiq, Xinye Zhao, Vinicius Carvalho Lopes, Beatrice Casey, Joanna C. S. Santos. v1 1 Jan 2026, v2 3 Sep 2026; minor revision at Information and Software Technology. — [arXiv abs](https://arxiv.org/abs/2601.00477)
- Data: AIDev curated set (33,000+ PRs, 2025). Keyword filter plus manual check: 1,293 security-related PRs, about 4% of agent activity. Mostly hardening (tests, docs, config, error handling), not narrow vulnerability fixes. They merge less often and wait longer for review. Rejection tracks PR complexity and verbosity more than security topic. Exact merge figures not in the abstract. — [arXiv abs](https://arxiv.org/abs/2601.00477)

**Maintenance and security weaknesses over time (arXiv 2607.09902)**
- Who: Chunqiu Steven Xia, Courtney Miller. 10 Jul 2026. Affiliations and data window not on the abstract page. — [arXiv abs](https://arxiv.org/abs/2607.09902)
- 182 repos, each commit tracked to its later changes. Overall maintenance rates are similar for agent and human code, but agent code needs significantly more corrective maintenance and adds more security weaknesses and dependency vulnerabilities (no figures in the abstract). — [arXiv abs](https://arxiv.org/abs/2607.09902)
- Related: agent code shows relatively more corrective (bug-fix) changes than human code. — [arXiv 2601.16809](https://arxiv.org/html/2601.16809)

### Inferences
- The "agents are much weaker in 2025" caveat applies to all of these. Every window ends between June and November 2025, before the 2026 model generation. Claude Code, the leading agent in 2026 surveys, is a small share of AIDev (219 of 9,428 in 2607.21832; n=63 verified-fix sample in 2609.26847).
- The fix gap is real but small in absolute terms: about 1.3 to 1.9 extra verified fixes per 100 merged PRs. The authors treat verified rates as floors.
- Merge rate is a weak quality signal: agent PRs skew to docs, CI and dependency work, which merge easily. Task mix and submitter confound the raw gap (2601.18749, 2606.22711).

### Gaps
- No independent study I found measures reverts or production incidents for agent PRs.
- No study I found uses code written in 2026.
- The full defect numbers for 2607.21832 and the data window for 2607.09902 were not in the parts I could read.

## 2. AI review vs human review effectiveness

### Takeaway
On real projects (2022 to Nov 2025), AI review suggestions are adopted far less than human ones (16.6% vs 56.5%), and many unadopted ones are wrong. Field data on CodeRabbit shows 56.3% of its reviews rejected. Faster reviews with AI agents did not bring better review quality. I found no 2026 head-to-head of bugs caught (recall) on the same code.

### Cited Findings
- **Human-AI Synergy in Agentic Code Review (arXiv 2603.15911).** Suzhen Zhong, Shayan Noei, Ying Zou, Bram Adams (Queen's University). v1 16 Mar 2026, v3 30 Oct 2026. Data: 278,790 inline review conversations from 300 GitHub projects (100+ stars), closed PRs from 2022 to Nov 2025; 16 AI review bots (named: Claude Code, CodeRabbit, Devin, GitHub Copilot, Gemini Code Assist), counted only after their agentic launch dates. — [HTML](https://arxiv.org/html/2603.15911v1); [abs](https://arxiv.org/abs/2603.15911)
  - Adoption: AI suggestions 16.6% (of 88,011) vs human 56.5% (of 25,673). — [HTML](https://arxiv.org/html/2603.15911v1)
  - Of unadopted AI suggestions, 28.7% were incorrect and 24.0% were handled by a different fix (52.7% together). — [HTML](https://arxiv.org/html/2603.15911v1)
  - Adopted AI suggestions raise complexity and size more than human ones (e.g. modified cyclomatic complexity +0.086 vs +0.009; statements +0.216 vs +0.108). — [HTML](https://arxiv.org/html/2603.15911v1)
  - Humans run 11.8% more review rounds on AI-written code than on human code. Humans give more feedback on understanding, testing and knowledge transfer. — [abs](https://arxiv.org/abs/2603.15911)
  - Limitations: bot detection by release dates; humans may have used LLMs to draft comments; file-level metrics only; security not assessed; public repos only. — [HTML](https://arxiv.org/html/2603.15911v1)
- **From Human-Centric to Agentic Code Review (arXiv 2607.13196).** Same Queen's group. 14 Jul 2026. 1.02 million reviewed PRs, 207 projects; data window not on the abstract page. Agent-involved review is linked with faster decisions, but "these efficiency gains do not translate into better review quality". No effect sizes in the abstract. — [arXiv abs](https://arxiv.org/abs/2607.13196)
- **Is Agentic Code Review Helpful? CodeRabbit in the wild (arXiv 2607.03316).** Hong Yi Lin, Mingzhao Liang, Patanamon Thongtanunam, Kla Tantithamthavorn (academic authors; no CodeRabbit tie stated on the page). v1 3 Jul 2026. 31,073 review/feedback pairs, 10,191 PRs, 239 repos; window not stated. 36.4% accepted, 7.3% discussed, 56.3% rejected, mainly invalid suggestions (false positives, redundant, out of scope) or misfit with the developer's intent. Reviews focused on functional issues were more likely to be invalid. — [arXiv abs](https://arxiv.org/abs/2607.03316)
- **Reviewer bots on agentic PRs (arXiv 2604.24450, MSR 2026).** Fatima, Abrar, Tahir, Nawaz, Abid, Bangash. 7,416 bot comments on 4,532 AIDev PRs (2025). Comments are clear but only moderately relevant; more comments link with longer resolution and lower quality; quality has no clear link to outcomes. — [arXiv abs](https://arxiv.org/abs/2604.24450)
- **AI-to-AI code reviews (arXiv 2608.21311, ESEM 2026).** Niruthiha Selvanayagam, Taher A. Ghaleb. 21 Aug 2026. CodAGE dataset, 2025-Q1 to 2025-Q3. 248,641 AI PRs with at least one AI review. Cross-product review on about 1.6% of agent PRs. CodeRabbit labelled 35.0% of its comments on Claude Code PRs as refactor vs 10.5% on Copilot PRs. No merge or quality outcomes on the page. — [arXiv abs](https://arxiv.org/abs/2608.21311)
- **Benchmark precision/recall.** SWR-Bench (FSE 2026 per a search summary): mean LLM precision about 9%, recall about 20%, false positives mostly from missing context (from a search summary; not checked in the paper). — [SWR-Bench](https://arxiv.org/html/2509.01494v2)
- An evaluation of LLM judges for review bots: best setup 0.66 precision, 0.90 recall against human labels, agreement only moderate (0.44 to 0.62) (search summary). — [arXiv 2604.24525](https://arxiv.org/html/2604.24525v1)

### Inferences
- Low adoption is not low value: AI reviewers comment far more (88,011 AI vs 25,673 human suggestions), so they may still catch real issues at a lower hit rate. The data supports "AI review as a screen with humans deciding", not "AI review in place of humans".

### Gaps
- No 2026 independent study compares bugs caught by AI vs human reviewers on the same PRs with ground truth.
- Vendor claims on recall (CodeRabbit, Greptile, etc.) not collected here, per scope.

## 3. What happens when human review is reduced or removed

### Takeaway
Only weak, correlational evidence, all on 2025 code. A large share of agent PRs get no recorded review, and projects with more unreviewed agent code show more agent maintenance burden.

### Cited Findings
- Each 10-point rise in a project's no-review rate is linked with about 6% more agentic maintenance burden on average (182 repos). Within a project, more agent code in one month goes with more corrective maintenance the next month (the second point from a companion summary). — [arXiv 2607.09902](https://arxiv.org/abs/2607.09902); [alphaxiv summary](https://www.alphaxiv.org/abs/2607.09902.md)
- A secondary write-up reports that 61.38% of 33,596 agent PRs had no recorded review and 71.58% of review comments were by agents. I could not find the primary paper, so treat this as unverified. — [prlens.dev](https://prlens.dev/guides/agent-pull-requests-nobody-reviews)
- Code review agents without human oversight are linked with low-signal feedback and higher PR abandonment (search summary). — [arXiv 2604.03196](https://arxiv.org/pdf/2604.03196)
- Merged agent PRs needing more commits are much more likely to need a fix later (odds ×6.1 per tenfold commits), a merge-time risk signal reviewers could use. — [arXiv 2609.26847](https://arxiv.org/html/2609.26847v1)

### Inferences
- No study I found is causal (for example, a project that turned off review, compared before and after). The no-review link could be confounded by project type.

### Gaps
- No independent data on incidents, outages or security breaches tied to reduced review.

## 4. 2026 surveys: DORA, Stack Overflow, JetBrains, METR

### Takeaway
2026 surveys show near-universal daily agent use and trust that depends on being able to verify output. None I found gives a 2026 figure on code review practice. No 2026 DORA report was found; METR said its 2026 uplift estimate is unreliable.

### Cited Findings
- **DORA.** I found no 2026 DORA report. The latest is the 2025 "State of AI-assisted Software Development" (Google, published 23 Sep 2025; nearly 5,000 respondents plus 100+ hours of interviews): 90% use AI at work; 24% trust AI "a great deal" or "a lot", 30% "a little" or "not at all"; AI no longer slows delivery throughput but still hurts stability; AI "amplifies" the system it sits in. Google funds DORA (commercial tie: Gemini and Google Cloud). — [Google blog](https://blog.google/technology/developers/dora-report-2025/?lid=GrrqvSt4tBeputib); [TechTarget](https://www.techtarget.com/searchSoftwareQuality/news/366631712/Google-DORA-Software-delivery-caught-up-to-AI-coding-tools); [InfoQ, Mar 2026](https://infoq.com/news/2026/03/ai-dora-report/)
- The 2024 DORA finding often cited: each 25% rise in AI adoption linked with -1.5% throughput and -7.2% stability. — [TechTarget](https://www.techtarget.com/searchSoftwareQuality/news/366631712/Google-DORA-Software-delivery-caught-up-to-AI-coding-tools)
- **Stack Overflow Developer Survey 2026.** Published 6 Oct 2026; opened 23 Jun 2026 "for human developers only"; seven weeks; 30,000+ took part, 16,664 in at least one chart. 73% of AI-tool users use them daily; 66% use coding agents; top agents Claude Code (66%) and Copilot (59%); 67% use AI to write code in familiar areas, 61% debugging, 20% for production work; 93% say source attribution is needed to trust AI output. — [Stack Overflow blog](https://stackoverflow.blog/2026/10/06/the-results-of-the-2026-developer-survey-are-here/); [survey open](https://stackoverflow.blog/2026/06/23/the-2026-developer-survey-is-now-open-for-human-developers-only/)
- Nearly half trust AI output only if they can verify it; 6.6% would trust AI with an important decision. — [DevOps Digest](https://devopsdigest.com/developers-positive-about-ai-trust-remains-conditional)
- Stack Overflow pulse survey: agent use at work 59% in April 2026 vs 31% in the 2025 survey; accuracy and security are the top worries about agents. — [Stack Overflow blog, May 2026](https://stackoverflow.blog/2026/05/27/agents-on-a-leash-agentic-ai-remains-mostly-monitored-at-work/)
- 2025 survey baseline: 46% distrust AI accuracy vs 33% trust; 3% highly trust. — [Stack Overflow 2025 results](https://stackoverflow.blog/2025/12/29/developers-remain-willing-but-reluctant-to-use-ai-the-2025-developer-survey-results-are-here/)
- Stack Overflow is a commercial firm selling AI data deals and its own AI products; its sample is self-selected.
- **JetBrains 2026 (AI agent adoption research).** 90% of professional developers used AI coding agents at work at least weekly in May to July 2026, 68% daily; Claude Code most deployed at work at 39%, up from 18% in January 2026. About 15,000 respondents per Japanese coverage. A Japanese summary says about 47% of work code was fully agent-written (not checked). JetBrains sells its own AI tools (Junie, AI Assistant). — [JetBrains Research](https://blog.jetbrains.com/research/2026/08/ai-coding-agent-adoption-2026/); [Gulf News](https://gulfnews.com/amp/story/technology%2F90-of-developers-surveyed-now-use-ai-coding-agents-at-work-jetbrains-says-1.500700542); [@IT](https://atmarkit.itmedia.co.jp/ait/articles/2609/21/news019.html)
- **METR uplift update (24 Feb 2026).** METR began a new study in August 2025 with more developers and newer tools. Some evidence of speedup, but selection effects (developers refusing to work without AI) make the central estimate "a bad proxy". METR will switch to randomising by developer. The original July 2025 study (early-2025 tools): experienced OSS developers were 19% slower with AI while believing they were about 20% faster. METR is a nonprofit. — [METR](https://metr.org/blog/2026-02-24-uplift-update/); [TechCrunch](https://techcrunch.com/2026/05/29/coders-are-refusing-to-work-without-ai-and-that-could-come-back-to-bite-them/)

### Inferences
- Surveys show what developers believe and do, not code outcomes. The gap between belief and measured outcome (METR 2025) is a reason to weight repository studies above surveys on quality.

### Gaps
- No 2026 DORA report found (checked search; did not reach dora.dev directly).
- JetBrains' own page on how developers review agent code (Aug 2026) returned 403; its review figures are unknown to me.
- Stack Overflow 2026 accuracy-trust figure and any review question not found on the results blog.

## Ranking by data recency and independence

Data recency (latest code in the window), then independence. All are academic unless noted.

1. 2607.21832 (Polytechnique Montreal): PRs to 20 Nov 2025. Academic. Merge rates, defect proneness.
2. 2603.15911 (Queen's): reviews 2022 to Nov 2025. Academic. Best AI vs human review data.
3. 2609.26847 (Deakin): agent merges Dec 2024 to Jul 2025. Academic, industry CRC grant. Best follow-up-fix data.
4. 2608.21311 (ESEM 2026): 2025-Q1 to Q3. Academic.
5. AIDev-based papers (2602.08915, 2601.00477, 2604.24450, 2601.17627, 2604.03196, 2601.18749): to Aug 2025. Academic.
6. 2607.09902, 2607.13196, 2607.03316: 2026 papers, data window not stated on the abstract page.
7. Surveys with 2026 fieldwork (Stack Overflow, JetBrains May to Jul 2026): most recent, but self-reported and run by firms that sell AI products. METR (nonprofit) has no reliable 2026 estimate. DORA latest is 2025 (Google-funded).
8. 2605.17548 (Kamali et al., ICSE-JAWs 2026 / TOSEM submission): vision paper, no data.

Vendor studies (CodeRabbit, GitClear, Faros, Veracode) were not used, since independent data exists on each point except incidents, where neither independent nor checked vendor data was found here.
