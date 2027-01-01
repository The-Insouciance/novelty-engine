---
title: Three more search ideas that did not help
date: 2026-12-31
area: search
status: rejected
evidence: keepchecks-1, evalhist-1, lmrhist-1
---

## Why

Looking at safe checks early had just helped, and so had rewarding a good reply. These three go further in the same direction.

## What we tried

- When the engine drops the quiet moves that look hopeless, keep the checks that have worked before.
- Give a quiet move credit for how much it changed the evaluation, even before searching what follows.
- When a quiet move gets a second, deeper look, learn at once whether the first look was right.

Each played alone against the engine without it, with a fixed number of positions per move.

## Result

None passed, so all three are out.

## What next

These were small changes to how the engine learns the order of its moves, and that seems to be giving less. The next ideas give it something new to look at: the pawn structure, and which pieces are under attack by cheaper ones.
