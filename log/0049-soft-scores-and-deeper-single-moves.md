---
title: Softer high scores, and an even deeper look at the only good move
date: 2026-12-31
area: search
status: rejected
evidence: soft-1, triple-1
---

## Why

Both are common in strong engines, and we tried our own version of each.

## What we tried

- When a search beats what was needed by a lot, move its score back towards what was needed. Shallow searches move the most.
- When one quiet move is far better than all the others, search it three moves deeper. Today the limit is two.

Each played alone against the engine without it, with a fixed number of positions per move.

## Result

Neither passed, so both are out.

## What next

Three more ideas are in line: never skip a promising check, learn from how much a move changed the evaluation, and learn from the second look at a move.
