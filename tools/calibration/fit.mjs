#!/usr/bin/env node
// Fits Stockfish cp = a + b * Novelty cp (Huber robust regression) and reports the calibration decision.
//
// Usage:
//   node tools/calibration/fit.mjs --data tools/calibration/data/pilot.eval.jsonl --report tools/calibration/data/pilot.report.json
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { binsReport } from "./report.mjs";
import { CP_CAP, WF, mean, median, rng, toWinPercent } from "./lib.mjs";

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf("--" + name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback;
};
const inFile = path.resolve(opt("data", "tools/calibration/data/pilot.eval.jsonl"));
const reportFile = path.resolve(opt("report", inFile.replace(/\.jsonl$/, ".report.json")));
const bootArg = Number(opt("boot", 1500));
const seed = Number(opt("seed", 20261231));
const rowsAll = (await readFile(inFile, "utf8")).split("\n").filter((l) => l.trim()).map(JSON.parse);
const usable = rowsAll.filter((r) => r.status === "ok" && r.novKind === "cp" && Number.isFinite(r.novWhiteCp));
const fitRows = usable.filter((r) => r.split === "fit");
const holdRows = usable.filter((r) => r.split === "holdout");
const excludedErrors = rowsAll.filter((r) => r.status === "error").length;
const excludedTerminal = rowsAll.filter((r) => r.status !== "ok" && r.status !== "error").length;
const excludedNovMate = rowsAll.filter((r) => r.status === "ok" && r.novKind === "mate").length;

function huber(xs, ys, iters = 25, c = 1.345) {
  const n = xs.length;
  if (n < 2) return { a: NaN, b: NaN, weights: [], scale: NaN };
  let a = 0, b = mean(ys.map((y, i) => (xs[i] ? y / xs[i] : 0)).filter(Number.isFinite)) || 1;
  if (!Number.isFinite(b) || Math.abs(b) > 10) b = 1;
  // Start from OLS, then IRLS with Huber weights and MAD scale.
  const mux = mean(xs), muy = mean(ys);
  let sxx = 0, sxy = 0;
  for (let i = 0; i < n; i++) { sxx += (xs[i] - mux) ** 2; sxy += (xs[i] - mux) * (ys[i] - muy); }
  b = sxx ? sxy / sxx : 1; a = muy - b * mux;
  let w = new Array(n).fill(1), scale = 1;
  for (let it = 0; it < iters; it++) {
    const res = xs.map((x, i) => ys[i] - (a + b * x));
    scale = Math.max(1e-9, 1.4826 * median(res.map(Math.abs)));
    w = res.map((r) => { const u = Math.abs(r) / (c * scale); return u <= 1 ? 1 : 1 / u; });
    let sw = 0, swx = 0, swy = 0, swxx = 0, swxy = 0;
    for (let i = 0; i < n; i++) {
      const wi = w[i], x = xs[i], y = ys[i];
      sw += wi; swx += wi * x; swy += wi * y; swxx += wi * x * x; swxy += wi * x * y;
    }
    const det = sw * swxx - swx * swx;
    if (Math.abs(det) < 1e-12) break;
    const na = (swy * swxx - swx * swxy) / det;
    const nb = (sw * swxy - swx * swy) / det;
    if (Math.abs(na - a) < 1e-10 && Math.abs(nb - b) < 1e-10) { a = na; b = nb; break; }
    a = na; b = nb;
  }
  return { a, b, scale };
}
const xs = fitRows.map((r) => r.novWhiteCp);
const ys = fitRows.map((r) => r.sfCp);
const fit = huber(xs, ys);

// Bootstrap CI on the robust slope.
const random = rng(seed);
const boot = [];
for (let k = 0; k < bootArg; k++) {
  const bx = [], by = [];
  for (let i = 0; i < fitRows.length; i++) {
    const j = Math.floor(random() * fitRows.length);
    bx.push(xs[j]); by.push(ys[j]);
  }
  const f = huber(bx, by, 10);
  if (Number.isFinite(f.b)) boot.push(f.b);
}
boot.sort((a, b) => a - b);
const ci = [boot[Math.floor(boot.length * 0.025)] ?? NaN, boot[Math.floor(boot.length * 0.975)] ?? NaN];
const bCurrent = fit.b;
const keep = bCurrent >= 0.85 && bCurrent <= 1.15;

