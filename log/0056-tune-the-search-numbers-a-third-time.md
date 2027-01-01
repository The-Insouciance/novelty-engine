---
title: Tune the search numbers a third time
date: 2027-01-01
area: search
status: kept
evidence: tune-3, tune-3-clock, main-tuned-050-slow
---

## Why

The numbers of the search were last tuned for a network half as wide. Since then the engine also learned to look early at safe checks, to mind cheaper attackers and to reward a good reply, with numbers set by hand. Six new ideas in a row had failed, so it was time to go back to what was already there.

## What we tried

- All 36 numbers at once: the 26 from before and 10 that had never been tuned.
- 60,000 games with 20,000 positions a move, three times as many games as before.
- Wider nudges and much smaller steps. The first try used the old settings, and the numbers jumped around. A simulation with a made-up engine showed why: with those settings luck moves the numbers as much as the games do. We stopped that run and threw it away.

The values kept are the average of the last third of the run.

## Result

The largest gain in the search since the first tuning. The engine now gives up sooner on quiet moves that come late or look far from enough, and looks less at losing captures.

On a clock the gain is still clear, but smaller than with a fixed number of positions.

With almost four times the clock, the engine with these numbers also beat the last release, 0.5.0. That match counts every gain since that release, so it shows that together they hold when the engine thinks longer.

The old settings may also be why the second tuning found nothing.

## What next

One number, the base margin for skipping quiet moves, ended at the edge of its range. Give it more room in the next round.
