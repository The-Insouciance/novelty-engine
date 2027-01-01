---
title: Mind the cheaper attacker
date: 2026-12-31
area: search
status: kept
evidence: cheaper-1, main-cheaper-050
---

## Why

A queen attacked by a rook should usually move, and it should not move to a square a rook attacks. The engine learned which quiet moves tend to work, but nothing told it which pieces were in danger right now.

## What we tried

Before ordering the quiet moves, the engine finds the squares attacked by something cheaper than each kind of piece: pawns for knights and bishops, those and pawns for rooks, and rooks too for queens. Moves that take a piece out of such a square go forward, and moves that put it into one go back. The more the piece is worth, the further they go.

## Result

A clear gain in a few thousand games, with no cost in speed that we could measure.

On the clock, the engine with this change beat the last release, 0.5.0. That match also counts the earlier gains since that release.

## What next

The same information could help elsewhere, such as deciding which moves to look at less.
