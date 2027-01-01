#!/usr/bin/env bash
set -euo pipefail
mkdir -p bin
cc -O2 -c "$SIREN/evaluation/ports/extra-clock.c" -o clock.o
for name in "$@"; do
  path=target/release
  cfg=$name
  lib=$name
  case "$name" in
    rust) path=target-subset/release; cfg=subset; lib=pele ;;
    hexuria) lib=pele ;;
    pelago|pelers) ;;
    *) echo "Unknown Rust worker $name" >&2; exit 1 ;;
  esac
  rustc --edition=2021 -Copt-level=3 -Ccodegen-units=16 -Cpanic=abort -Cstrip=symbols \
    -Clink-arg=clock.o -Clink-arg=-Wl,--wrap=clock_gettime \
    --cfg "$cfg" --extern "$lib=$path/lib$lib.rlib" -L "dependency=$path/deps" \
    probes/worker.rs -o "bin/$name"
done
