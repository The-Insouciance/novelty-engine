#!/usr/bin/env node
// Streams the Lichess evaluation database and draws a fixed-seed, stratified sample.
//
// Usage:
//   node tools/calibration/sample.mjs --total 500 --seed 20261231 --out tools/calibration/data/pilot.jsonl
//   node tools/calibration/sample.mjs --total 5000 --seed 20261232 --out tools/calibration/data/main.jsonl \
//        --exclude tools/calibration/data/pilot.jsonl
//
// Only the selected prefix of the zstd stream is read; the 22.5 GB file is never saved.
import { createWriteStream } from "node:fs";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { Readable } from "node:stream";
import { createHash } from "node:crypto";
import { createZstdDecompress } from "node:zlib";
import path from "node:path";
import { BINS, binOf, normalizeFen, parseFen, quotas, rng, shuffle } from "./lib.mjs";

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf("--" + name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback;
};
const flag = (name) => args.includes("--" + name);
const URL_ = opt("url", "https://database.lichess.org/lichess_db_eval.jsonl.zst");
const total = Number(opt("total", 500));
const seed = Number(opt("seed", 20261231));
const streamLimit = Number(opt("stream-limit", 2000000));
const out = path.resolve(opt("out", "tools/calibration/data/sample.jsonl"));
const manifestOut = path.resolve(opt("manifest", out.replace(/\.jsonl$/, ".manifest.json")));
const excludePath = opt("exclude", "");
const FIT_SHARE = 0.8;
if (!Number.isInteger(total) || total <= 0) throw new Error("--total must be a positive integer");

const excluded = new Set();
if (excludePath) {
  for (const line of (await readFile(path.resolve(excludePath), "utf8")).split("\n")) {
    if (!line.trim()) continue;
    const rec = JSON.parse(line);
    excluded.add(normalizeFen(rec.sourceFen ?? rec.fen));
  }
}

const quota = quotas(total);
const pools = BINS.map(() => []);
const seen = BINS.map(() => 0);
const random = rng(seed);
let positionsRead = 0;
let positionsKept = 0;
let linesRead = 0;
let malformed = 0;
let skippedExcluded = 0;
let skippedMate = 0;
let skippedOutOfRange = 0;
let skippedBadFen = 0;

function candidate(rec) {
  if (!rec.fen || !Array.isArray(rec.evals) || !rec.evals.length) return null;
  // Deepest eval; break ties by knodes (then array order).
  let deepest = rec.evals[0];
  for (const ev of rec.evals) {
    if (ev.depth > deepest.depth || (ev.depth === deepest.depth && (ev.knodes ?? 0) > (deepest.knodes ?? 0))) deepest = ev;
  }
  const pv = deepest.pvs?.[0];
  if (!pv || typeof pv.cp !== "number" || pv.mate != null) return null;
  if (Math.abs(pv.cp) > 1000) return null;
  const bin = binOf(pv.cp);
  if (!bin) return null;
  return { pv, deepest, bin };
}

const t0 = Date.now();
const controller = new AbortController();
const res = await fetch(URL_, { signal: controller.signal });
if (!res.ok || !res.body) throw new Error("eval database answered " + res.status);
const sourceLength = Number(res.headers.get("content-length") ?? 0);
const lastModified = res.headers.get("last-modified") ?? "";
const etag = res.headers.get("etag") ?? "";
const raw = Readable.fromWeb(res.body);
const zstd = createZstdDecompress();
// Aborting a partially consumed stream surfaces as a content-length mismatch; ignore it after we stop.
raw.on("error", () => {});
zstd.on("error", () => {});
const stream = raw.pipe(zstd);
const decoder = new TextDecoder();
let buf = "";
let lineNo = 0;

