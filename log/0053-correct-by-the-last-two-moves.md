---
title: Correct the evaluation by the last two moves
date: 2026-12-31
area: search
status: rejected
evidence: movecorr-1
---

## Why

The engine already learns how wrong its evaluation tends to be for each arrangement of pawns and pieces, and corrects it. Many strong engines also learn it for the last two moves played.

## What we tried

One more memory of the same kind, chosen by the last two moves, added to the three we have.

## Result

No gain after a long match, so it is out. What it adds, if anything, is too small to pay for the memory it takes.

## What next

Four more ideas are in line: split what we remember about quiet moves by every attacked square and not only those attacked by pawns, look again at a move that was cut short when its effect shows, remember what worked near the root, and look less at lines where nothing is known.
