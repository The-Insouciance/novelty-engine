---
title: Look at safe checks early
date: 2026-12-31
area: search
status: kept
evidence: checks-1
---

## Why

A check leaves the opponent few answers, so it is often the move that changes things. The engine ordered quiet moves only by how well they had worked before, and a good check could wait behind many others.

## What we tried

Quiet moves of a knight, bishop, rook or queen that give check go forward in the order, unless the exchange on that square loses material.

## Result

A gain. Finding the squares that give check costs less than one percent of the speed on the desktop, which is much less than what it brings.

## What next

A related idea waits: never skip these checks when the engine drops the quiet moves that look hopeless.
