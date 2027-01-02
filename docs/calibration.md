# Calibration

Novelty reports centipawns from a search over its NNUE network. The web client turns a score into
White's expected score with Lichess's logistic curve, `100 / (1 + exp(-0.00368208 * cp))`. This
document records the check that Novelty's centipawns are on the same scale as that curve, and the
wrapper fixes that came out of it.

## Method

- **Engine:** released `novelty-v0.5.0.wasm` (browser build), SHA-256
  `580bbe26ca77bf5093664b35f114e4ec55fba5cd4ff725acb54ea59136fbbd82`. Its bench fingerprint is
  **433205**, matching `scripts/bench.expected`, so it runs the same search tree as the v0.5.0 sources.
- **Search budget:** **120,000 nodes**, one thread, hash cleared before every position. This is the
  site's default analysis budget (`Novelty/src/hemorook.js`); the engine is not searching at the
  database's deeper Stockfish depth.
- **Reference:** Lichess evaluation database, `https://database.lichess.org/lichess_db_eval.jsonl.zst`.
  Stream metadata at retrieval: 22,553,228,074 bytes, `Last-Modified: Wed, 02 Dec 2026 07:05:46 GMT`,
  ETag `"6b0fc34a-54046f32a"`, retrieved 2026-12-31. Only a prefix of the stream is read; the full
  22 GB file is never stored. The dataset itself is not committed; the manifests record the source,
  date, seed, limits and filters.
- **Sampling:** streaming stratified reservoir sample over Stockfish centipawn bins, with a fixed
  seed and an 80/20 fit/holdout split. 5,000 positions for the main sample (seed 20261232, first
  4,000,000 database positions, pilot positions excluded) and 500 for the pilot (seed 20261231,
  first 2,000,000 positions). Manifests: `tools/calibration/manifest.json` and
  `tools/calibration/manifest.pilot.json`.
- **Score extraction:** the first PV of the deepest Stockfish evaluation in each record, the same
  convention as `train/fetch.py`. Novelty is queried with `nv_search(0, 120000)` after
  `nv_reset()`; its side-to-move score is converted to White POV.
- **Fit:** robust regression (Huber IRLS) of Stockfish cp on Novelty cp,

  `Stockfish cp = a + b * Novelty cp`

  on the fit split, with a bootstrap 95% CI on `b` (1,500 resamples for the main sample). Also
  checked: binned medians, per-phase and per-side slopes, and a 4x-deeper (480,000-node) pilot pass.

## Sanity checks

Before fitting, `tools/calibration/sanity.mjs` checks:

- the wasm bench fingerprint is 433205;
- the engine's score sign is side-to-move POV, and flips correctly to White POV on both sides;
- 4-field evaluation-database FENs (no halfmove/fullmove counters) parse as playable;
- the evaluation database's White-POV sign convention agrees with Novelty on strong scores.

On the main sample, Stockfish and Novelty have the same sign on **99.31%** of White-to-move positions
and **99.63%** of Black-to-move positions where `|Novelty cp| >= 100`. A rough material-sign check
was only 81% because tactics often outweigh material; the by-side agreement is the reliable check.
All 5,000 main positions and all 500 pilot positions evaluated with status `ok` (no errors,
no terminal positions, no Novelty mate scores).

## Results

Main sample (5,000 positions, 4,000 fit / 1,000 holdout), 120,000 nodes:

- **b = 0.9901**, 95% bootstrap CI **[0.9770, 1.0038]**
- **a = -1.73 cp**, robust residual scale 48.8 cp
- phase slopes: opening 0.988 (n=1,867), middlegame 0.948 (n=1,075), endgame 1.051 (n=1,058)
- side slopes: White 0.985 (n=1,995), Black 0.997 (n=2,005)
- binned medians track the line across the range (see `tools/calibration/data/main.report.json`
  when regenerated; the generated data is ignored).

Pilot:

- 120,000 nodes: b = 0.986, 95% CI [0.948, 1.037]
- 480,000 nodes (4x deeper): b = 0.941, 95% CI [0.902, 0.988]

The slope is consistent with 1 across budgets and phases. The deeper pass moving down slightly is
within sampling noise; it does not suggest a different scale.

### Holdout win% error

Two different quantities were measured on the 1,000-position holdout, restricted to
`|Stockfish cp| < 300`:

- **Calibration-induced error** — how many win% points change if the Lichess constant is replaced by
  `0.00368208 * b`. Mean **0.090**, median 0.086, p95 0.187, max **0.219** points. This is the
  effect of the constant itself.
- **Pointwise error vs Stockfish** — MAE of the Lichess curve on Novelty cp against Stockfish cp.
  Current curve **2.737**, corrected curve **2.740** points. This mostly measures engine-vs-engine
  evaluation noise, not the scale constant, and the corrected curve is not better.

## Decision

The rule was: keep the Lichess constant if `b` is within 0.85–1.15 and holdout calibration-induced
win% error in `|cp| < 300` is under about 2 points; otherwise use `0.00368208 * b`.

Both conditions hold (`b = 0.990`, calibration error 0.09 mean / 0.22 max). **The constant stays at
`0.00368208`.** No change to the curve is warranted.

Stage B (human games) was not run: it is much larger and would only confirm a Stage A result that
already leaves the constant unchanged.

## Wrapper changes

`toWinPercent` in `web/client/engine.ts` now:

- caps centipawn scores at ±1,000 before applying the logistic curve;
- maps mate to the same ±1,000 cap, giving roughly **97.54 / 2.46**, not 100 / 0;
- uses the simplified `100 / (1 + exp(-0.00368208 * cp))` form and points at this document.

Tests in `web/test/engine.test.ts` cover the mate mapping and the ±1,000 cap.

## When to re-run

Re-run Stage A when the network changes materially upstream (for example a new network or training
target) or when the site's analysis node budget changes. The tooling lives in `tools/calibration/`
(Node 22+; it uses Node's built-in zstd for Node 22.15+/23+; verified on Node 26):

```sh
node tools/calibration/sanity.mjs --data tools/calibration/data/main.jsonl --eval tools/calibration/data/main.eval.jsonl
node tools/calibration/sample.mjs --total 5000 --seed 20261232 --stream-limit 4000000 --out tools/calibration/data/main.jsonl --manifest tools/calibration/manifest.json --exclude tools/calibration/data/pilot.jsonl
node tools/calibration/eval.mjs --in tools/calibration/data/main.jsonl --out tools/calibration/data/main.eval.jsonl --nodes 120000 --workers 12
node tools/calibration/fit.mjs --data tools/calibration/data/main.eval.jsonl --report tools/calibration/data/main.report.json --boot 1500
```

Generated files under `tools/calibration/data/` and `tools/calibration/.cache/` are ignored and are
not committed.
