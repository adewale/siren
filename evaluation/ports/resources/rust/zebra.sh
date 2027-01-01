#!/usr/bin/env bash
set -euo pipefail
WORKER="$(cd "$(dirname "$0")" && pwd)/worker.rs"
mkdir -p bin
if [[ ! -f zebra.tgz ]]; then
    curl -fLsS https://codeload.github.com/entropysniper-app/zebra-mermaid/tar.gz/a003fd7b6a2b03b84546fd2296f7d53e6ad407c3 -o zebra.tgz
fi
echo 'c56e3518fad9057033654fff69ece591974398f6d3a071cc9f5eeacb5ac14eab  zebra.tgz' | sha256sum -c -
tar -xzf zebra.tgz
export CARGO_TARGET_DIR="$PWD/target" CARGO_PROFILE_RELEASE_LTO=false CARGO_PROFILE_RELEASE_PANIC=abort CARGO_PROFILE_RELEASE_CODEGEN_UNITS=16 CARGO_PROFILE_RELEASE_STRIP=symbols
cargo fetch --locked --manifest-path zebra-mermaid-*/Cargo.toml
cargo build --release --offline --locked -p zebra-mermaid --lib -j 1 --manifest-path zebra-mermaid-*/Cargo.toml
cc -O2 -c "$SIREN/evaluation/ports/extra-clock.c" -o clock.o
rustc --edition=2021 -Copt-level=3 -Cpanic=abort -Cstrip=symbols -L dependency=target/release/deps --extern zebra_mermaid=target/release/libzebra_mermaid.rlib --cfg 'feature="zebra"' -Clink-arg="$PWD/clock.o" -Clink-arg=-Wl,--wrap=clock_gettime "$WORKER" -o bin/zebra
