#!/usr/bin/env bash
set -euo pipefail
WORKER="$(cd "$(dirname "$0")" && pwd)/worker.zig"
mkdir -p bin
if [[ ! -f zig.tgz ]]; then
    curl -fLsS https://codeload.github.com/DivyanshGolyan/pele-zig/tar.gz/adf1f2b90af0e0fc616c0e01419bff219e7da648 -o zig.tgz
fi
echo '5d0a35bed5a99c6bad8102823c3d35178e382fc36dbd73da9fe74685821912c8  zig.tgz' | sha256sum -c -
tar -xzf zig.tgz
export ZIG_GLOBAL_CACHE_DIR="$PWD/zig-global" ZIG_LOCAL_CACHE_DIR="$PWD/zig-local"
zig build-exe -O ReleaseSafe -fstrip --dep pele -Mroot="$WORKER" -O ReleaseSafe -Mpele=pele-zig-adf1f2b90af0e0fc616c0e01419bff219e7da648/src/root.zig -femit-bin=bin/zig
