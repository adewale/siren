# Native Rust workers

Each adapter reads Mermaid source and returns the public library's SVG. It leaves identifiers, CSS, links, precision and whitespace unchanged. The build script pins each public GitHub revision and checks its archive SHA-256 before extraction. It does not alter the library source.

| Worker | Source revision | Call |
| --- | --- | --- |
| limurs | [firede/limu-rs](https://github.com/firede/limu-rs/tree/62dec0109df66aa43c5c6ff23c31d83bb3fa8166) | `limu::layout` followed by `limu::scene::svg::render`, default themeable SVG |
| fermaid | [tenyi/fermaid](https://github.com/tenyi/fermaid/tree/a20b17901d7e5ce4ca5381b9225d85374cd66894) | `fermaid::render`, default CSS variables |
| nexmoe | [nexmoe/pele-rs](https://github.com/nexmoe/pele-rs/tree/06674734b52c31275659d2a38bfadf621210eb98) | `pele_rs::render`, default CSS variables |
| rune | [osmelmora/rune-pele](https://github.com/osmelmora/rune-pele/tree/d539dcd9a5cb4c0f8f9000caf5fed3bfdc701a41) | `pele_core::render`, public SVG API without the Rune GUI |
| typst | [vini-fda/pele_typst](https://github.com/vini-fda/pele_typst/tree/e9da75f741a4b3b27b6a398dd4a8ccc374fa9ce7) | Native `pele_rs::render`. The project targets Pele 1.12.0. This does not exercise the Typst plugin host. |

Limu Rust (docs/design.md), Rune (scripts/pele-pin.txt) and Nexmoe (NOTICE) target Pele 1.13.0 at 3a2f075. Fermaid (NOTICE) follows Pele 1.9.0 at e7f092a. Nexmoe started from Fermaid v0.5.1. Treat their results as related implementations.

Use a fresh scratch directory on Linux x86-64. Set `SIREN` to the Siren checkout and `PROBE` to the directory containing this README, both absolute paths. Tools used here are Cargo and Rust 1.99.1, a GNU-compatible linker, GCC, curl, tar and sha256sum.

```sh
export SIREN PROBE TZ=UTC
set -- limurs fermaid nexmoe rune typst
FETCH_ONLY=1 bash "$PROBE/build.sh" "$@"
bash "$PROBE/build.sh" "$@"
```

The first command retrieves dependencies. To repeat a build without network access, keep the Cargo cache and the verified archives in `others/<name>/source.tar.gz`. Each worker has its own scratch Cargo project and target directory. Optimized release builds use opt-level 3, 16 codegen units, panic abort, no LTO and stripped symbols. The application lockfiles retain the original versions and checksums of the crates in each worker's dependency graph while omitting unrelated workspace packages and development dependencies.

The Siren linker wrapper fixes real time to 1768478400000 ms, noon UTC on 15 January 2026. Each binary asserts that value at startup. The adapters also set each explicit clock option, except that Rune's public SVG entry point already fixes the same parity clock. Monotonic time is unchanged.

Run `bin/<name>` with an ordered stream of UTF-8 sources on stdin. Each frame starts with an unsigned little-endian 32-bit byte length. Close stdin at the end.

* `--corpus` writes one frame per source with SVG bytes or a zero-length payload on a library rejection. Supply all 5,790 examples in documents, drawing, Trident and Mermaid 13 order, preserving duplicates. A missing SVG root, panic, truncated frame or other runtime fault invalidates the run. The worker reports a one-based frame index on stderr for rendering panics. Check exit status, stderr, frame count and trailing data.
* `--verify` writes the same framed SVGs for a successful batch. A rejection is fatal. Compare every digest with the worker's saved output before timing.
* With no argument each process loads the batch once. It warms up three passes and times seven passes of source parsing, layout and SVG generation. It checks the same total output bytes after every pass and emits one JSON record with `times` in milliseconds and `bytes` per pass. The timer excludes input decoding and output I/O.
