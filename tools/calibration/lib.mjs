// Shared helpers for the centipawn calibration tools (Node 22+; no dependencies).

export const VERSION = "0.5.0";
export const NODE_BUDGET = 120000; // Novelty site default engineSearch/searchState budget
export const DEEP_MULTIPLIER = 4;
export const WF = 0.00368208; // Lichess win% slope for Stockfish centipawns
export const CP_CAP = 1000;

// Disjoint Stockfish-centipawn bins, weighted toward |cp| < 600 where move labels flip.
export const BINS = [
  { id: "[-1000,-600)", lo: -1000, hi: -600, weight: 0.05 },
  { id: "[-600,-300)", lo: -600, hi: -300, weight: 0.10 },
  { id: "[-300,-150)", lo: -300, hi: -150, weight: 0.15 },
  { id: "[-150,0)", lo: -150, hi: 0, weight: 0.20 },
  { id: "[0,150)", lo: 0, hi: 150, weight: 0.20 },
  { id: "[150,300)", lo: 150, hi: 300, weight: 0.15 },
  { id: "[300,600)", lo: 300, hi: 600, weight: 0.10 },
  { id: "[600,1000]", lo: 600, hi: 1001, weight: 0.05 },
];

export function binOf(cp) {
  for (const b of BINS) if (cp >= b.lo && cp < b.hi) return b;
  return null;
}

export function quotas(total) {
  const raw = BINS.map((b) => b.weight * total);
  const out = raw.map((x) => Math.floor(x));
  let left = total - out.reduce((a, b) => a + b, 0);
  const order = raw.map((x, i) => [x - Math.floor(x), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
  for (let k = 0; k < left; k++) out[order[k][1]]++;
  return out;
}

// Mulberry32: small, deterministic, good enough for sampling and bootstrap.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(arr, random) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function normalizeFen(fen) {
  const parts = fen.trim().split(/\s+/);
  if (parts.length === 4) return parts.join(" ") + " 0 1";
  return parts.slice(0, 6).join(" ");
}

export function parseFen(fen) {
  const parts = normalizeFen(fen).split(" ");
  const rows = parts[0].split("/");
  if (rows.length !== 8) throw new Error("bad FEN rank count");
  const materialCp = { P: 100, N: 320, B: 330, R: 500, Q: 900, p: -100, n: -320, b: -330, r: -500, q: -900 };
  const phaseUnits = { N: 1, B: 1, R: 2, Q: 4, n: 1, b: 1, r: 2, q: 4 };
  let balance = 0;
  let phase = 0;
  let pieces = 0;
  for (const row of rows) {
    let squares = 0;
    for (const ch of row) {
      if (ch >= "1" && ch <= "8") squares += Number(ch);
      else {
        squares++;
        if (ch !== "K" && ch !== "k") pieces++;
        balance += materialCp[ch] ?? 0;
        phase += phaseUnits[ch] ?? 0;
      }
    }
    if (squares !== 8) throw new Error("bad FEN rank width");
  }
  const stage = phase >= 20 ? "opening" : phase >= 10 ? "middlegame" : "endgame";
  return { side: parts[1], phase: stage, phaseUnits: phase, materialCp: balance, pieces };
}

// Same curve as web/client/engine.ts. cp is White POV; mate collapses to the cap, as Lichess does.
export function toWinPercent(kind, value) {
  const cp = kind === "mate" ? (value > 0 ? CP_CAP : value < 0 ? -CP_CAP : 0) : Math.max(-CP_CAP, Math.min(CP_CAP, value));
  return 100 / (1 + Math.exp(-WF * cp));
}

export function quantile(sorted, q) {
  if (!sorted.length) return NaN;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
}

export function median(values) {
  const s = [...values].sort((a, b) => a - b);
  return quantile(s, 0.5);
}

export function mean(values) {
  return values.reduce((a, b) => a + b, 0) / values.length;
}
