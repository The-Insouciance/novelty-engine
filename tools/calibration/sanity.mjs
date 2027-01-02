#!/usr/bin/env node
// Checks the things that would silently poison calibration: wasm fingerprint, score sign on both
// sides of the board, 4-field eval-DB FEN parsing, and the eval DB's White-POV sign convention.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ensureWasm, loadEngine } from "./engine.mjs";
import { NODE_BUDGET, normalizeFen } from "./lib.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const bytes = await ensureWasm();
const engine = await loadEngine(bytes);
const failures = [];
const check = (ok, msg) => { console.log((ok ? "ok   " : "FAIL ") + msg); if (!ok) failures.push(msg); };

// 1. Bench fingerprint: same search tree as the v0.5.0 sources.
const src = await readFile(path.join(root, "src/uci.blood"), "utf8");
const block = src.match(/priv const BENCH: \[str; 12\] = \[([\s\S]*?)\r?\n\]/)?.[1] ?? "";
const fens = [...block.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
const expected = (await readFile(path.join(root, "scripts/bench.expected"), "utf8")).trim();
let bench = 0;
for (const fen of fens) { engine.reset(); engine.position(fen); bench += engine.search(12, 0).nodes; }
check(fens.length === 12 && String(bench) === expected, "bench nodes " + bench + " == " + expected);

// 2. Engine score sign is side-to-move POV; White POV after conversion.
const positions = [
  ["white up queen, white to move", "4k3/8/8/8/8/8/8/3QK3 w - - 0 1", 1],
  ["white up queen, black to move", "4k3/8/8/8/8/8/8/3QK3 b - - 0 1", 1],
  ["black up queen, white to move", "4k2q/8/8/8/8/8/8/4K3 w - - 0 1", -1],
  ["black up queen, black to move", "4k2q/8/8/8/8/8/8/4K3 b - - 0 1", -1],
];
for (const [label, fen, want] of positions) {
  engine.reset();
  engine.position(fen);
  const s = engine.search(0, NODE_BUDGET);
  const white = fen.split(" ")[1] === "w" ? s.value : -s.value;
  check((s.kind === "cp" || s.kind === "mate") && Math.sign(white) === want, label + ": side-to-move " + s.kind + " " + s.value + " -> White " + white);
}
engine.reset();
engine.position("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1");
const start = engine.search(0, NODE_BUDGET);
check(start.kind === "cp" && Math.abs(start.value) < 150, "start position near even: " + start.value);

// 3. Eval DB FENs omit halfmove/fullmove; normalized 4-field FENs must parse.
const dbFen = "7r/1p3k2/p1bPR3/5p2/2B2P1p/8/PP4P1/3K4 b - -";
engine.reset();
engine.position(normalizeFen(dbFen));
const st = engine.state();
check(st.status === "play", "4-field eval DB FEN parses as " + st.status);
check(normalizeFen(dbFen) === dbFen + " 0 1", "4-field FEN gets 0 1 counters");

// 4. Optional: eval DB cp is White POV. Material is only a rough check (tactics can overwhelm it);
// the sharp check is agreement with Novelty at both sides to move on evaluated positions.
const dataArg = process.argv.indexOf("--data");
if (dataArg >= 0 && process.argv[dataArg + 1]) {
  const rows = (await readFile(process.argv[dataArg + 1], "utf8")).split("\n").filter(Boolean).map(JSON.parse);
  const big = rows.filter((r) => Math.abs(r.materialCp) >= 500);
  const agree = big.filter((r) => Math.sign(r.sfCp) === Math.sign(r.materialCp) || r.sfCp === 0).length;
  const rate = big.length ? agree / big.length : 0;
  check(big.length > 0 && rate >= 0.75, "eval DB sign vs material (|material| >= 500): " + agree + "/" + big.length + " (" + (rate * 100).toFixed(1) + "%)");
} else {
  console.log("note: pass --data FILE to check the eval DB's rough material sign convention");
}
const evalArg = process.argv.indexOf("--eval");
if (evalArg >= 0 && process.argv[evalArg + 1]) {
  const rows = (await readFile(process.argv[evalArg + 1], "utf8")).split("\n").filter(Boolean).map(JSON.parse);
  for (const side of ["w", "b"]) {
    const strong = rows.filter((r) => r.side === side && r.status === "ok" && r.novKind === "cp" && Math.abs(r.novWhiteCp) >= 100);
    const agree = strong.filter((r) => Math.sign(r.sfCp) === Math.sign(r.novWhiteCp)).length;
    const rate = strong.length ? agree / strong.length : 0;
    check(strong.length > 0 && rate >= 0.95, "Stockfish/Novelty White-POV sign, " + side + " to move, |Novelty cp| >= 100: " + agree + "/" + strong.length + " (" + (rate * 100).toFixed(1) + "%)");
  }
} else {
  console.log("note: pass --eval FILE (after eval.mjs) for the sharp by-side sign check");
}
if (failures.length) { console.error("sanity failed: " + failures.length); process.exit(1); }
console.log("all sanity checks passed");
