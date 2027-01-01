---
title: Reward the move that left nothing to answer
date: 2026-12-31
area: search
status: kept
evidence: reply-1
---

## Why

The engine learns which quiet moves work, and tries them first the next time. It learned only from moves that beat what was expected. When nothing works in a position, that says something too: the move that led there was a good one.

## What we tried

When no move improves the score, the quiet move just before gets half the usual reward.

## Result

A clear gain in a few thousand games. Each side looked at a fixed number of positions per move. The change adds one small update to positions that fail. Measured on the desktop, its cost in speed is too small to tell from noise.

## What next

Two more small ideas went to the test after this one, about trusting what the table already knows.
