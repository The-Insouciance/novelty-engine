// Typed wrapper over the wasm exports of wasm/web.blood: strings in, strings out.
interface Exports {
  memory: WebAssembly.Memory;
  __wasm_call_ctors?: () => void;
  blood_alloc(size: number, align: number): number;
  blood_free(at: number, size: number): void;
  nv_new(mb: number): bigint;
  nv_reset(h: bigint): void;
  nv_position(h: bigint, at: number, size: number): number;
  nv_state(h: bigint, out: number, size: number): number;
  nv_search(h: bigint, depth: number, nodes: number, out: number, size: number): number;
  nv_analyze_begin(
    h: bigint,
    depth: number,
    nodes: number,
    timeMs: number,
    multipv: number,
    moves: number,
    size: number,
  ): number;
  nv_analyze_step(h: bigint, out: number, size: number): number;
  nv_analyze_stop(h: bigint): void;
  nv_perft(h: bigint, depth: number): bigint;
}

export type Status = "play" | "checkmate" | "stalemate" | "material" | "fifty" | "repetition";

export interface State {
  fen: string;
  status: Status;
  check: boolean;
  /** Legal moves: UCI to standard notation. */
  legal: Record<string, string>;
  /** Moves played, in standard notation. */
  sans: string[];
}

export interface Thought {
  best: string;
  mate: boolean;
  /** Centipawns, or moves to mate, for the side that searched. */
  value: number;
  depth: number;
  nodes: number;
  line: string[];
}

export type ScoreKind = "cp" | "mate";

/** A score in centipawns or moves to mate. */
export interface Score {
  kind: ScoreKind;
  value: number;
}

export interface AnalysisLine {
  /** 1-based MultiPV rank. */
  rank: number;
  /** First move in UCI. */
  move: string;
  /** White's point of view. */
  score: Score;
  /** White's expected result, 0 to 100. */
  winPercent: number;
  /** Principal variation in UCI. */
  uci: string[];
  /** Principal variation in standard algebraic notation. */
  san: string[];
}

export interface AnalysisInfo {
  done: boolean;
  depth: number;
  nodes: number;
  timeMs: number;
  best: string;
  lines: AnalysisLine[];
}

export interface AnalysisOptions {
  depth?: number;
  nodes?: number;
  /** Hard cap in milliseconds. */
  timeMs?: number;
  /** Number of lines, 1 to 8. */
  multipv?: number;
  /** Only search these root moves (UCI). Empty means all legal moves. */
  searchMoves?: readonly string[];
  signal?: AbortSignal;
  /** Called after every depth, and once more when the search ends. */
  onInfo?: (info: AnalysisInfo) => void;
}

/** Turns a score for the side to move into one from White's point of view. */
export function toWhitePov(score: Score, sideToMove: "w" | "b"): Score {
  return sideToMove === "w" ? { kind: score.kind, value: score.value } : { kind: score.kind, value: -score.value };
}

/**
 * White's expected result in percent from a White-POV score.
 * Lichess's curve, with scores capped at ±1000 centipawns and mate mapped to the same cap
 * (about 97.5/2.5, not 100/0). Calibration in docs/calibration.md found Novelty's cp on the
 * same scale as Stockfish's (b = 0.990, 95% CI 0.977-1.004), so the Lichess constant stays.
 */
export function toWinPercent(score: Score): number {
  const capped = 1000;
  if (score.kind === "mate") return toWinPercent({ kind: "cp", value: score.value > 0 ? capped : score.value < 0 ? -capped : 0 });
  const cp = Math.max(-capped, Math.min(capped, score.value));
  return 100 / (1 + Math.exp(-0.00368208 * cp));
}

export const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
const OUT = 65536;
const words = (s: string | undefined) => (s ? s.split(" ").filter(Boolean) : []);

function parseAnalysis(lines: string[], sideToMove: "w" | "b"): AnalysisInfo {
  let done = false;
  let depth = 0;
  let nodes = 0;
  let timeMs = 0;
  let best = "";
  const out: AnalysisLine[] = [];
  for (const line of lines) {
    if (line.startsWith("pv ")) {
      const [left = "", right = ""] = line.split(" | ");
      const ws = words(left);
      const rank = Number(ws[1]);
      const kind: ScoreKind = ws[2] === "mate" ? "mate" : "cp";
      const value = Number(ws[3]);
      const move = ws[4] ?? "";
      const uci = ws.slice(5);
      const san = words(right);
      const white = toWhitePov({ kind, value }, sideToMove);
      out.push({ rank, move, score: white, winPercent: toWinPercent(white), uci, san });
      continue;
    }
    const [key, value] = words(line);
    if (key === "done") done = value === "1";
    else if (key === "depth") depth = Number(value);
    else if (key === "nodes") nodes = Number(value);
    else if (key === "time") timeMs = Number(value);
    else if (key === "best") best = value ?? "";
  }
  return { done, depth, nodes, timeMs, best, lines: out };
}

