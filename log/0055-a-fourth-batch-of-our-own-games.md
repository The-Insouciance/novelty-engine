---
title: A fourth batch of our own games
date: 2026-12-31
area: evaluation
status: kept
evidence: net-own-4, main-v15-050
---

## Why

Every batch so far made the network stronger. The current network is the first that also learned from who won, so its games should teach something new.

## What we tried

The engine played itself for five and a half hours on the desktop and about four hours on a small server, and gave 54 million positions. Our own games are now 52% of the 527 million training positions. The network has the same shape and learned with the same recipe as the last one.

## Result

A clear gain. Both networks cost the same to run, so the match gave each side a fixed number of positions per move.

On the clock, the engine with this network beat the last release, 0.5.0. That match also counts the earlier gains since that release.

Half of what the network learns from now comes from its own games, and there is no sign yet that more of them stop helping.

## What next

The server is already playing the fifth batch. Before that, tune the numbers of the search with this network.
