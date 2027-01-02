// Binned medians for checking nonlinearity/saturation of Stockfish cp on Novelty cp.
import { median } from "./lib.mjs";

export const NBINS = [
  { id: "[-1000,-600)", lo: -1000, hi: -600 },
  { id: "[-600,-300)", lo: -600, hi: -300 },
  { id: "[-300,-150)", lo: -300, hi: -150 },
  { id: "[-150,-50)", lo: -150, hi: -50 },
  { id: "[-50,50)", lo: -50, hi: 50 },
  { id: "[50,150)", lo: 50, hi: 150 },
  { id: "[150,300)", lo: 150, hi: 300 },
  { id: "[300,600)", lo: 300, hi: 600 },
  { id: "[600,1000]", lo: 600, hi: 1001 },
];

export function binsReport(rows) {
  const out = [];
  for (const b of NBINS) {
    const inBin = rows.filter((r) => r.novWhiteCp >= b.lo && r.novWhiteCp < b.hi);
    if (!inBin.length) continue;
    const medNov = median(inBin.map((r) => r.novWhiteCp));
    const medSf = median(inBin.map((r) => r.sfCp));
    const ratios = inBin.filter((r) => Math.abs(r.novWhiteCp) >= 30).map((r) => r.sfCp / r.novWhiteCp);
    out.push({
      bin: b.id,
      n: inBin.length,
      medianNoveltyCp: medNov,
      medianStockfishCp: medSf,
      medianRatio: ratios.length ? median(ratios) : null,
      ratioAtMedian: medNov ? medSf / medNov : null,
    });
  }
  return out;
}
