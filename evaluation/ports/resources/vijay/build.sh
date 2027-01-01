#!/usr/bin/env bash
# Run in a clean scratch directory with SIREN pointing at the Siren checkout.
set -euo pipefail
: "${SIREN:?set SIREN to the absolute path of the Siren checkout}"
[[ $# == 0 || ( $# == 1 && "$1" == vijay ) ]] || { echo "Usage: bash build.sh [vijay]" >&2; exit 2; }
probe=$(cd "$(dirname "$0")" && pwd)
root=$PWD
sha=37e044be98ea91431ac4f3f4de78bd1f55e9f4c8
digest=89cf024f072698d1f6c82afce67fca371fab436aa6f816de236c380652682f41
mkdir -p "$root/bin" "$root/others/vijay"
cd "$root/others/vijay"
if [[ ! -f source.tar.gz ]]; then
    curl -fLsS "https://codeload.github.com/vijayksingh/pele-rs/tar.gz/$sha" -o source.tar.gz
fi
echo "$digest  source.tar.gz" | sha256sum --check
tar -xzf source.tar.gz "pele-rs-$sha/Cargo.toml" "pele-rs-$sha/crates/pele"
cp "$probe/worker.rs" .
cp "$probe/vijay.lock" Cargo.lock
cp "$probe/Cargo.toml.in" Cargo.toml
export CARGO_TARGET_DIR="$PWD/target"
if [[ ${FETCH_ONLY:-0} == 1 ]]; then
    cargo fetch --locked --target x86_64-unknown-linux-gnu
    exit
fi
cc -O2 -c "$SIREN/evaluation/ports/extra-clock.c" -o clock.o
cargo rustc --release --offline --locked -j1 --bin vijay -- -Clink-arg="$PWD/clock.o" -Clink-arg=-Wl,--wrap=clock_gettime
cp target/release/vijay "$root/bin/vijay"
sha256sum "$root/bin/vijay"