export class Engine {
  readonly #x: Exports;
  readonly #h: bigint;
  readonly #out: number;

  private constructor(x: Exports, mb: number) {
    this.#x = x;
    x.__wasm_call_ctors?.();
    this.#h = x.nv_new(mb);
    if (this.#h === 0n) throw new Error("the network did not load");
    this.#out = this.#alloc(OUT);
  }

  static async load(source: Response | BufferSource, mb = 16): Promise<Engine> {
    const mod =
      source instanceof Response ? await WebAssembly.compileStreaming(source) : await WebAssembly.compile(source);
    const { exports } = await WebAssembly.instantiate(mod, {
      env: { host_now_ns: () => BigInt(Math.round(performance.now() * 1000)) * 1000n },
    });
    return new Engine(exports as unknown as Exports, mb);
  }

  #alloc(size: number): number {
    const at = this.#x.blood_alloc(size, 16) >>> 0;
    if (!at) throw new Error("out of memory");
    return at;
  }

  #lines(size: number): string[] {
    return new TextDecoder().decode(new Uint8Array(this.#x.memory.buffer, this.#out, size >>> 0)).split("\n");
  }

  position(fen: string, moves: readonly string[]): void {
    const bytes = new TextEncoder().encode(`${fen}|${moves.join(" ")}`);
    const at = this.#alloc(bytes.length);
    new Uint8Array(this.#x.memory.buffer, at, bytes.length).set(bytes);
    const err = this.#x.nv_position(this.#h, at, bytes.length);
    this.#x.blood_free(at, bytes.length);
    if (err) throw new Error(err === 1 ? "bad FEN" : "illegal move");
  }

  state(): State {
    const [fen = "", status, check, legal, sans] = this.#lines(this.#x.nv_state(this.#h, this.#out, OUT));
    return {
      fen,
      status: status as Status,
      check: check === "1",
      legal: Object.fromEntries(words(legal).map((pair) => pair.split(":") as [string, string])),
      sans: words(sans),
    };
  }

  /** Searches to a depth or a node budget; 0 means no limit, so give at least one. */
  search(depth: number, nodes: number): Thought {
    const size = this.#x.nv_search(this.#h, depth, nodes, this.#out, OUT);
    const [best = "", score, work, line] = this.#lines(size);
    const [kind, value] = words(score);
    const [reached, visited] = words(work);
    return {
      best,
      mate: kind === "mate",
      value: Number(value),
      depth: Number(reached),
      nodes: Number(visited),
      line: words(line),
    };
  }

  /**
   * Searches depth by depth, yielding between depths so the caller can stream results and cancel.
   * At least one of depth, nodes or timeMs should be given.
   */
  async analyze(options: AnalysisOptions = {}): Promise<AnalysisInfo> {
    const { depth = 0, nodes = 0, timeMs = 0, multipv = 1, searchMoves = [], signal, onInfo } = options;
    const sideToMove = this.state().fen.split(" ")[1] === "b" ? "b" : "w";
    const text = new TextEncoder().encode(searchMoves.join(" "));
    const at = this.#alloc(Math.max(text.length, 1));
    if (text.length) new Uint8Array(this.#x.memory.buffer, at, text.length).set(text);
    const err = this.#x.nv_analyze_begin(this.#h, depth, nodes, timeMs, multipv, at, text.length);
    this.#x.blood_free(at, Math.max(text.length, 1));
    if (err) throw new Error("illegal search move");
    for (;;) {
      if (signal?.aborted) this.#x.nv_analyze_stop(this.#h);
      const size = this.#x.nv_analyze_step(this.#h, this.#out, OUT);
      if (!size) throw new Error("analysis output too large");
      const info = parseAnalysis(this.#lines(size), sideToMove);
      onInfo?.(info);
      if (info.done) return info;
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  reset(): void {
    this.#x.nv_reset(this.#h);
  }

  perft(depth: number): number {
    return Number(this.#x.nv_perft(this.#h, depth));
  }
}
