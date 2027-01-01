# Benchmarks

**The optional Linux Node binding beat Ondine on 522 repeated diagrams. The portable build still trails Ondine on a first pass through Trident.** For SVG on Trident, Siren took 799 ms, Pele 873 ms, Bezel 509 ms and Ondine 402 ms. All four completed the same 1,306 of 1,342 inputs. [Ranks, ranges and drawing quality](TRIDENT.md)

We tested [Siren 7446825](https://github.com/adewale/siren/tree/7446825) locally on Linux x64, Xeon Platinum 8573C, Node 24.19.0 and Chromium 154. The default module has the same digest in [Trident](data/performance/trident-ports.json), the [port comparison](data/performance/ports.json) and the [43-suite replay](data/replay.json). The [previous build](https://github.com/adewale/siren/tree/26cbe31) has the same digest as the earlier verified 00594e2. [Reproduction commands](../evaluation/README.md)

The [full comparison](../README.md#headless-rendering) covers headless calls, process memory, runnable file sizes and render decisions across 25 renderers. Use the [resource report](data/performance/resources-all.json) for per-process samples, artifact hashes and the IDs of the shared diagrams. The [port inventory](PORTS.md#which-implementations-count) explains platform exclusions and release differences.

On the 247 shared diagrams, pele-zig had the lowest median time and process peak (8.94 ms, 2.5 MiB). It drew 3,117 of the full 5,790. Among the builds that agreed with Pele on every acceptance decision, native Siren had the lowest median time and peak (9.85 ms, 3.6 MiB). The two timing ranges overlap. Native Siren's executable was 4,009 KiB raw, including the worker. Standard Siren had the smaller downloadable artifact of those two Siren builds. The table measures the Node build of Ondine and the Trident adapter for Bezel. Neither size predicts a minimum browser download.

## How warm-up affects the comparison

The [eight-family sample](data/performance/resources.json) measures a common set of 247 documentation examples. The [33-family sample](data/performance/resources-wide.json) drops one subset renderer and measures 521. The [resource harness](../evaluation/ports/resources/README.md) discards three passes, then takes the median of seven timed batches in each fresh process. Process peak RSS includes initialization. The output hash check runs in a separate process.

The wider panel has thirteen builds. Each appears once in each position across thirteen rounds. The middle two columns report timed passes 1 and 7 after the initial three warm-ups. Their medians are taken across processes. The batch column uses all seven timed passes, taking the median per process first. All times are milliseconds for 521 draws.

<!-- wide -->
| Renderer | Build | Pass 1 | Pass 7 | Batch | Peak RSS MiB |
| --- | --- | ---: | ---: | ---: | ---: |
| **Siren** | Node · WASM | 100.5 | 79.9 | 89.7 | 99.4 |
| Pele 1.13 | Node · JS | 154.2 | 111.0 | 117.0 | 121.1 |
| **Siren** | Node-API | 45.4 | 42.0 | 43.2 | 64.5 |
| Ondine | Node · fast WASM | 109.7 | 49.1 | 103.9 | 139.1 |
| Bezel | Node · Trident adapter | 127.2 | 63.1 | 74.5 | 316.0 |
| pele.mbt | Node · WASM | 229.9 | 219.3 | 226.9 | 135.2 |
| Nimaki | Node · JS | 1149.4 | 1099.5 | 1099.5 | 234.4 |
| **Siren** | Native Blood | 27.3 | 26.9 | 27.2 | 4.9 |
| pele-go (Broderick-Westrope) | Go | 64.2 | 67.0 | 63.5 | 15.9 |
| pele_dart | Dart AOT | 62.2 | 60.5 | 62.0 | 21.1 |
| Pelago (themeable) | Rust | 46.5 | 46.3 | 46.5 | 5.9 |
| Pelers | Rust | 42.9 | 43.5 | 42.9 | 8.9 |
| pele-rs (Hexuria) | Rust | 57.3 | 56.8 | 56.9 | 6.0 |
<!-- /wide -->

Warm-up still matters. In the 521-case experiment, Ondine's median across processes fell from 110 ms on the first timed pass to 49 ms on the seventh. Siren fell from 100 to 80 ms. Reporting only the median over all seven passes would hide that reversal. The separate experiment below verifies every result inside the worker, gives it four more warm-up passes, shuffles each pass and consumes JS string lengths instead of counting UTF-8 bytes. Use that experiment for sustained Node performance and [Trident](TRIDENT.md) for browser exports.

## The 522 documentation examples

Median time in milliseconds to render the full shuffled batch. All calls include the same fixed clock, which disables preview reuse. The two headless emoji differences remain in the workload. Ondine uses its own typography and theme.

| Workload | Pele 1.13 | Siren | Siren Node-API | Ondine 0.0.3 |
| --- | ---: | ---: | ---: | ---: |
| [Node, default parser limits](data/performance/node-ports.json) | 111.94 | 80.02 | **42.79** | 48.32 |
| [Node, custom parser limit](data/performance/custom-limit.json) | 119.25 | 130.55 | **86.57** | — |
| [Chromium, default parser limits](data/performance/browser-profile.json) | 101.10 | **93.60** | — | — |
| [Chromium, custom parser limit](data/performance/browser-limit.json) | **117.15** | 146.95 | — | — |

The Node test verifies every SVG against its own engine's saved hash before timing, then uses four warm-ups and seven timed batches per fresh process. Eight orders put each engine in each position twice. The binding won all eight pairs against Ondine’s fast Node compiler, spending 11.4% less time at the median. Import through first drawing took 29.1 ms for the binding, 48.4 ms for Ondine, 49.3 ms for Pele and 69.0 ms for portable Siren. The native binding calls a Blood library directly. It avoids WASM compilation and the WASM input and output buffers on this workload. Custom callbacks can still load the fallback module.

Siren can remember up to 1,024 successful validations within 262,144 UTF-16 code units. The custom limit of `50001` bypasses both validation reuse and the simple-source shortcut. The three-engine Node control uses all six process orders. Siren WASM beat Pele in all eight default rounds and lost all six custom rounds. The native binding won both comparisons with Pele in every round. In Chromium all 522 outputs matched Pele. After three warm-ups, Siren won eight of twelve default pairs and none with the custom limit. A dash means unmeasured.

## How much does input order matter?

The [Agentic Mermaid review](AGENTIC-MERMAID.md#a-benchmark-result-that-depends-on-order) replaces adjacent repeated inputs with the same occurrences in a different order. On fresh browser pages, 672 Blood drawing calls became 1,306. The [recorded results](data/performance/draw-order.json) have the same output digest, including errors, after restoring the original order. This diagnostic counts work separately from elapsed time. It leaves Trident's ranking intact.

## Why Ondine still wins in the browser

The [seven-round diagnostic](data/performance/ondine.json) uses the same 1,342 inputs and Ondine browser binary as Trident. Each scenario gets a fresh page in each round. After 30 warm-up calls, we time three traversals in order, then a fourth on just the 662 distinct source strings. The last column is warm. All rows had the same 36 failures in full passes and the same 18 on unique inputs. Times below are median milliseconds for synchronous batches. Trident times individual exports separately.

| Browser path | First | Second | Third | Unique, warm |
| --- | ---: | ---: | ---: | ---: |
| Ondine | 467.5 | 191.7 | 139.0 | 72.3 |
| Previous Siren | 914.8 | 267.9 | 233.7 | 121.4 |
| Siren | 739.2 | 226.6 | 174.0 | 132.4 |
| Siren with forced redraw | 907.2 | 263.3 | 213.0 | 111.0 |
| Siren streaming entry | 663.2 | 213.4 | 144.3 | 119.1 |
| Blood factory alone | 672.5 | 235.0 | 185.4 | 94.5 |
| Public JS parse alone | 254.1 | 111.9 | 89.7 | 37.4 |

* **Reuse explains much of the measured improvement.** Passing `{}` forces a redraw. The first traversal took 907.2 ms in that mode and 739.2 ms with ordinary `render(text)`. The default path beat the previous build on all seven first passes. It lost to Ondine in all seven. On unique inputs the default median rose from 121.4 to 132.4 ms. We saw no consistent advantage for fresh drawings.
* **The host does real work.** [Untimed counters](data/performance/draw-work.json) recorded 634 successful previews without a new Blood draw. Width requests across the WASM boundary fell from 28,753 to 14,740. Canvas still measured 3,716 strings in both first passes. All return values and diagnostics had the same digest with the clock fixed. Ondine uses fixed text advances and made a different drawing on every headless example. Adopting those widths would change wrapping and dimensions.
* **The public grammar costs time.** Most new Siren sources go through JS for Pele-compatible diagnostics, then Blood for layout. Ondine uses a single compiled Rust path with a resettable arena. Even the smaller Blood factory, which skips the public grammar and forces redraws, trailed Ondine. The size-oriented Ondine WASM is 1.48 MB versus Siren’s 2.36 MB. The controls also change initialization, cache state and compilation work. Subtracting their times cannot assign a precise cost to each cause.
* **A large-output fix helps other workloads.** A 120-message sequence now requests 242 widths instead of 484 when its output crosses the 32 KiB buffer. No successful headless DaveBench draw crossed that threshold. [Implementation details and rejected experiments](BASALT.md)

## Native rendering costs

[Ten paired runs on one CPU](data/performance/serialization.json) compare 26cbe31 with 739b489, the final native drawing code in this study. The later changes affect JS and delivery. Each sample uses a new process. We verified identical bytes before measuring total render CPU with [this script](../evaluation/blood-serialization.py).

| Inputs | Median CPU per draw before → after | Median paired reduction | Heap bytes allocated per pass before → after |
| --- | ---: | ---: | ---: |
| 522 documentation diagrams | 41.04 → 38.62 µs | 6.8% | 32,337,552 → 30,388,000 |
| 114 flowcharts from those docs | 22.80 → 20.42 µs | 10.8% | 4,206,159 → 3,446,095 |
| 16 synthetic labelled chains | 285.02 → 210.66 µs | 25.6% | 15,619,392 → 11,960,352 |

Writing numbers, labels and shapes into the destination buffer and borrowing route interiors saved 10,861 heap allocations and 491 buffer copies per documentation pass. The chain test stresses the changed code. It overstates the gain for a mixed workload.

## First result and memory

[Five fresh processes per build](data/performance/memory.json) each rendered the 520 byte-identical examples three times. This separate experiment measures retained memory above the pre-import baseline after two forced collections. First result includes import and excludes process startup. Peak RSS covers the whole process. Memory columns overlap.

| Build | First result | Retained JS heap | Retained RSS | Peak RSS |
| --- | ---: | ---: | ---: | ---: |
| Pele | 48.19 ms | 13.71 MiB | 59.20 MiB | 94.20 MiB |
| Previous Siren | 116.62 ms | 7.10 MiB | 62.80 MiB | 96.58 MiB |
| Siren embedded | 89.86 ms | 7.02 MiB | 64.93 MiB | 98.54 MiB |
| Siren `/node` | 53.83 ms | 6.59 MiB | 57.31 MiB | 91.33 MiB |
| Siren Node-API | 27.55 ms | 5.90 MiB | 26.65 MiB | 60.07 MiB |

The embedded build reached its first result sooner and retained 2.13 MiB more RSS than the previous build. JS heap alone misses this cost. For a Node service, [load the binary directly](USAGE.md#browser-and-node) to skip base64 and decompression. The local Linux addon needs a 4,184,440-byte shared library plus a 376,152-byte wrapper and a 2,363,495-byte fallback on disk.

## Delivery size

| Browser payload, gzip level 9 | Pele | Previous Siren | Siren |
| --- | ---: | ---: | ---: |
| Full public module | 276,067 B | 1,064,729 B | 934,660 B |
| Pie only | 25,435 B | 145,126 B | 146,506 B |
| Flowchart and pie | 67,308 B | 382,153 B | 365,606 B |

The full module shrank 12.2% with Zstandard. It is still 3.39 times Pele’s size. The pie subset grew by 1,380 bytes. [Build both selections](../tests/subset.mjs) to compare equivalent imports. The new [browser entry](USAGE.md#static-pages-and-streaming) can stream and independently cache the WASM. At gzip level 9 its 130,179-byte wrapper and 928,317-byte binary together cost more on first download than the embedded build. For static sites [compile ahead of time](../js/compile.mjs) to ship just the SVG.

The `--opt 3` build takes 1,343,116 bytes compressed. Both it and the addon [passed the fixed-input comparisons](../tests/speed.mjs) on 7,915 cases. The [addon suite](../tests/addon.mjs) also checks workers and fallback. These variants did not receive a separate 43-suite replay. [Earlier speed-build timings](https://github.com/adewale/siren/blob/26cbe31/docs/BENCHMARKS.md) refer to earlier binaries.