outer: for await (const chunk of stream) {
  buf += decoder.decode(chunk, { stream: true });
  let nl;
  while ((nl = buf.indexOf("\n")) >= 0) {
    const line = buf.slice(0, nl);
    buf = buf.slice(nl + 1);
    lineNo++;
    if (!line.trim()) continue;
    linesRead++;
    let rec;
    try {
      rec = JSON.parse(line);
    } catch {
      malformed++;
      continue;
    }
    positionsRead++;
    const c = candidate(rec);
    if (c) {
      const bi = BINS.indexOf(c.bin);
      const rawFen = normalizeFen(rec.fen);
      if (excluded.has(rawFen)) {
        skippedExcluded++;
      } else {
        let info;
        try {
          info = parseFen(rawFen);
        } catch {
          skippedBadFen++;
          info = null;
        }
        if (info) {
          seen[bi]++;
          positionsKept++;
          const item = {
            fen: rawFen,
            sourceFen: rec.fen,
            sfCp: c.pv.cp,
            sfLine: c.pv.line ?? "",
            sfDepth: c.deepest.depth,
            sfKnodes: c.deepest.knodes ?? 0,
            sfPvs: c.deepest.pvs.length,
            side: info.side,
            phase: info.phase,
            phaseUnits: info.phaseUnits,
            materialCp: info.materialCp,
            pieces: info.pieces,
            bin: c.bin.id,
          };
          const k = quota[bi];
          if (pools[bi].length < k) pools[bi].push(item);
          else {
            const j = Math.floor(random() * seen[bi]);
            if (j < k) pools[bi][j] = item;
          }
          if (positionsRead >= streamLimit) break outer;
        }
      }
    } else {
      // classify the reason for the report
      if (rec.fen && Array.isArray(rec.evals) && rec.evals.length) {
        let deepest = rec.evals[0];
        for (const ev of rec.evals) if (ev.depth > deepest.depth) deepest = ev;
        const pv = deepest.pvs?.[0];
        if (!pv || pv.mate != null || typeof pv.cp !== "number") skippedMate++;
        else skippedOutOfRange++;
      }
    }
  }
}
stream.destroy();
raw.destroy();
controller.abort();

// Fixed-seed split: 80% fit, 20% holdout, stratified within each bin.
const splitRandom = rng(seed ^ 0x9e3779b9);
const rows = [];
for (let bi = 0; bi < BINS.length; bi++) {
  const pool = shuffle(pools[bi].slice(), splitRandom);
  const nFit = Math.round(pool.length * FIT_SHARE);
  pool.forEach((item, i) => rows.push({ ...item, split: i < nFit ? "fit" : "holdout" }));
}
await mkdir(path.dirname(out), { recursive: true });
const body = rows.map((r) => JSON.stringify(r)).join("\n") + "\n";
await writeFile(out, body);
const sha256 = createHash("sha256").update(body).digest("hex");

const manifest = {
  source: {
    url: URL_,
    contentLength: sourceLength,
    lastModified,
    etag,
    retrievedAt: new Date().toISOString(),
  },
  sampling: {
    seed,
    total,
    streamLimit,
    positionsRead,
    linesRead,
    fitShare: FIT_SHARE,
    bins: BINS.map((b, i) => ({ id: b.id, lo: b.lo, hi: b.hi, weight: b.weight, quota: quota[i], seen: seen[i], selected: pools[i].length })),
    filters: [
      "one position per JSON line; first PV of the deepest eval (max depth, tie max knodes)",
      "cp present and no mate score",
      "|Stockfish cp| <= 1000",
      "valid FEN; 4-field database FEN normalized by appending 0 1",
      "stratified reservoir per Stockfish cp bin; excluded earlier pilot FENs",
    ],
    excludedPilot: excluded.size,
    skipped: { malformed, excluded: skippedExcluded, mateOrNoCp: skippedMate, outOfRange: skippedOutOfRange, badFen: skippedBadFen },
    output: { file: out, sha256, rows: rows.length, fit: rows.filter((r) => r.split === "fit").length, holdout: rows.filter((r) => r.split === "holdout").length },
    elapsedSeconds: Number(((Date.now() - t0) / 1000).toFixed(1)),
  },
};
await writeFile(manifestOut, JSON.stringify(manifest, null, 2) + "\n");
console.log(JSON.stringify({ out, manifest: manifestOut, rows: rows.length, positionsRead, seen, elapsedSeconds: manifest.sampling.elapsedSeconds }, null, 2));
