<p align="center">
  <img src="assets/novelty-engine-banner.jpg" alt="Novelty Engine — the engine behind Novelty" width="100%">
</p>

<p align="center">
  <a href="https://github.com/The-Insouciance/chess-novelty"><b>Novelty</b></a> ·
  <a href="https://github.com/Facug03/hemorook">Upstream: Hemorook</a> ·
  <a href="https://blood-lang.org/">The Blood language</a>
</p>

**Novelty Engine** is a Blood chess engine built for [Novelty](https://github.com/The-Insouciance/chess-novelty), a calm opening-study site. It checks lines, explains positions with an evaluation, and can play the other side at study-friendly strength, with a WebAssembly build for the browser.

It is a fork of [Hemorook](https://github.com/Facug03/hemorook) by Facundo Gonzalez, a chess engine written from scratch in [Blood](https://blood-lang.org/) with a neural network trained by its own trainer, also in Blood. Novelty Engine keeps that core and adapts it for the browser and for learning.

> [!IMPORTANT]
> This is a fork, not the original project. Hemorook's own site, Lichess bot, decision log, and strength measurements belong to upstream. Credit for the engine core goes there.

## Status

Early. The fork is renamed, synced with upstream, and relicensed for Novelty's changes (see [Licence](#licence)). The engine itself is still essentially upstream Hemorook.

Next, in order:

1. Build the WebAssembly version and vendor it into Novelty.
2. Wrap it so Novelty can load a position, ask for a move and evaluation, and cap strength/depth for study play.
3. Tune for learning: skill levels that feel like the rating on the label, not a grandmaster pretending.
4. Only then, maybe: retraining or search changes of our own.

## What is inside

| Part | What it does |
|---|---|
| `bitboard` `position` `movegen` | Magic bitboards and legal move generation, checked against known move counts |
| `search` `see` | Principal variation search with iterative deepening, pruning, reductions, and extensions |
| `nnue` `net_data` | A (768 → 1024) × 2 → 1 network with 8 output buckets, mirrored by the king, updated move by move |
| `tt` | A transposition table shared by every thread (Lazy SMP) |
| `uci` | The UCI protocol and the clock |
| `prep` `selfplay` `mix` `train` | Turns Lichess evaluations and self-play games into training data, and data into a network |
| `web/` | The same engine compiled to WebAssembly, wrapped in a Web Worker |

The native engine speaks UCI, so it also runs in Cute Chess, En Croissant, Banksia, or any other chess program. The browser build is not UCI: it exports position/state/search/perft for the web client.

## Build the native engine

You need Blood 0.0.25 on Apple silicon or x86-64 Linux with AVX2 and BMI2. The script downloads that exact version and checks its hash. Building also needs Clang 16 or newer: `xcode-select --install` on a Mac, `sudo apt install clang lld` on Ubuntu 24.04 or newer.

```sh
git clone https://github.com/The-Insouciance/novelty-engine && cd novelty-engine
scripts/get_blood.sh ~/blood-0.0.25 && export PATH=~/blood-0.0.25:$PATH
blood build --opt 3 --lto thin -o build/novelty-engine
build/novelty-engine bench             # the first number must match scripts/bench.expected
```

| UCI option | Default | |
|---|--:|---|
| `Hash` | 16 | Memory for the transposition table, in MB |
| `Threads` | 1 | Search threads |
| `Move Overhead` | 10 | Milliseconds each move loses on its way to the server or the interface |
| `Ponder` | false | Think on the opponent's time |

## Build for the web

Versioned releases attach the browser build as `novelty-<tag>.wasm` for Novelty to vendor pinned. [`web/`](web/README.md) is its source: building it needs Blood 0.0.25, `wasm-ld`, and Bun, and `./build.sh` in that folder outputs to `build/site`. The browser build is single-threaded with a smaller table, so it plays weaker than the native engine at equal thinking time. For a study tool, that is fine.

## Work on it

[`AGENTS.md`](AGENTS.md) has the working loop inherited from upstream. In short:

```sh
blood test --release            # move counts, position keys, exchanges, network, search
scripts/lint.sh                 # every static check
scripts/get_tools.sh            # match runner and opening book (Apple silicon, Linux x86-64)
scripts/sprt.sh NEW OLD         # does the change gain strength?
```

Upstream still moves fast, so sync the fork before starting work and keep Novelty-specific changes small and clearly marked. That keeps future syncs boring, which is what we want.

### Train the network

The full data set is 20 downloads that become 8 GB of positions. One is enough to try it. On Ubuntu, install
`python3-venv` first.

```sh
blood build hemorook.prep.main --opt 3 --lto thin -o build/prep
blood build hemorook.train.main --opt 3 --lto thin -o build/train
python3 -m venv train/.venv && train/.venv/bin/pip install numpy pyarrow
train/.venv/bin/python train/fetch.py 0 19                  # first and last download
cat train/data/evals_*.bin > train/data/all.bin
build/train train/data/all.bin nets/new.net 1024 600000 0.001 1 8   # units, steps, rate, king zones, threads
python3 scripts/embed.py nets/new.net                       # then build the engine again
```

On Linux, [`train/gpu`](train/gpu/src/main.blood) does the same on a graphics card, nine times faster on ours. It needs only the driver:

```sh
cd train/gpu && blood build --opt 3 -o ../../build/train-gpu && cd ../..
build/train-gpu train/data/all.bin nets/new.net 1024 600000 0.001 32 0.2   # 32 splits each batch; the result of a game counts for 0.2
```

The current network also learned from the engine's own games. To add some, before training:

```sh
blood build hemorook.selfplay.main --opt 3 --lto thin -o build/selfplay
blood build hemorook.mix.main --opt 3 --lto thin -o build/mix
build/selfplay 1 5000 60 > train/data/self.bin              # seed, positions a move, minutes; one core
build/mix 262144 train/data/all.bin train/data/self.bin > train/data/mixed.bin   # keeps that many for validation
```

- [`CONTRIBUTING.md`](CONTRIBUTING.md) explains how to change the engine and prove that the change helps.
- [`deploy/`](deploy/README.md) runs the bot on Lichess from any Ubuntu server.
- [`web/`](web/README.md) is the site: the same engine, compiled to WebAssembly.

## Credits

- [Facundo Gonzalez](https://github.com/Facug03) and [Hemorook](https://github.com/Facug03/hemorook), the engine this is forked from.
- [Blood](https://blood-lang.org/), the language. Neither Hemorook nor Novelty Engine is affiliated with its makers.
- [Lichess](https://database.lichess.org/#evals), for the open database of evaluated positions. Those evaluations were made by [Stockfish](https://stockfishchess.org/), and the network learned from them.
- [fastchess](https://github.com/Disservin/fastchess) and the Stockfish opening books, for the test matches.
- The [Chess Programming Wiki](https://www.chessprogramming.org/), where most of these ideas are written down.

## Licence

Modifications and additions in Novelty Engine are licensed under [Apache-2.0](LICENSE). The original Hemorook code remains under the [MIT licence](LICENSE-MIT), copyright Facundo Gonzalez. See [NOTICE](NOTICE) for the split.
