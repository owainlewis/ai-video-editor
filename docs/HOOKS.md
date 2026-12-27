# Hooks

The first 2 seconds decide whether anyone hears the rest. Mined on 2026-10-26 from our 14 reel scripts and takes and the six reference reels we studied (see PLAYBOOK.md). This is judgement, not data: Owain's Instagram is not connected to vidIQ yet, so no reel's retention could be checked. Once it is, rank these against real hold rates and update this page.

## Read it to someone who missed the news

Hide the title, mute the music and read only the first sentence. Can a stranger describe what is happening and why they would listen to the second sentence? If the answer depends on a product name, an unexplained number or the previous reel, try starting with the moment you found interesting.

A real example from the checkout demo

> A checkout charged eight dollars for two six-dollar items. The test passed.

You can picture the mistake. Now explain how the test missed it. At two dollars, adding two and doubling give the same answer. That gives the viewer a reason to see the code. Introduce Rattle when you can show what it did. It found a price of zero, where two free items cost two dollars.

For a different story, keep the decision someone can use. “If your shop offers free shipping at fifty dollars, the order I'd check first is forty-nine ninety-nine.” Explain why the fifty-dollar order alone would also pass if shipping were free for everyone. Make clear which outcome actually happened and which is hypothetical.

Read the rest aloud. For each line, ask what question the previous line left the viewer with. Cut anything that answers a different question. Keep the detail that changed your mind, even if it complicates the story. Never invent a personal test or opinion. If the source is thin, ask the speaker what they saw or would do differently. Stop when the question has a satisfying answer.

## What our reels open with

Strongest first.

| Reel | First line | Why it works or doesn't |
|---|---|---|
| opus-tips | "Stop telling Claude to think step by step." | A command that contradicts what the viewer does today. Under 2 s. |
| claude-code-review | "Claude writes about 90% of Claude Code's own code. So how does the team review all of it?" | A surprising number from a name people know, then the question it raises. |
| hn-ai-code | "How do you ship AI written code you don't understand? That question got over 700 comments on Hacker News." | A question the viewer has, then proof other people have it too. |
| agent-setup | "Most people use one AI agent for everything. That is the mistake." | Names a mistake the viewer is probably making. |
| ai-bottlenecks | "A new Harvard study tracked 700 companies, and AI isn't making their teams ship faster." | Authority plus a result that goes against the hype. |
| nate18 | "Claude just killed ChatGPT, not in hype, but in actual use." | A big claim, then a twist that makes it credible. |
| agency-agents | "This GitHub repo turns Claude Code into an entire company." | A concrete transformation, but no stake for the viewer. |
| google-ax-v2 | "Google is building a Kubernetes for AI agents." | Big name and a sharp analogy, but no stake; then 3 s spent on the product's name. |
| risk-review | "In four months, Anthropic went from about 2,500 changes a day to more than 30,000." | Good number, but it takes 7 s to land and the viewer is never told why it matters to them. |
| take-1535 | "Anthropic just released an article on how they're reviewing code." | News with no stake: why should I care? |
| ig1 | "If you're building software with AI, having a good code review tool is essential." | States the obvious. The real hook (a big company open-sourced its tool) comes second. |
| take-1021 | "If you want to grow your business faster using AI, the first thing you want to think about…" | Slow setup; nothing lands for 4 s. |
| code-review-yt | "Today we're talking about how the Anthropic team does code review." | A table of contents, not a hook. |

## What the reference reels open with

- "You can now run a whole agency for exactly zero dollars." (Agency Agents): a big outcome and a price, with the on-screen title "Run A Whole Agency / Inside Claude Code".
- "If you're using Claude Code without these 5 MCP servers, you're leaving most of its power on the table." (MCP): calls out a loss the viewer is suffering now.
- "Here are the five most powerful Claude connectors." (connectors): a list promise, paid off from the first frame with connectors switching on.
- A real GitHub repo card on screen in frame 1, with "team of AI agents" and "3 security holes" by second 4 (Cloudflare).
- "Google just released Pomelli… automates your marketing, completely free." (Pomelli): big name, new thing, outcome, price.

## The patterns that work

