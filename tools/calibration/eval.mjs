#!/usr/bin/env node
// Evaluates a sampled position file with the pinned Novelty wasm build at a fixed node budget.
//
// Usage:
//   node tools/calibration/eval.mjs --in tools/calibration/data/pilot.jsonl --out tools/calibration/data/pilot.eval.jsonl
//   node tools/calibration/eval.mjs --in ... --out ... --nodes 480000 --workers 8
import { readFile, writeFile } from "node:fs/promises";
import { availableParallelism } from "node:os";
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import path from "node:path";
import { ensureWasm, loadEngine } from "./engine.mjs";
import { NODE_BUDGET } from "./lib.mjs";

if (!isMainThread) {
  const { wasm, items, nodes } = workerData;
  const engine = await loadEngine(wasm);
  const results = [];
  for (const item of items) {
    const began = performance.now();
    try {
      engine.reset();
      engine.position(item.fen);
      const state = engine.state();
      if (state.status !== "play") {
        results.push({ i: item.i, status: state.status });
        continue;
      }
      const s = engine.search(0, nodes);
      const whiteValue = item.side === "w" ? s.value : -s.value;
      results.push({
        i: item.i,
        status: "ok",
        novKind: s.kind,
        novValue: s.value, // side to move POV
        novWhiteCp: s.kind === "cp" ? whiteValue : null,
        novMateWhite: s.kind === "mate" ? whiteValue : null,
        novBest: s.best,
        novDepth: s.depth,
        novNodes: s.nodes,
        elapsedMs: Number((performance.now() - began).toFixed(1)),
      });
    } catch (err) {
      results.push({ i: item.i, status: "error", error: err instanceof Error ? err.message : String(err) });
    }
  }
  parentPort.postMessage(results);
  process.exit(0);
}

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf("--" + name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : fallback;
};
const inFile = path.resolve(opt("in", "tools/calibration/data/pilot.jsonl"));
const outFile = path.resolve(opt("out", inFile.replace(/\.jsonl$/, ".eval.jsonl")));
const nodes = Number(opt("nodes", NODE_BUDGET));
const workers = Math.max(1, Number(opt("workers", Math.min(8, Math.max(1, availableParallelism() - 1)))));
const wasmPath = opt("wasm", undefined);
const bytes = await ensureWasm(wasmPath);

const lines = (await readFile(inFile, "utf8")).split("\n").filter((l) => l.trim());
const items = lines.map((line, i) => ({ ...JSON.parse(line), i }));
const chunks = Array.from({ length: workers }, () => []);
// Contiguous chunks keep each worker's bookkeeping simple; work is roughly uniform at fixed nodes.
const per = Math.ceil(items.length / workers);
for (let w = 0; w < workers; w++) chunks[w] = items.slice(w * per, (w + 1) * per).filter(Boolean);

const t0 = performance.now();
const results = new Array(items.length);
let done = 0;
let nextProgress = Math.max(1, Math.floor(items.length / 10));
await Promise.all(
  chunks.filter((c) => c.length).map(
    (chunk) =>
      new Promise((resolve, reject) => {
        const w = new Worker(new URL(import.meta.url), { workerData: { wasm: bytes, items: chunk, nodes } });
        w.on("message", (batch) => {
          for (const r of batch) {
            results[r.i] = r;
            done++;
            if (done >= nextProgress) {
              console.error("evaluated", done + "/" + items.length, "in", ((performance.now() - t0) / 1000).toFixed(1) + "s");
              nextProgress = Math.min(items.length, nextProgress + Math.max(1, Math.floor(items.length / 10)));
            }
          }
          resolve();
        });
        w.on("error", reject);
        w.on("exit", (code) => { if (code !== 0) reject(new Error("worker exited " + code)); });
      }),
  ),
);

const rows = items.map((item, i) => {
  const { i: _i, ...rec } = item;
  return JSON.stringify({ ...rec, ...results[i] });
});
await writeFile(outFile, rows.join("\n") + "\n");
const ok = results.filter((r) => r && r.status === "ok").length;
const errors = results.filter((r) => !r || r.status === "error").length;
const terminal = results.filter((r) => r && r.status !== "ok" && r.status !== "error").length;
const totalMs = Number((performance.now() - t0).toFixed(0));
console.log(JSON.stringify({ in: inFile, out: outFile, rows: rows.length, ok, errors, terminal, nodes, workers, totalMs, nodesPerSecond: Math.round((ok * nodes) / (totalMs / 1000)) }, null, 2));
