# Six native workers

Use the existing [port checkouts and Dart comparison package](../README.md) and [three Rust archives](../extra-README.md). Use the listed revisions, retain the Cargo lockfiles and check the downloaded archive hashes. These instructions assume the dependencies are already available locally. The workers were built on Linux x86-64 with Rust and Cargo 1.99.1, Go 1.27.3, Dart 3.13.7 and GCC 14.2.0.

Set the following absolute paths in a fresh scratch directory.

* `SIREN`, `GO_PORT`, `DART_PORT` and `RUST_PORT` point to the Siren, Broderick-Westrope, tkinnis and autistic-computer checkouts.
* `DART_CACHE` points at the Dart comparison package with `.dart_tool/package_config.json` mapping pele_dart to the pinned checkout and meta to 1.19.0.
* `PELAGO`, `HEXURIA` and `PELERS` point to the three extracted archives from lazy-mutex, hexuria and farhnkrnapratma.

```sh
export SIREN GO_PORT DART_PORT RUST_PORT DART_CACHE PELAGO HEXURIA PELERS TZ=UTC
mkdir -p probes
cp "$SIREN"/evaluation/ports/probes/* probes/
bash probes/build.sh
sha256sum bin/*
```

The programs are `go`, `dart`, `rust` (autistic-computer), `hexuria`, `pelago` (raw themeable output) and `pelers`. Dart uses CSS variables and an AOT executable with debug data saved separately. Go strips its symbols. Rust uses an optimized release profile with opt-level 3, 16 codegen units, panic abort, LTO disabled and stripped symbols. The [clock wrapper](../extra-clock.c) fixes real time inside each Rust executable while leaving monotonic time alone. All clocks and explicit options use noon UTC on 15 January 2026.

Feed each worker the same ordered stream of UTF-8 sources prefixed by unsigned little-endian 32-bit byte lengths. Close stdin after the last source. With `--verify`, the worker returns complete SVGs in the same framing. Check each digest against that engine's saved observation before invoking the timed mode. Any rejected input is fatal. The comparison is restricted to the shared successful inputs.

With no arguments each process reads the entire batch, runs three warm-ups and times seven passes using monotonic wall time. It emits one JSON record containing `times` in milliseconds and `bytes` per pass. Every pass checks the same total. Each call produces a full SVG. The timed work includes computing UTF-8 byte lengths, which requires encoding Dart strings while Go and Rust already hold UTF-8. Input decoding, verification I/O and report writing fall outside the inner timer.

Executable sizes include the worker and bundled runtime. They exclude shared system libraries and debug files. Peak process RSS includes startup, inputs and warm-up. These local native probes do not measure Trident, installation cost or standalone library sizes.
