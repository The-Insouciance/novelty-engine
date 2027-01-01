---
title: Four more search ideas that did not help
date: 2026-12-31
area: search
status: rejected
evidence: allthreats-1, hindsight-1, lowply-1, cutmiss-1
---

## Why

All four are common in strong engines. We wrote our own version of each.

## What we tried

- When remembering which quiet moves worked, look at every square the other side attacks. Today only the squares attacked by pawns count.
- When a move was searched with much less depth and then does not look so bad, look deeper again. When it looks even worse, look less.
- Remember apart what worked in the first moves from the current position.
- When nothing is known about a position and it should be good enough to stop, look less at its later moves.

Each played alone against the engine without it, with a fixed number of positions per move.

## Result

None passed, so all four are out. The second one came closest: it stayed slightly ahead for the whole match, but by less than we can tell from luck.

## What next

Six ideas in a row have now brought nothing. The numbers of the search were last tuned several networks ago, before three of the changes to the search, so tuning them again comes before any new idea.
