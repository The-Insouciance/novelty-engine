---
title: Two shortcuts that did not help
date: 2026-12-31
area: search
status: rejected
evidence: ttcap-1, hashcut-1
---

## Why

Several strong engines save work with what their table already knows about a position. We wrote our own version of two of those ideas.

## What we tried

- When the best known move is a capture, look one step less deep at the quiet moves after it.
- When the table shows a score far above what is needed, and it comes from almost the same depth, trust it and stop.

Each played alone against the engine without it, with a fixed number of positions per move.

## Result

Neither passed, so both are out. The first looked slightly harmful and failed quickly. The second needed many more games to show that it changes next to nothing.

## What next

Try quiet moves that give check earlier, and look deeper when only one move holds the position.
