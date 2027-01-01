#!/usr/bin/env bash
set -euo pipefail
# Use one common optimized Cargo profile for the four Rust libraries.
export CARGO_PROFILE_RELEASE_OPT_LEVEL=3 CARGO_PROFILE_RELEASE_CODEGEN_UNITS=16
export CARGO_PROFILE_RELEASE_PANIC=abort CARGO_PROFILE_RELEASE_LTO=false
export CARGO_PROFILE_RELEASE_DEBUG=0 CARGO_PROFILE_RELEASE_STRIP=symbols
for port in PELAGO HEXURIA RUST_PORT PELERS; do
  set -- --locked
  if [[ "$port" = PELAGO && ! -f "$PELAGO/Cargo.lock" ]]; then set --; fi
  export CARGO_TARGET_DIR="$PWD/target"
  if [[ "$port" = RUST_PORT ]]; then export CARGO_TARGET_DIR="$PWD/target-subset"; fi
  cargo build --offline --lib --release -j2 "$@" --manifest-path "${!port}/Cargo.toml"
done
