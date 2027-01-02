# Performance after the four optimisation trials

For [uncached rendering, cache hits and matched peer results](CACHE-BENCHMARK.md), use the newer study. The warm numbers here include repeated drawings.

[Measured renderer 35b6d48](https://github.com/adewale/siren/tree/35b6d48544a2497739641a7cceec4fb613b715fa) · [Samples](data/performance/four) · [Previous measurements](PERFORMANCE-cdfb11e.md) · [Other ports](../README.md#headless-rendering) · [Compatibility](verification.md)

**Four of eight original targets passed.** Warm Node throughput and Trident PNG joined the two passes from [cdfb11e](PERFORMANCE-cdfb11e.md). The native throughput margin is extremely small. The main gain comes from reusing work on recurring sources. [Ondine won every first visit](#first-and-recurring-visits) in Node and finished the browser SVG batch faster. The [README](../README.md#how-siren-compares) gives the peer medians. No observation in the [43 compatibility suites](verification.md) changed.

See [compact graphs and direct layout](COMPACT.md#final-comparison) for the latest browser and flowchart timings. The [first flowchart study](SHARED-MODEL.md) isolates the cost of sharing the validated graph, compares a pre-sized SVG writer with the previous writer, and tests arena storage. The eight-budget table below stays tied to its original measurement build.

## Eight original budgets

The [original thresholds](../PLAN.md) apply to the complete portable module and the native worker. The optional Linux addon is a separate build. `node evaluation/status.mjs --require-targets` checks the actual samples and fails on a miss. Use `--seven` or `--historical` to verify archived reports. The historical column is from the [original campaign](RELEASE.md#measured-goals). Results across dates also reflect host variation.

<!-- outcome -->
| Operation | Goal | 0711abf then | 35b6d48 now | Result |
| --- | ---: | ---: | ---: | ---: |
| Node first draw, ms | < 49.3 | 76.57 | 61.26 | Missed |
| Node portable, 522, ms | < 48.3 | 79.95 | 9.25 | Met |
| Trident SVG, ms | < 402 | 765.20 | 643.70 | Missed |
| Trident PNG, s | < 10.06 | 11.06 | 9.95 | Met |
| Portable gzip-9, KiB | ≤ 267 | 931.28 | 924.29 | Missed |
| Node peak RSS, 247, MiB | < 82.2 | 83.08 | 78.89 | Met |
| Native, 247, ms | < 8.94 | 9.96 | 8.9356 | Met |
| Native peak RSS, MiB | < 2.5 | 3.62 | 3.72 | Missed |
<!-- /outcome -->

## What changed

| Change | Evidence and limits |
| --- | --- |
| Share successful validation and drawing work | The [registry](../js/registry.mjs) remembers successful static checks. When a source recurs, the [binding](../js/siren.mjs) can keep its immutable raw drawing. New sources still need validation and a first draw. Returned objects and links are always fresh. |
| Reduce the embedded module | The [packer](../tools/payload.mjs) keeps literals outside the initializer, compresses the browser decoder and sizes the native decompression buffer. The [syntax generator](../tools/model-binding.mjs) escapes wide characters. We dropped full link-time optimisation after exploratory peak readings rose by roughly 20 MiB. |
| Reuse layout storage | [Rank snapshots and placement scratch](../evaluation/rank-storage/README.md) live for a single graph. On 522 diagrams, buffer copies fell from 6,309 to 5,400. Across the shared 247 they fell from 3,248 to 2,467. Peak RSS also includes code pages and process startup. |
| Profile the complete PNG pipeline | The [paired diagnostic](PNG.md) verifies all successful SVG and PNG digests, image dimensions, byte counts and all failures. Trident still times every export, including browser conversion. |

### What the size target would require

The [build breakdown](data/performance/four/footprint.json) compares the same all-family entries with Node’s compressor. Raw embedded bytes went from 1,492,392 to 1,450,295. Node gzip-9 went from 949,378 to 942,880. The original budget uses Python gzip-9 on the shipped files, shown below. The standalone binary itself grew 573 bytes. Its compiled code section alone occupies 721,283 bytes under Zstandard level 19. Even removing the complete JavaScript wrapper would leave the current compressed renderer far above 267 KiB. Reaching that target requires reducing generated code across families. A subset or a separately fetched binary would change the measurement.

### Where first-draw time goes

The [startup trace](data/performance/four/startup.json) follows one agentflow in a fresh Node process, alternating the current and previous embedded modules in 12 pairs. It observes the actual zlib lookup and WebAssembly constructors. Prepare includes grammar work and any lazy initialisation before unpacking. Unpack includes loading zlib, decoding base64 and decompressing. Host covers binding setup between compilation and instantiation. Draw includes remaining host work and rendering. Each column is a median, so columns need not sum to total. The clock hooks are confined to this diagnostic.

<!-- startup -->
| Node ms | Import | Prepare | Unpack | Compile | Host | Instance | Draw | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Siren | 24.87 | 6.36 | 9.27 | 7.37 | 0.80 | 0.39 | 15.29 | 69.00 |
| Siren cdfb11e | 22.92 | 9.65 | 12.79 | 6.65 | 0.84 | 0.39 | 15.19 | 71.25 |
<!-- /startup -->

Unpacking fell from 12.79 to 9.27 ms, but the embedded import still took 24.87 ms. Even removing the entire unpack phase from the median instrumented run would leave startup over budget. The external entry bypasses this phase. Use the uninstrumented first-draw column below for comparisons.

## First and recurring visits

[Why Ondine wins on new documents](RENDER-PATHS.md) compares the public and raw paths with identical Siren WASM, swaps the two released Ondine binaries and shows when repeated visits recover startup costs.

[This study](data/performance/four/visits.json) starts a new process per engine in each of eight balanced rounds. Each visit shuffles all 522 distinct sources. Import is separate and there is no earlier call to the renderer. Each engine must reproduce its own expected SVGs on every visit. The [driver](../evaluation/visits.mjs) checks all 183,744 results outside the timer. It keeps outputs only until verification and samples process RSS and used JS heap after two forced collections. These figures include inputs and the harness. Peak RSS comes from a separate experiment.

<!-- visits -->
| Node build | Import ms | Visit 1 ms | Visit 2 ms | Visits 5–11 ms | RSS MiB | Heap MiB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Siren embedded | 22.32 | 481.27 | 126.04 | 9.46 | 105.45 | 14.00 |
| Siren cdfb11e | 22.56 | 489.01 | 110.21 | 71.10 | 108.88 | 12.30 |
| Pele | 32.31 | 444.85 | 191.38 | 121.65 | 180.97 | 20.74 |
| Ondine fast | 2.31 | 301.22 | 135.16 | 47.06 | 139.03 | 5.76 |
<!-- /visits -->

**Ondine won every first visit.** Siren took 481.27 ms to draw all 522 once after import, against Ondine’s 301.22 ms. The earlier Siren took 489.01 ms. On visit two Siren beat Ondine in five of eight pairs but lost to the previous Siren in all eight. On visit three it beat both in every pair. Admission on a successful repeat spares one-off inputs the cost of retaining their SVGs. It also defers much of the benefit until the third visit.

The repeated result came with a cost. Median retained JS heap rose from 12.30 to 14.00 MiB relative to cdfb11e. Median post-collection process RSS fell from 108.88 to 105.45 MiB. These different measures can move independently. The warmed timings describe repeated previews. They do not estimate throughput on 522 new files.

The [validation map](../verification/Validation.md) holds up to 1,024 entries and 262,144 UTF-16 code units of source. The separate [recurring cache](../verification/Recurring.md) admits at most 1,024 source and response pairs, 65,536 code units each and 2,097,152 in total. These are logical text limits. An entry can be evicted from either map. Edited models, Gantt clocks and custom measurements require independent work. Font changes invalidate previews and registration retires validation keys. A non-default parse limit forces the full path. The [grammar bypass experiment](HOST-TRIALS.md#grammar-authority) showed why skipping validation of unfamiliar inputs would break compatibility.

## Node and native

On the 247 shared diagrams, portable Siren took 5.32 ms per warm pass against 37.05 ms for Ondine. All eight paired rounds favoured Siren. These inputs revisit a bounded working set. Native Blood recomputes every layout and does no cross-document reuse. Its median was 8.935596 ms, inside 8.94 ms by just 4.4 microseconds. Four of eight process medians exceeded the goal. The median portable Node peak was 78.89 MiB, with two of eight processes over 82.2 MiB. Native peak memory remained above 2.5 MiB.

<!-- paired-wins -->
| Siren faster than | 247 portable / 8 | 522 portable / 12 | 522 addon / 12 |
| --- | ---: | ---: | ---: |
| Ondine | 8 | 12 | 12 |
| Pele | 8 | 12 | 12 |
| Siren 0711abf | 8 | 12 | 12 |
<!-- /paired-wins -->

The [shared panel](data/performance/four/current.json) uses the same 247 inputs as the historical table. It contains 112 flowcharts and covers eight families. The [driver](../evaluation/ports/resources/current.py) verifies the SVG digests of every engine first. Each fresh process takes three warm-up passes and seven timed passes over one shuffle, counting UTF-8 bytes. Four permutations and their reversals give eight processes per engine. We report the median process median and median peak RSS. Python gzip level 9 compresses each asset separately. The Ondine payload here is its **fast Node compiler**, distinct from the smaller browser module.

<!-- paired -->
| Build | 247 ms | Peak MiB | Raw KiB | gzip KiB |
| --- | ---: | ---: | ---: | ---: |
| Siren | 5.32 | 78.89 | 1416.30 | 924.29 |
| Siren 0711abf | 37.33 | 82.58 | 1466.89 | 931.28 |
| Pele | 48.64 | 102.43 | 712.24 | 267.08 |
| Ondine | 37.05 | 126.22 | 3600.47 | 1239.04 |
| Bezel | 43.80 | 315.96 | 6190.84 | 2000.62 |
| Siren native | 8.94 | 3.72 | 3995.41 | 1946.89 |
<!-- /paired -->

The [522-document study](data/performance/four/node-current.json) covers all 33 families. It uses 12 balanced runs per build. First draw starts at import in a fresh Node process, with files already read for verification. It ends when the first agentflow SVG returns. It excludes process startup. Next comes a full output check and four warm-up passes, then seven timed, separately shuffled passes counting JavaScript string lengths. All times below are milliseconds. Do not subtract the 247-input and 522-input times to estimate per-document cost.

<!-- node-passes -->
| Node build | First draw | Pass 1 | Median | Pass 7 |
| --- | ---: | ---: | ---: | ---: |
| Siren embedded | 61.26 | 11.10 | 9.25 | 8.44 |
| Siren external WASM | 51.77 | 11.10 | 9.67 | 8.91 |
| Siren Linux addon | 27.17 | 8.49 | 8.60 | 7.74 |
| Siren 0711abf | 73.91 | 98.83 | 85.43 | 79.11 |
| Pele | 49.71 | 120.07 | 115.44 | 104.41 |
| Ondine fast | 51.78 | 102.36 | 49.57 | 44.36 |
<!-- /node-passes -->

These are repeated visits after warm-up. The old and new Siren builds use identical output fingerprints. Ondine has its own expected bytes. The two Node protocols count different units and cover different mixes of inputs.

## Bun and Node

[Installed package checks](data/performance/four/access.json) ran 7,915 inputs through both entries in each runtime. Every decision and all 7,146 successful result objects matched. One of 769 rejections varied in JSON error wording. The pinned Pele module reproduced it on the same runtimes. The error code, line and column agreed. The [access guide](ACCESS.md) includes commands and the exact input.

The CLI column covers ten full process launches with one small input, stdin, result collection and teardown. The other columns are milliseconds per 522 examples, with two warm processes and five samples apiece. They have a different warm-up schedule from the table above.

<!-- runtime -->
| Runtime | CLI launch + SVG | External WASM | Embedded | Pele |
| --- | ---: | ---: | ---: | ---: |
| node 24.19.0 | 106.27 | 10.38 | 8.66 | 97.28 |
| bun 1.4.2 | 89.52 | 8.51 | 9.01 | 123.26 |
<!-- /runtime -->

Bun launched the CLI sooner and finished the repeated external-module batch faster. Node finished the embedded batch slightly sooner. The [later development archive](PREVIEW.md#what-we-tested) also passed [offline CLI, types and browser checks](../tests/package.mjs) using explicitly supplied bytes.

## Browser

[Fresh HTTP pages](data/performance/four/first-visit.json) downloaded Brotli bodies on loopback without HTTP caching. Five rotations balanced position. Import, first SVG and second frame are cumulative milliseconds. The five remaining columns are elapsed milliseconds per batch. Official and repeat use Trident order, distinct uses 662 unique sources, separated moves even occurrences ahead of odd ones, and shuffled uses a fixed seed. The original 1,342 occurrences include 668 adjacent repeats. This is a separate sensitivity check, outside the Trident rankings.

<!-- browser-network -->
| Module | Brotli KiB | Import | First SVG | Second frame | Official | Repeat | Distinct | Separated | Shuffled |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Siren | 895.2 | 66.1 | 163.0 | 170.6 | 767.3 | 222.2 | 134.4 | 213.9 | 75.1 |
| Siren streaming | 826.5 | 115.1 | 134.6 | 149.1 | 755.8 | 208.9 | 143.0 | 230.1 | 76.5 |
| Siren 0711abf | 895.9 | 67.4 | 143.6 | 152.0 | 779.5 | 228.8 | 142.8 | 242.9 | 256.7 |
| Pele | 217.7 | 85.6 | 109.8 | 120.6 | 806.8 | 299.0 | 154.9 | 272.4 | 339.9 |
| Ondine | 501.8 | 57.1 | 77.5 | 99.2 | 539.2 | 171.5 | 74.4 | 137.9 | 146.8 |
<!-- /browser-network -->

Siren beat Ondine on the last shuffled deck, 75.1 versus 146.8 ms. Ondine won on the earlier four decks. Streaming reduced Siren’s first SVG from 163.0 to 134.6 ms. The same page ran these decks in fixed order after the official workload. Even the distinct deck revisits sources. These figures describe warm sessions. They cannot isolate the effect of caching from compiler warm-up.

### Trident

The [local Trident comparison](data/performance/four/trident-ports.json) uses the [Siren adapter](https://github.com/adewale/trident/pull/109). We reran DaveBench for all four engines sequentially with the same input hashes, three attempts per format and persistent browser APIs. Each completed the same 1,306 of 1,342 exports. Four failures were also rejected by the reference. Trident ranks first by minimum completions and groups overlapping time ranges. [Archived comparison](#archived-readme-and-native-peer-tables) gives the medians.

<!-- ranks -->
| Trident | Labels / 127 | SVG rank | SVG range, ms | PNG rank | PNG range, s |
| --- | ---: | ---: | ---: | ---: | ---: |
| Siren | 126 | 3 | 610.0–666.1 | 2 | 9.87–10.16 |
| Pele | 125 | 4 | 744.9–817.0 | 2 | 9.90–10.28 |
| Ondine | 124 | 1 | 382.9–466.9 | 1 | 8.85–9.23 |
| Bezel | 125 | 2 | 486.7–600.0 | 2 | 10.22–11.88 |
<!-- /ranks -->

Siren finished the SVG batch 17% sooner than Pele but took 64% longer than Ondine. For PNG, Ondine’s slowest run was faster than Siren’s fastest. Siren and Bezel have disjoint ranges. Both overlap Pele, so Trident groups all three in second place. Two of Siren’s three PNG runs finished under the absolute goal. The [instrumented breakdown](PNG.md) cannot establish that a change to Siren caused the change in end-to-end PNG time.

The [timing samples](data/performance/four/trident-time.json) and the installed-package comparison use the same npm archive. Its SHA-256 is `989315c915c3405a8301f8fbfc23250c83c28ebfcbe8f812854ee5fbb1110043`. The later README update is outside this timing capture.

The separate label observer inspects 127 drawings. Siren earned 126 correct verdicts. The remaining case used the excluded ZenUML family. All 126 retained SVGs matched the 0711abf capture byte for byte. We recaptured Siren and reused the pinned peer captures for labels. The structure observer passed 75 topology checks and 91 layout checks. The one missing drawing counts as a failure on both axes. Another 39 topology and 34 layout checks remained unassessed. An unknown observation cannot establish a drawing defect. Label credit alone cannot show that a return arrow or a connector is present. See [the observer review](TRIDENT.md).

The [paired drawing check](data/performance/four/drawing.json) found 122 byte matches between Siren and Pele on 126 common SVGs. [All 13 layout metrics](data/performance/four/trident-layout.json) agreed on jointly assessed cases. Out of 72 selected flowcharts, coverage varied from 5 to 67 per metric. Only five had a joint label and marker overlap assessment. The [visible-ink observer](data/performance/four/trident-visibility.json) fully observed 67 Siren cases and 63 Pele cases, with 63 jointly observed. It classified another 58 Siren drawings as unassessed and encountered one observation error. No drawing was available for ZenUML. None of these partial checks proves visual equivalence.

One [structure observation](data/performance/four/observer-replay.json) for drawing dbc553f665d05c10 expired after eight seconds and again at 60 seconds. Pele and Siren returned identical SVGs. The retained Pele observation also exceeded both deadlines. Both topology and layout stay unassessed. A useful Trident change would record the time spent in individual observation stages and avoid repeating identical analysis when the source, output, observer, profile and environment digests all match. Timing runs must still execute every export.

### Mermaid Fidelity

The unmodified [Trident version policy](https://github.com/adewale/trident/blob/2e0df3ef766f06a89a5445261f6981f31126c92a/unified/mermaid-fidelity/views/reviewed-versions.mjs#L24-L39) has no review for the new archive and revision. The official result for this build is **blocked**, including all 4,844 scored callbacks. We kept that verdict. The prior reviewed score belongs to the [previous candidate](TRIDENT.md#mermaid-fidelity).

We ran the 352 selected files against the same Mermaid 12.3.0 control. The [raw comparison](data/performance/four/fidelity-raw.json) found no changes across files in test status, pre-stack failure messages, setup refusals, recorded operations, calls or rejections. Three files had different full stack traces. Both versions had 20 files marked missing by Trident and the same 6,364 audited callbacks. Vitest reported 3,407 passes, 2,957 failures, 73 skips and 2 todos in both. Those raw counts include unsupported surfaces and setup limitations. They do not constitute a passing fidelity score. With both local runs and their original files retained, [recheck the receipts](../evaluation/fidelity-observations.py) using the two output directories.

## Compiler and allocation trials

The [previous writer trial](../evaluation/output-allocations/README.md) reduced allocations in SVG emission. The new [storage trial](../evaluation/rank-storage/README.md) isolates crossing reduction and placement with identical output on both batches. The native memory goal concerns process peak, so even a successful reduction in scratch buffers may have little effect on it.

The [compiler study](data/performance/current/flags.json) used the older ca30294 sources and Blood 0.0.29 to isolate build options from the code changes. Each control reproduced every SVG in the 522-document suite before timing the shared 247. We alternated five processes forward and backward for six rounds. Timing varied even between copies of the same binary. We kept the default release mode. Full link-time optimization (LTO) with the speed setting increased peak memory, and optimizing for the smallest binary missed both native thresholds.

<!-- flags -->
| Release flags | 247 ms | Peak MiB | Binary KiB |
| --- | ---: | ---: | ---: |
| Default | 11.23 | 3.80 | 4012.9 |
| --opt 3 | 10.52 | 3.67 | 4012.9 |
| --opt 3 --lto full | 10.10 | 3.91 | 4206.6 |
| --opt s --lto full | 10.80 | 3.30 | 3117.6 |
| --opt z --lto full | 12.50 | 2.84 | 2359.0 |
<!-- /flags -->

To repeat the [flag study](../evaluation/native-flags.py), install the [native worker](../evaluation/ports/resources/siren.blood.in) as main.blood in a temporary copy of the historical sources. Build the release default as siren and the four variants with --release and the flags shown. Name the variants s-3, s-3full, s-sfull and s-zfull, respectively. Strip all five workers. Supply the directory as --workers, the original documents-Siren.json as --documents, the Pele checkout as --pele, the Linux peak helper as --peak and an output path as --out.

We also tried Binaryen 130 on the old 2,389,180-byte WASM. The O3 and Oz variants produced 2,347,588 and 2,259,720 bytes and matched results for 7,915 factory inputs. Contended exploratory samples gave insufficient evidence of a speedup. We left the build dependency and the extra transform out. None of those byte counts is a compressed delivery measurement.

## Repeat the comparison

Use clean, separate checkouts of the measured revision, cdfb11e (`PREVIOUS`) and 0711abf (`BEFORE`). Build the older one with its original compiler. Use [the current toolchain](USAGE.md) for 35b6d48 and cdfb11e. Use the diagnostics in the current repository with the measured build as working directory (`TOOLS` is the absolute path to the current evaluation directory). Run the reviewed and strict checks separately and keep their report directories. See the [port workers](../evaluation/ports/resources/README.md), [Trident driver](TRIDENT.md#reproducing-the-checks) and [evaluation instructions](../evaluation/README.md) for the native worker, peak helper, reference checkout and frozen browser operands.

```sh
export TZ=UTC
npm run build:addon
python3 evaluation/ports/resources/current.py --pele "$PELE" --ondine "$PEERS/node_modules/ondine" --bezel "$BEZEL" --before "$BEFORE/dist/index.js" --peak "$PEAK" --native "$NATIVE"
node evaluation/isolated.mjs --addon --ondine "$PEERS" --previous "$BEFORE/dist/index.js"
node "$TOOLS/startup.mjs" "$PREVIOUS/dist/index.js"
node "$TOOLS/footprint.mjs" "$PREVIOUS/dist"
node evaluation/visits.mjs --previous "$PREVIOUS/dist/index.js" --ondine "$PEERS"
node evaluation/access.mjs
node evaluation/first-visit.mjs "$ONDINE_BROWSER" "$BEFORE/dist/index.js"
node evaluation/trident-ports.mjs "$PELE_RUN" "$SIREN_RUN" "$ONDINE_RUN" "$BEZEL_RUN" "$TRIDENT"
```

The Node study expects the prior verified `dist/ports/documents-Ondine.json` from the [peer comparison](../evaluation/ports/README.md). Use a quiet machine. Files in `dist/` are new observations. Review the input identities, build hashes, completeness and individual failures before copying them into a new report. To check this publication from saved samples, run `node evaluation/status.mjs`, `node evaluation/network-report.mjs --current` and, after building the web module, `node evaluation/scorecard.mjs`.
