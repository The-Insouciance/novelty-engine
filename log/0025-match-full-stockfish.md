---
title: Set the goal: match Stockfish on equal time
date: 2026-12-28
area: testing
status: open
---

## Why

Every opponent so far was held back in some way. The clearest question is how Hemorook does against Stockfish with the same clock and nothing else in the way. The goal is an even score.

## What we tried

Full Stockfish 19 joins the opponents that every version meets, 100 games on one processor core each. The earlier limit of 40,000 positions a move held it back only on some moves at this speed, so it is close to this test but not the same.

## Result

The tuned version is the starting point. It loses clearly, but it draws many games and wins a few. The figures are on the strength page.

The score is almost the same as against the limit of 40,000 positions, so at this speed that limit hardly matters.

The next version, trained longer, scored clearly lower in its own 100 games. Both versions then played 300 more games each against full Stockfish, and came out level. The drop was chance: 100 games are too few to compare two versions here. The strength page keeps the first 100 of each, so no version gets to pick its best run.

The version that learned from its own games drew close to half of its first 100 and lost about half. That is the best score so far, and better than the 300 games of the version before it. It is still one short run.

The version with a network twice as wide scored lower than that in its 100 games, although it had clearly beaten the version before it. Over all five opponents the two are level. The difference against full Stockfish is within chance, so it says neither that the gain is real here nor that it is not. One thing is certain: on this laptop the wide network costs 23% of the speed, against 13% on the desktop where it won.

That version then played 1,000 more games against full Stockfish. Its score lands halfway between those two short runs, so both had been luck. It wins one game in fifty, draws two in five and loses the rest. That is the first solid measure of how far the goal is.

The next version, 0.5.0, learned from a third batch of its own games and played the same 1,000. It lost fewer and drew more, a little better overall. The step is still within chance, but this time it agrees with the matches between the two versions.

Version 0.6.0, with the search tuned again and a network that also learns from who won, played the same 1,000. It lost about one game in six fewer, and this step is well beyond chance. It now wins three games in a hundred and draws more than half.

## What next

Play 1,000 games with every version that looks clearly stronger, and read nothing into fewer. Repeat it with more time per move, where Stockfish should gain the most.
