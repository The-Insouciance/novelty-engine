---
title: Remember what worked with each pawn structure
date: 2026-12-31
area: search
status: rejected
evidence: pawnhist-1
---

## Why

A plan often depends on the pawns: the same knight move can be good with one structure and useless with another. Many strong engines keep a memory of quiet moves for each pawn structure.

## What we tried

A table with room for 1,024 pawn structures, by piece and square, added to the rest of what the engine remembers about quiet moves.

## Result

No gain, after more games than any other idea of this kind. It also takes memory that the processor has to fetch, so it is out.

## What next

It could be worth another look with much longer games, where the table would fill better.