// Holdout win% error in |Stockfish cp| < 300, comparing the Lichess curve on Novelty cp vs Stockfish cp.
function winError(rows, kNov) {
  const errs = [];
  for (const r of rows) {
    if (Math.abs(r.sfCp) >= 300) continue;
    const sfW = toWinPercent("cp", r.sfCp);
    const novCp = r.novKind === "mate" ? (r.novMateWhite > 0 ? CP_CAP : -CP_CAP) : Math.max(-CP_CAP, Math.min(CP_CAP, r.novWhiteCp));
    const novW = 100 / (1 + Math.exp(-kNov * novCp));
    errs.push(Math.abs(novW - sfW));
  }
  const sorted = [...errs].sort((a, b) => a - b);
  return {
    n: errs.length,
    mae: errs.length ? mean(errs) : NaN,
    median: median(errs),
    p95: sorted.length ? sorted[Math.floor(sorted.length * 0.95)] : NaN,
    max: sorted.length ? sorted[sorted.length - 1] : NaN,
  };
}
const holdSel = holdRows;
const errCurrent = winError(holdSel, WF);
const kCandidate = WF * fit.b;
const errCandidate = winError(holdSel, kCandidate);

// The decision rule is about the constant itself: how many win% points change in |sfCp| < 300
// if the Lichess slope is kept instead of the fitted slope. Engine-vs-Stockfish pointwise MAE is
// reported separately as a diagnostic; it mostly measures eval noise, not the scale constant.
function calibrationError(rows, kOther) {
  const diffs = [];
  for (const r of rows) {
    if (Math.abs(r.sfCp) >= 300) continue;
    const novCp = r.novKind === "mate" ? (r.novMateWhite > 0 ? CP_CAP : -CP_CAP) : Math.max(-CP_CAP, Math.min(CP_CAP, r.novWhiteCp));
    const w1 = 100 / (1 + Math.exp(-WF * novCp));
    const w2 = 100 / (1 + Math.exp(-kOther * novCp));
    diffs.push(Math.abs(w1 - w2));
  }
  const sorted = [...diffs].sort((a, b) => a - b);
  return {
    n: diffs.length,
    mae: diffs.length ? mean(diffs) : NaN,
    median: median(diffs),
    p95: sorted.length ? sorted[Math.floor(sorted.length * 0.95)] : NaN,
    max: sorted.length ? sorted[sorted.length - 1] : NaN,
  };
}
const errConstant = calibrationError(holdSel, kCandidate);

// Per-phase and per-side slopes on fit rows.
function subsetSlope(rows, fn) {
  const sub = rows.filter(fn);
  const f = huber(sub.map((r) => r.novWhiteCp), sub.map((r) => r.sfCp));
  return { n: sub.length, b: f.b, a: f.a, scale: f.scale };
}
const byPhase = {};
for (const p of ["opening", "middlegame", "endgame"]) byPhase[p] = subsetSlope(fitRows, (r) => r.phase === p);
const bySide = {
  w: subsetSlope(fitRows, (r) => r.side === "w"),
  b: subsetSlope(fitRows, (r) => r.side === "b"),
};

const bins = binsReport(fitRows);
const report = {
  data: inFile,
  rows: { total: rowsAll.length, usable: usable.length, fit: fitRows.length, holdout: holdRows.length, excludedErrors, excludedTerminal, excludedNovMate },
  fit: { model: "Stockfish cp = a + b * Novelty cp (White POV), Huber IRLS, fit split", a: fit.a, b: fit.b, scale: fit.scale, bootstrapN: boot.length, ci95: ci },
  decision: {
    rule: "keep Lichess constant if b in [0.85, 1.15] and the holdout calibration-induced win% error in |sfCp| < 300 is under 2 points (mean and max); else use 0.00368208 * b",
    bInRange: keep,
    holdoutCalibrationErrorUnder2: errConstant.mae < 2 && errConstant.max < 2,
    action: keep && errConstant.mae < 2 && errConstant.max < 2 ? "keep 0.00368208" : "correct",
    lichessConstant: WF,
    recommendedConstant: keep && errConstant.mae < 2 && errConstant.max < 2 ? WF : kCandidate,
  },
  holdoutWinError: {
    range: "|Stockfish cp| < 300",
    calibrationInduced: errConstant,
    pointwiseVsStockfish: { currentCurve: errCurrent, correctedCurve: errCandidate },
  },
  byPhase,
  bySide,
  bins,
};
await writeFile(reportFile, JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify({ report: reportFile, ...report }, null, 2));
