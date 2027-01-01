---
title: Learn from who won the game
date: 2026-12-31
area: evaluation
status: kept
evidence: net-result-1, net-result-2, main-v13-050
---

## Why

So far the network learned only from scores: what a search said about a position. In our own games we also know how each one ended. That knows things the search missed, but it is noisy, because one blunder can turn a good position into a loss.

## What we tried

The records of our own games already kept the result. For those positions, 46% of the total, the network now aims at a mix: four fifths the score and one fifth the result. Positions from Lichess have no result, so they still teach only the score. The data, the size of the network and the training steps are the same as before.

## Result

A clear gain. It costs nothing when playing, since only the numbers inside the network change.

Then a second network gave the result two fifths of the weight. It lost to the first one, so the share stays at one fifth.

On the clock, the engine with the first of these networks beat the last release, 0.5.0. That match also counts two small gains in the search: the reward for a good reply and the early look at safe checks.

## What next

A new batch of games, played by this network.
