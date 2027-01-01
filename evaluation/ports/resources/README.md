# Resource measurements on shared diagrams

This experiment times synchronous conversion of Mermaid source into a complete headless SVG. It measures the actual API or native library linked into each worker. The separate [Trident study](../../../docs/TRIDENT.md) runs inside Chromium and tests a broader set of formats. The [compatibility study](../../../docs/PORTS.md) keeps unsuccessful results in its denominator.

## Build

Use a clean checkout with Blood 0.0.29 and the same Linux x64 toolchains as the [port study](../README.md). Use Node 24.19.0, Python 3.12 and a C compiler. Keep the runtime files from the verified build and run `npm run build:addon`. The driver checks the pinned Siren, Node-API, Pele, Bezel, Ondine, Nimaki and MoonBit assets. For a new pin, regenerate and review the corresponding reports first.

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
