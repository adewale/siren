# Benchmarks on 0711abf

See [uncached and repeated rendering](CACHE-BENCHMARK.md) for the current paired results and [the Blood 0.0.30 rerun](PERFORMANCE.md) for the earlier targets. This page preserves the historical measurements.

The [README](../README.md#headless-rendering) compares 25 renderers on 247 shared drawings. The sample includes 112 flowcharts, compared with 114 in the full set of 522. The two portable implementations of Pele and Siren generated the same SVG bytes on this smaller sample. Other renderers produce different amounts of output and use different styling. A time on shared inputs cannot establish that the engines did equal work. [Trident](TRIDENT.md) measures a separate browser workload. The [earlier measurements](https://github.com/adewale/siren/blob/b00c499/docs/BENCHMARKS.md) include the custom-budget and unbundled factory experiments.

Two balanced experiments used the same 247 diagram IDs. In the [27-build comparison](data/performance/resources-all.json), portable Siren and Pele took 39.89 and 51.26 ms. In the [14-build comparison](data/performance/resources.json), the pair took 40.18 and 55.69 ms. The historical README table uses the former. Variation in the gap matters when comparing small patches.

See [timing provenance](data/performance/timing-provenance.json) for the measured revision, runner versions and harness hashes. Recheck the files with `python3 evaluation/timing-provenance.py` in a full checkout.

## How much does input order matter?

[1,342 browser inputs](data/performance/draw-order.json) include 662 distinct sources and 668 adjacent repetitions. Siren reused 634 successful previews. Moving even occurrences ahead of odd ones eliminated adjacent duplicates. This took render calls from 672 to 1,306 and text-width requests from 14,740 to 28,753. The browser performed 3,716 fresh Canvas measurements in both orders. The full results, including errors, had identical hashes after restoring input order. Run `node evaluation/draw-work.mjs --order` to check this independently of timings.

## First visit over HTTP

Each observation starts a new Chromium page and downloads the actual Brotli-compressed assets over loopback without an HTTP cache. No WAN delay was simulated. Columns through the second frame are cumulative milliseconds from import. We draw a simple flowchart, insert it into the DOM, check its geometry and wait for two animation frames. This approximates visibility. It does not measure the compositor.

<!-- browser-network -->
| Module | Brotli KiB | Import | First SVG | Second frame | Official | Repeat | Distinct | Separated | Shuffled |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Siren | 895.9 | 76.3 | 173.8 | 185.2 | 876.5 | 249.3 | 191.4 | 305.0 | 338.2 |
| Siren streaming | 826.3 | 131.0 | 174.7 | 183.7 | 896.0 | 238.6 | 164.0 | 269.7 | 275.6 |
| Siren b00c499 | 881.7 | 62.4 | 153.1 | 163.1 | 878.8 | 222.3 | 154.5 | 276.9 | 293.8 |
| Pele | 217.7 | 76.2 | 99.3 | 115.0 | 874.8 | 350.7 | 188.4 | 373.2 | 410.4 |
| Ondine | 501.8 | 64.9 | 82.3 | 106.2 | 619.9 | 189.0 | 87.7 | 162.4 | 173.5 |
<!-- /browser-network -->

Chromium reported **917,655 bytes** via `transferSize`. The compressed body measured 917,355 bytes. The remaining 300 bytes are the [standard header estimate](https://www.w3.org/TR/resource-timing-2/#dom-performanceresourcetiming-transfersize) for one response. Streaming reduced the body by about 8%. The median first SVG was within 1 ms of the single-file build. Against b00c499 the new portable body grew by 14,477 bytes and its first result took 20.7 ms longer. Five measurements per profile are too few to attribute the latency change to a particular commit.

On the first batch Siren and Pele were within 2 ms of each other. The [raw observations](data/performance/first-visit.json) show the repeat batch favors Siren. Ondine was quicker across these workloads. The distinct batch retained 644 successes and 18 rejections. The checks compare the actual failed indices with the reference, require complete SVG and consume dimensions, links and lengths. These totals cannot establish per-source byte equality across engines.

The last five columns time batches after the first diagram. Official, repeat, separated and shuffled each include 1,342 attempts with 36 rejections. Distinct uses each source once. Engines rotate through five positions. Workloads within each page run in the displayed order, so use the [controlled call counts](data/performance/draw-order.json) to distinguish warm-up from preview reuse. Each sample ends with an editor sequence covering a syntax error, a changed diagram and a return to the initial view.

## The 522 documentation examples

The [Node comparison](data/performance/node-ports.json) uses eight fresh processes per engine in balanced order with a fixed clock. Each worker imports the entry point, renders its first example and verifies every SVG against its own engine's expected hash. The verification pass warms the worker once before any benchmark loops. It then shuffles each of four warm-ups and seven timed batches. We report the median of process medians. The first-use timer starts after reading and hashing the module. It includes import and the first fixed agentflow example, excludes starting Node, and can benefit from the OS file cache. Clock options disable preview reuse. Previously validated sources can still reuse parse checks.

<!-- node-passes -->
| Node module | Import + first draw | Pass 1 | Pass 7 | Median batch |
| --- | ---: | ---: | ---: | ---: |
| Siren | 76.6 | 98.7 | 78.3 | 79.9 |
| Siren Node-API | 30.2 | 48.3 | 42.5 | 44.1 |
| Ondine | 53.5 | 111.2 | 40.2 | 61.7 |
| Pele | 52.9 | 120.2 | 111.1 | 118.0 |
<!-- /node-passes -->

The fastest build depends on how long the process runs. Ondine beat the Node binding in zero of eight first timed batches and five of eight seventh batches. In this same experiment standard Siren beat Pele in 54 of 56 paired batches. The seven-batch statistic is specific to this horizon.

## How warm-up affects the comparison

The [eight-family sample](data/performance/resources.json) measures a common set of 247 documentation examples. The [33-family sample](data/performance/resources-wide.json) drops one subset renderer and measures 521. The [resource harness](../evaluation/ports/resources/README.md) discards three passes, then takes the median of seven timed batches in each fresh process. Process peak RSS includes initialization. The output hash check runs in a separate process.

The wider panel has thirteen builds. Each appears once in each position across thirteen rounds. The middle two columns report timed passes 1 and 7 after the initial three warm-ups. Their medians are taken across processes. The batch column uses all seven timed passes, taking the median per process first. All times are milliseconds for 521 draws.

<!-- wide -->
| Renderer | Build | Pass 1 | Pass 7 | Batch | Peak RSS MiB |
| --- | --- | ---: | ---: | ---: | ---: |
| **Siren** | Node · WASM | 101.8 | 83.3 | 93.8 | 98.7 |
| Pele 1.13 | Node · JS | 146.5 | 126.4 | 121.8 | 114.8 |
| **Siren** | Node-API | 47.5 | 44.7 | 45.7 | 69.1 |
| Ondine | Node · fast WASM | 124.0 | 57.9 | 113.4 | 144.9 |
| Bezel | Node · Trident adapter | 146.4 | 62.8 | 73.0 | 398.9 |
| pele.mbt | Node · WASM | 244.4 | 225.8 | 237.1 | 128.8 |
| Nimaki | Node · JS | 1249.7 | 1207.2 | 1213.6 | 237.1 |
| **Siren** | Native Blood | 28.1 | 28.7 | 28.7 | 4.9 |
| pele-go (Broderick-Westrope) | Go | 69.6 | 76.0 | 69.9 | 15.7 |
| pele_dart | Dart AOT | 67.1 | 66.8 | 67.3 | 20.9 |
| Pelago (themeable) | Rust | 46.9 | 45.5 | 44.9 | 5.9 |
| Pelers | Rust | 46.7 | 46.9 | 48.4 | 8.8 |
| pele-rs (Hexuria) | Rust | 56.9 | 57.2 | 55.7 | 5.9 |
<!-- /wide -->

On the wider workload Ondine's median timed pass fell from 124.0 to 57.9 ms. Siren's portable build moved from 101.8 to 83.3 ms. The first and seventh pass give different answers to which was faster. The 521- and 522-input tests also use different drivers. On the wider resource panel the timed process starts with three warm-ups, each timed batch reads UTF-8 output lengths and the order is fixed within a process. The Node-only experiment uses an additional untimed verification pass, four warm-ups, per-batch shuffling and JavaScript string lengths. Do not interpret the difference in their scores as the marginal cost of adding one document.

## Why Ondine still wins in the browser

Ondine sends source through one compiled Rust path and reuses an arena. Siren also runs a public JavaScript grammar on most new inputs to preserve Pele's model and diagnostic behavior. The [grammar experiment](HOST-TRIALS.md#grammar-authority) found that bypassing it changed 2,853 diagnostics and accepted two invalid diagrams. The [earlier isolated controls](https://github.com/adewale/siren/blob/b00c499/docs/BENCHMARKS.md#why-ondine-still-wins-in-the-browser) also put the raw Blood factory behind Ondine, so dropping JS validation alone would not have closed that measured gap.

In the current HTTP samples Ondine loaded fewer bytes, reached the second frame sooner and completed the warm 662-source batch in 87.7 ms against 191.4 ms for portable Siren. Reusing previews cuts calls to Blood when inputs repeat. That cannot explain performance on unique inputs. These measurements do not isolate language, compiler, allocator or code generation as a single cause.

## Native rendering costs

The [paired layout experiment](data/performance/paired-layout.json) measured byte-equivalent work. On the documentation batch the median ratio was 1.004, with a bootstrap interval of 0.933 to 1.031. Even the comparison with the same executable ranged from 0.923 to 1.097. Count allocations and try workloads that specifically exercise changed algorithms before attributing small timing effects to a patch. [Command storage trials](LAYOUT-TRIALS.md) found lower peak retention with bounded scratch than with a scene-wide arena, while repeated unusually long paths favored the arena on allocation count.

## First result and memory

[The memory experiment](data/performance/churn.json) generated 6,400 distinct diagrams in four batches and forced collection between samples. The last two heap samples differed by 200 bytes. Intentionally retaining 1,600 drawings added 3,688,464 bytes of heap. The test does not exclude smaller leaks or characterize browser memory.

An oversized output was rejected, followed by a successful control draw. Linear memory grew from 512 KiB to 3,264 KiB and stayed allocated through the final sample. Peak RSS after recovery was 74.1 MiB. The later deliberately retained control reached 79.8 MiB. Heap, external allocations, linear memory and process RSS overlap. Never add them together.

## Delivery size

The [parser trial](HOST-TRIALS.md) cut the parser import by about 87% after bundling with esbuild. The complete renderer includes a grammar, Blood WASM and decompression. A known subset can avoid delivering unused families. A browser can compile a separate binary as it arrives. The [growth checks](../tests/payload.mjs) fail above 950 KiB gzip for the portable module or binary, 135 KiB for either external wrapper and [125 KiB for a parser consumer](../tests/parse-only.mjs). The separate **267 KiB** full-renderer goal is still unmet.

| Asset | Raw bytes | Gzip-9 | Brotli |
| --- | ---: | ---: | ---: |
| Portable Siren | 1,502,100 | 949,687 | 917,355 |
| Streaming wrapper | 381,609 | 132,156 | 108,899 |
| External WASM | 2,389,180 | 944,016 | 737,250 |
| Portable Pele | 729,332 | 276,067 | 222,939 |

The payload test and HTTP study use Node's gzip at level 9. The cross-language table uses Python's gzip at level 9 for all engines. These zlib builds produced 949,687 and 953,631 bytes respectively for the same portable module. Both values are above the goal. The actual HTTP body used Brotli.

The portable module already contains a compressed renderer. A single application should select one delivery path. Adding the external binary to the portable payload double counts the renderer.

## Reproduce

Use the directories from [the resource harness](../evaluation/ports/resources/README.md). Build the native, web and optional Node targets and run `node tests/corpus.mjs --report`. Use the [Ondine browser input](data/performance/ondine.json) with Trident’s prepared catalog. Set `BEFORE` to the [frozen baseline](data/baseline.json) JS file. Stop competing work while timing.

```sh
export TZ=UTC
node evaluation/isolated.mjs --addon --ondine "$P"
node evaluation/first-visit.mjs "$PREPARED" "$BEFORE"
node evaluation/draw-work.mjs --order
node --expose-gc evaluation/churn.mjs
```

After reviewing raw files under `dist` and their revision hashes, check the tables using `node evaluation/check-readme.mjs` and `node evaluation/network-report.mjs`. The [paired layout results](data/performance/paired-layout.json) have a different scope. Their random order, A/A controls and intervals are described in [engineering decisions](ENGINEERING.md#outcomes-of-the-proposed-trials).
