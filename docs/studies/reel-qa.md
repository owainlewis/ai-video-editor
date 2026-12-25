# What the first three reviews missed

We tried a product fix, a research finding and a login regression. The personal edit decisions below came from watching the drafts. Studio only automates the checks described in the [reel guide](../../fframes/reel/README.md).

## Review the story first

Mute the opening. Point at the thing that will change. If the only answer is a title or a logo, ask what the viewer could see in its place. Then play the whole cut with sound. Name the question, the evidence that settles it and the last sentence worth keeping.

| Cut | What to watch | Editorial decision |
| --- | --- | --- |
| Chrome DevTools | The ticket button sits lower than its neighbour. At 15s the selection moves in the real Elements panel. At 21s the CSS shows the cause. | Keep the original layout for the result. A viewer can check both buttons against each other. The inspector alone is hard to read on a phone, so show the exact changed rule below. |
| Approval prompts | A study of 1,053 testers opens with a highlighted source. Then 910 approvals appear. | Name the sample before the result. Keep the same scale for the early and late detection rates. Do not imply the controlled test measures every developer. The final 116 is 1,053 minus 937 blocked requests. |
| Login regression | A browser refresh sends Sam back to sign-in. A fresh login succeeds on the new build. | The test passes because it starts from the wrong state. Show the session key, the version change in the same tab and the restored dashboard. This is a local demonstration with fictional data. |

The [Chrome walkthrough](https://developer.chrome.com/blog/devtools-agents-context-comments) describes the steps. The [study report](https://claude.com/resources/articles/auto-mode-default-in-claude-code) gives the counts and study conditions.

## A voice check

Remove the reaction and listen again. “Here’s the part that changed my mind” borrowed a personal reaction from the speaker without evidence. The drop from roughly 17% to 5% was more useful on its own. Keep a real first-person judgment when the author supplied it. Check any promise to send a resource against what is actually ready to send.

The first login cut showed so many desk shots that a good technical report was misleading. Keep the failure visible while the narration explains why a login test can pass. A short repeated instruction can be worth keeping if missing it breaks the demonstration.

## Next research question

The [opening study](reel-openings.md) and [Antonio study](ant-lon.md) identify editing choices. The [earlier layout samples](../../research/reels/STUDY.md) show where to put attention. None includes retention data for these drafts.

To test what matters to this audience, pair published reels of similar length, topic and distribution. Mark the first visible result, first proof and payoff against the retention curve if available. Record shares per account reached, saves per account reached and average watch time relative to duration over the same window. Look for counterexamples. A slower, better-understood demo may earn more saves.

A useful next experiment would vary just the first sentence and shot. For the login cut, compare the broken refresh with a passing test. Keep the rest identical. If using [Instagram Trial Reels](https://about.fb.com/news/2024/12/trial-reels-try-content-non-followers-first-see-what-perfoms-best/), record results at the same elapsed time and keep distribution comparable. Separate posts are observational evidence. They cannot establish what caused a lift.
