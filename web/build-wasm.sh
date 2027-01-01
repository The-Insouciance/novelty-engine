#!/usr/bin/env bash
# Compiles the engine to web/build/site/novelty.wasm. The engine sources are copied, never edited:
# the exports need an `ffi` manifest that the native package has no use for.
set -euo pipefail
cd "$(dirname "$0")"
export PATH="$HOME/.blood/bin:$PATH"
if [ -z "${BLOOD_WASM_LD:-}" ]; then
    BLOOD_WASM_LD="$(command -v wasm-ld || true)"
    [ -n "$BLOOD_WASM_LD" ] || BLOOD_WASM_LD="$(brew --prefix lld)/bin/wasm-ld"
    export BLOOD_WASM_LD
fi
pkg=build/wasm-pkg
rm -rf "$pkg"
mkdir -p "$pkg/src" build/site
cp wasm/package.blood "$pkg/"
cp wasm/web.blood "$pkg/src/"
for f in bitboard position movegen see tt search nnue net_data uci; do cp "../src/$f.blood" "$pkg/src/"; done
cp ../book/book.blood ../book/book_data.blood "$pkg/src/"
cd "$pkg"
blood build hemorook --target wasm32-unknown-unknown --emit cdylib --opt 3 --lto thin -o ../site/novelty.wasm
ls -l ../site/novelty.wasm
