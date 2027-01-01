# Resource measurements on shared diagrams

This experiment times synchronous conversion of Mermaid source into a complete headless SVG. It measures the actual API or native library linked into each worker. The separate [Trident study](../../../docs/TRIDENT.md) runs inside Chromium and tests a broader set of formats. The [compatibility study](../../../docs/PORTS.md) keeps unsuccessful results in its denominator.

## Build

To reproduce the historical 27-build panel, check out [0711abf](https://github.com/adewale/siren/tree/0711abf) with Blood 0.0.29 and the same Linux x64 toolchains as the [port study](../README.md). Use Node 24.19.0, Python 3.12 and a C compiler. Keep the runtime files from the verified build and run `npm run build:addon`. The driver checks the pinned Siren, Node-API, Pele, Bezel, Ondine, Nimaki and MoonBit assets. For a new pin, regenerate and review the corresponding reports first.

1. Run the [seven-engine comparison including Bezel](../README.md) with `P` as the Ondine npm directory and `BEZEL` the adapter file. `PELE` points at the reference checkout. Leave the reports in `dist/ports`.
2. Run the [two released artifacts](../portable.md) and [additional Rust libraries](../extra-README.md). Set `artifacts` and `rust_scratch` to the respective directories containing their observations.
3. Build the [six optimized native readers](../probes/README.md) in a fresh scratch directory `R`. Keep their executables in `$R/bin`.
4. In Siren, with all variables set to absolute paths, build the Blood worker in isolation and the Linux peak-memory observer. Keep the primary application unchanged.

```sh
set -eu
export TZ=UTC
mkdir -p "$R/blood"
git archive HEAD package.blood src | tar -xf - -C "$R/blood"
cp evaluation/ports/resources/siren.blood.in "$R/blood/main.blood"
(
  cd "$R/blood"
  blood check
  blood build siren.main --release -o ../bin/siren
  strip ../bin/siren
  blood test --engine native
)
cc -Wall -Wextra -Werror -O2 evaluation/ports/resources/peak.c -o "$R/bin/peak"

set -- --bin "$R/bin" --npm "$P" --release "$artifacts" --rust "$rust_scratch" --bezel "$BEZEL" --pele "$PELE"
python3 evaluation/ports/resources/measure.py "$@"
python3 evaluation/ports/resources/measure.py "$@" --wide
```

## Interpret the samples

* The first run uses the 247 of 522 documentation inputs all twelve renderers drew. The second excludes the eight-family Rust subset and uses the 521 remaining shared successes. Eligibility depends on successful rendering, regardless of equality with Pele. The two additional Siren builds use the same Siren expectations. The driver emits `dist/resources.json` and `dist/resources-wide.json`. Use `--check` to verify without timing.
* Verification compares every output against its own engine's stored SVG digest before measuring. The order of IDs, input bytes, reference outcomes and clock must match. A new panic, missing drawing or changed output stops the run. Additions and optimizations must pass the separate correctness checks too.
* Each round runs one fresh process per renderer in sequence. All see the same seeded permutation in that round. Each engine occupies every position once. Native workers run in process. The other workers use Node, including the Bezel adapter and the MoonBit plugin through its Typst byte protocol. Input loading, module initialization and output pipes are outside the timer. Each pass includes reading the UTF-8 length of every SVG, which costs more when it requires encoding a string. All passes must match the verified byte total.
* Report the median of process medians after three warm-ups and seven timed passes per process. The range covers the process medians. A fixed clock lets Siren reuse successful validation, while supplying options prevents whole-preview reuse. Every call still draws. This measures repeated inputs. Use the [cold and cache controls](../../../docs/BENCHMARKS.md) for first visits.
* The small C parent forks once and reads the worker's Linux `ru_maxrss` after exit. Peak RSS includes the language runtime, source data, initialization and warm-ups. Each report takes the median of the individual process peaks. This is a process footprint, with no baseline subtraction.
* Payload size is the sum of files needed for that build, both raw and compressed separately with gzip level 9. JS entries exclude the common Node executable and probe harness. Ondine includes its fast Node WASM and three JS modules. The Siren addon includes the fallback WASM. Bezel includes Trident's wrapper. MoonBit is the extracted plugin. Native entries include the optimized executable, its probe and statically linked dependencies, excluding shared system libraries. A native executable size cannot predict browser download size.

## All measured ports

Repeat the original build above. From separate scratch directories follow the pinned [Go](go/README.md), [Rust](rust/README.md), [earlier Pele 1.6 Rust](vijay/README.md) and [Kotlin](kotlin/README.md) recipes. Copy each resulting `bin/` into `"$R/bin/"` and Kotlin's `lib/` into `"$R/lib/"`. Use the same path for `R` throughout. Keep the original seven native workers and `peak` in place.

The [Zebra](https://github.com/entropysniper-app/zebra-mermaid/tree/a003fd7b6a2b03b84546fd2296f7d53e6ad407c3) library uses its upstream Cargo lock. The [Zig](https://github.com/DivyanshGolyan/pele-zig/tree/adf1f2b90af0e0fc616c0e01419bff219e7da648) probe calls `renderWithOptions` directly in ReleaseSafe mode. With the same Rust toolchain and Zig 0.17.1 on PATH, run the following from Siren. Both scripts check source archive hashes.

```sh
export TZ=UTC SIREN="$PWD" PELE
tools="$PWD/evaluation/ports/resources"
mkdir -p "$R/zebra" "$R/zig"
(cd "$R/zebra" && bash "$tools/rust/zebra.sh")
(cd "$R/zig" && bash "$tools/zig/build.sh")
cp "$R/zebra/bin/zebra" "$R/zig/bin/zig" "$R/bin/"
python3 "$tools/extend.py" --bin "$R/bin"
node tests/addon.mjs
python3 "$tools/measure.py" --bin "$R/bin" --npm "$P" --release "$artifacts" \
  --rust "$rust_scratch" --bezel "$BEZEL" --pele "$PELE" --all
```

1. `extend.py` checks all 5,790 ordered IDs, sources and Pele observations against the original reference digest. It preserves repeated inputs, counts draws on Pele rejections separately and checks all successful outputs again after removing refusals. Workers use zero-length frames for rejections. A recovered Go fault has an explicit record. A failed process, malformed frame, unexplained stderr or unstable digest fails the run. Detailed observations are local to `dist/ports/extension/`. To rerun one adapter, append its binary name.
2. `measure.py --all` selects only documentation examples every renderer produced, regardless of equality with Pele. Its separate verification process checks every output hash on that subset. The 5,790-case correctness scores for the original panel come from the existing pinned observations. The native Siren scores are also checked against the native CLI replay. `tests/addon.mjs` checks all four corpora plus the upstream suite against the standard module.
3. Each of four seeded engine permutations is followed by its reverse. Each fresh process loads its shuffled batch outside the timer, does three untimed passes and times seven. The eight batches have separate input hashes. The order within a process stays fixed. Each build gets the same eight orders of diagrams. The timer includes constructing a complete SVG and counting UTF-8 bytes. Python computes the median of process medians and median process peak. See `dist/resources-all.json` for every sample. Node and JVM optimization may continue during timing. The [longer Node comparison](../../../docs/BENCHMARKS.md) has a different warm-up schedule.
4. Kotlin sizes include the renderer and matching standard library, excluding the installed JVM and measurement driver. Native sizes include the worker. The MoonBit row measures the plugin loaded in Node and excludes a Typst installation. The Bezel wrapper embeds WASM. Python gzip level 9 compresses each file separately. The older Node reports use Node's zlib, which can produce slightly different byte counts for identical inputs.
5. Review the result and copy it into `docs/data/performance/resources-all.json`. Run `node evaluation/check-readme.mjs --write`, then `node evaluation/check-readme.mjs` to check the tables without a compiler or network connection. Rebuilding scripts or runtimes may change file digests. Check the pinned source, build options and output digests before accepting new measurements.
