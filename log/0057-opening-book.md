---
title: Play from an opening book before searching
date: 2027-01-01
area: openings
status: kept
---

## Why

Early moves are well known and cheap to look up. A book gives sound openings without spending time on the clock, and the engine still searches every position the book does not cover.

## What we tried

A small built-in book of opening lines, merged by position, with weighted replies. Before searching on `go`, the engine checks the current position; if it is in the book and within the depth limit, it plays a legal weighted-random move immediately. UCI options `OwnBook`, `BookFile` and `BookDepth` control it, and a missing or malformed file falls back to search.

## Result

No search, evaluation or move generation code changed, and `bench` keeps its node count. The book's lines replay legally with the engine's own move generator, and a book move is always checked for legality before it is played.

## What next

Compare games with the book against the previous version at the usual and slower time controls before deciding how much it helps.