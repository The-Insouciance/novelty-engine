// Loads the pinned Novelty Engine wasm release for the calibration tools.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const ENGINE_VERSION = "0.5.0";
export const WASM_URL = "https://github.com/The-Insouciance/novelty-engine/releases/download/v0.5.0/novelty-v0.5.0.wasm";
export const WASM_SHA256 = "580bbe26ca77bf5093664b35f114e4ec55fba5cd4ff725acb54ea59136fbbd82";
export const DEFAULT_CACHE = path.join(path.dirname(fileURLToPath(import.meta.url)), ".cache", "novelty-v0.5.0.wasm");

export async function ensureWasm(file = DEFAULT_CACHE) {
  let bytes;
  try {
    bytes = await readFile(file);
  } catch {
    await mkdir(path.dirname(file), { recursive: true });
    const res = await fetch(WASM_URL);
    if (!res.ok) throw new Error("engine download answered " + res.status);
    bytes = Buffer.from(await res.arrayBuffer());
    const got = createHash("sha256").update(bytes).digest("hex");
    if (got !== WASM_SHA256) throw new Error("engine sha256 mismatch: " + got);
    await writeFile(file, bytes);
  }
  const got = createHash("sha256").update(bytes).digest("hex");
  if (got !== WASM_SHA256) throw new Error("engine sha256 mismatch: " + got);
  return bytes;
}

const OUT = 65536;
const enc = new TextEncoder();
const dec = new TextDecoder();

export async function loadEngine(bytes, hashMb = 16) {
  const { instance } = await WebAssembly.instantiate(bytes, {
    env: { host_now_ns: () => BigInt(Math.round(performance.now() * 1000)) * 1000n },
  });
  const x = instance.exports;
  x.__wasm_call_ctors?.();
  const h = x.nv_new(hashMb);
  if (h === 0n) throw new Error("the network did not load");
  const out = x.blood_alloc(OUT, 16) >>> 0;
  if (!out) throw new Error("out of memory");
  const lines = (size) => dec.decode(new Uint8Array(x.memory.buffer, out, size >>> 0)).split("\n");
  return {
    reset() { x.nv_reset(h); },
    position(fen, moves = []) {
      const b = enc.encode(fen + "|" + moves.join(" "));
      const at = x.blood_alloc(b.length, 16) >>> 0;
      if (!at) throw new Error("out of memory");
      new Uint8Array(x.memory.buffer, at, b.length).set(b);
      const err = x.nv_position(h, at, b.length);
      x.blood_free(at, b.length);
      if (err) throw new Error(err === 1 ? "bad FEN" : "illegal move");
    },
    state() {
      const [fen = "", status, check, legal] = lines(x.nv_state(h, out, OUT));
      return { fen, status, check: check === "1", legal: legal ? legal.split(" ").filter(Boolean) : [] };
    },
    search(depth, nodes) {
      const size = x.nv_search(h, depth, nodes, out, OUT);
      const [best = "", score = "", work = "", line = ""] = lines(size);
      const [kind, value] = score.split(" ");
      const [reached, visited] = work.split(" ");
      return { best, kind, value: Number(value), depth: Number(reached), nodes: Number(visited), line };
    },
    perft(depth) { return Number(x.nv_perft(h, depth)); },
  };
}