1. **Contrarian command.** "Stop doing X." It works when X is something the viewer really does.
2. **Name the mistake.** "Most people do X. That's the mistake."
3. **Surprising number plus the question it raises.** "Claude writes 90% of its own code. So who reviews it?"
4. **Loss or stake.** What the viewer is losing, risking or paying right now.
5. **Big name, new thing, outcome.** Say in one breath who made it, what it is and what it does for you.
6. **The viewer's own question,** backed by proof that others ask it too.

## Rules of thumb

- The first line lands inside 2 seconds and is about the viewer, not the product.
- The product's name comes after the hook, never as the hook ("It's called AX" is not a reason to stay).
- Frame 1 shows the hook as text, or as the real thing (the repo, the number), not a logo alone.
- Never open with "Today", "In this video", "If you want to…" or "X is essential".
- Every claim in the hook is true and checked (no "just released" for a repo seven months old).
- The body has to pay off the hook within about 10 seconds, or the hook reads as bait.

## Hooks for the Google AX reel (week of 2026-10-26)

The current line, "Google is building a Kubernetes for AI agents", is a decent pattern 5 (big name, new thing) but says nothing about the viewer. Options, best first:

1. **"Stop running AI agents on your laptop."** (contrarian command). Then: "Google built a better place for them. A Kubernetes for AI agents, called AX." It sets up the laptop problem the body already explains.
2. **"Your AI agents are a security risk, and you can't even see what they're doing."** (stake). Then: "Google's answer is AX…"
3. **"Do you know what your AI agents are doing right now? Or what they're costing you?"** (the viewer's question)
4. **"Google built a Kubernetes for AI agents, and it's made to run billions of them."** (pattern 5 plus the README's own number)
5. **"Agents don't belong on your laptop. Google just showed where they do."** (name the mistake; but "just" is not accurate for a repo public since March, so say "Google built where they do")

## What 61 reference reels show (data, 2026-10-26)

Scraped reels with transcripts and view counts from four AI creators (nick_saraev 20, jackroberts___ 20, chase.h.ai 15, david_knowsai 6). Each reel is compared with its own creator's median views, so a big account does not swamp a small one. Reels a few minutes old (single-digit views) are ignored. The CSV itself is not kept here: it holds commenters' names and profiles.

| Lift vs creator median | Views | Hook (spoken) |
|---|---|---|
| 123x | 300k | "This is how you use n8n completely for free by self-hosting it on your laptop. This takes one minute…" |
| 75x | 182k | "Fire your $10,000 marketing team. This AI system creates content on LinkedIn, Instagram and X…" |
| 47x | 115k | "Somebody just open sourced Jarvis for Mac and it is completely free. It's called Atticus…" |
| 31x | 3.5M | "People are now hacking their TVs with Claude Code to remove all the bloatware and the ads, and it's blowing up…" |
| 18x | 433k | "The lead engineer of Claude made this really cool post on X… including giving us an actual prompt" |
| 8.9x | 1.0M | "While everybody's been obsessing over ChatGPT and Cursor, Google silently released 10 AI vibe coding tools… completely free." |
| 6.5x | 738k | "Google just launched Pomelli. It's their new AI agent that automates your entire marketing stack, and it's completely free." |
| 0.47x | 11k | "Claude Code can now hack your TV, and this free open-source repo lets you do it." (same topic as the 31x reel, framed tool-first) |
| 0.39x | 45k | "Higgsfield put all the best video and image models in one place, including…" (a catalogue of names) |
| 0.17x | 35k | "Here are five ways that ChatGPT makes studying easy." (a list opener) |

What the winners share:

1. **A concrete outcome with a price anchor**: "completely free", "Fire your $10,000 marketing team", "takes one minute".
2. **Big name, new thing, free**, often with a contrast: "while everybody's been obsessing over ChatGPT, Google silently released…".
3. **Momentum and proof**: "people are now…", "it's blowing up", "the lead engineer of Claude posted…". The same topic framed as "X can now do Y" did 60x worse; one pair proves little, but the gap is wide.
4. Every one ends on a keyword CTA ("Comment TV"), and comments run 5 to 35 per 1,000 views on those.

What flops: list openers ("Here are five ways…") and catalogues of names.

Owain's own ad-lib on the AX reel, "Google just open-sourced a new tool for running thousands of AI agents in the cloud", is pattern 2 and the strongest hook we have for it. Only "just" is wrong for a repo public since March 2026.
