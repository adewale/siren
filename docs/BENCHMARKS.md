# Benchmarks

The standard Siren module took **24% less time** than Pele in the repeated-input Node test. When we bypassed validation reuse, it took **28% more time**. The optional native build beat both in each experiment. The default module is still 3.86 times the size of Pele's over gzip.

We compared Pele 1.13.0 and [Siren 00594e2](https://github.com/adewale/siren/tree/00594e2) on Linux x64, Xeon Platinum 8573C, Node 24.19.0 and Chromium 154. The [harness](https://github.com/adewale/siren/tree/c31cba5/evaluation) verifies the same Siren module digest as the [43-suite comparison](data/replay.json) and [Trident](TRIDENT.md). [Reproduction commands](../evaluation/README.md) include the optional addon, CPU profile and memory controls. All measurements ran locally.

## The 522 documentation examples

Each warm batch calls the public API on the entire corpus in a seeded shuffle. The isolated Node experiment starts a fresh process for each engine in each round. It verifies the 522 SVG hashes for that engine, then runs four warm-ups and seven timed batches. We report the median of six process medians. All six process orders occur once. The two emoji differences remain in this workload.

| Median per batch | Pele | Siren WASM | Siren Node-API |
| --- | ---: | ---: | ---: |
| [Node, default options](data/performance/isolated.json) | 118.49 ms | 89.65 ms | 45.68 ms |
| [Node, custom parser budget](data/performance/custom-limit.json) | 115.24 ms | 147.27 ms | 91.41 ms |
| [Chromium, default options](data/performance/browser-profile.json) | 127.25 ms | 121.05 ms | — |
| [Chromium, custom parser budget](data/performance/browser-limit.json) | 146.85 ms | 199.40 ms | — |

Siren WASM won six of six Node pairs with defaults and one of six with the custom budget. The addon won all six in both experiments. Chromium measured twelve alternating rounds after three warm-ups. The default browser results split six wins each, so the lower median gives little evidence of a consistent advantage. All 522 browser draws matched exactly with Canvas measurement.

In a [shared Node process](data/performance/timing.json), medians were 135.61 ms for Pele and 97.74 ms for Siren. Individual calls took 179 versus 129 µs at the median and 720 versus 499 µs at p95. These samples include per-call timing and share a heap. Use the isolated results for the main comparison.

## Why the result changes

* Siren uses a JS grammar to validate source and expose public models. Blood independently parses and draws. With default parser limits it reuses up to 1,024 successful validations within a budget of 262,144 UTF-16 code units. Provider changes clear them. No SVG or public model is reused. The control gives all engines `limit: 50001`. Both Node runs verify the same output hashes. This isolates the cost on a repeated corpus. It cannot predict hit rates for an editor or a stream of new inputs.
* The [CPU profile](data/performance/profile.json) uses the 520 exact headless examples. Wall time fell from 130.80 ms for the [prior module](https://github.com/adewale/siren/tree/ca8cb60) to 82.06 ms, with improvements in 11 of 12 paired rounds. The raw Blood factory took 67.55 ms. It skips the public JS grammar and diagnostics. Rendering pre-parsed models took 70.92 ms in Siren and 66.55 ms in Pele. Siren still reconstructs built-in graphs from their retained source.
* The Linux addon calls a Blood static library through Node-API for headless rendering. It avoids WASM compilation and the JS-to-WASM buffer transfer. It still copies strings, and compiler and allocator differences also affect timings. Custom metrics and inline callbacks use WASM. The [addon checks](../tests/addon.mjs) compare 7,915 results and exercise workers and fallback.
* The [first browser traversal](data/performance/browser-start.json) is a separate experiment. Each of six fresh pages per engine imports the module and warms up on 30 inputs. The next three passes in source order took 530, 197 and 162 ms in Pele and 729, 179 and 138 ms in Siren. A short warm-up can substantially change the comparison.

## Trident and the other ports

The [four-engine DaveBench run](TRIDENT.md#davebench) uses a separate 1,342-input workload. All engines completed the same 1,306. SVG medians were 424 ms for Ondine, 482 ms for Bezel, 899 ms for Pele and 985 ms for Siren. Trident tied the first two and tied the last two on overlapping ranges. [Drawing Correctness](TRIDENT.md#drawing-correctness) put Siren first with 126 correct results.

## First result and memory

[Five fresh Node processes per engine](data/performance/memory.json) ran three passes over the same 520 exactly matching inputs. First result includes module import and excludes process startup. Retained values are median increases over the pre-import baseline after two forced collections. Peak RSS includes the whole process. These measures overlap.

| Median | Pele | Siren embedded | Siren `/node` | Siren Node-API |
| --- | ---: | ---: | ---: | ---: |
| Import and first render | 50.82 ms | 100.39 ms | 69.54 ms | 30.08 ms |
| Retained JS heap | 13.62 MiB | 7.12 MiB | 6.53 MiB | 5.86 MiB |
| Retained RSS | 60.60 MiB | 62.70 MiB | 56.37 MiB | 28.01 MiB |
| Peak RSS | 97.84 MiB | 96.25 MiB | 92.30 MiB | 62.00 MiB |

The embedded build retained slightly more process memory despite using less JS heap. For Node servers, [load the binary directly](USAGE.md) to avoid base64 decoding and inflation. The optional Linux addon had the smallest footprint on these headless inputs. Callback-heavy applications may also load its fallback.

## Optional speed build

[Ondine](PORTS.md#engineering-decisions) ships different binaries for speed and size. Siren now offers `npm run build:speed` for workloads with repeated draws. The [experiment](../evaluation/README.md#compare-blood-optimization-levels) changes Blood's optimization level from `--opt z` to `--opt 3`. The full public module grows from 1,064,729 to 1,636,785 bytes compressed, a 54% increase.

In a [separate paired profile](data/performance/speed-profile.json), the 520 exactly matching Node renders took 93.88 ms for the standard build (`before` in the report) and 79.63 ms for the speed build (`siren`). The speed build won 11 of 12 rounds. In its [own Chromium run](data/performance/speed-browser.json) with all 522 examples, the speed build took 95.75 ms and Pele took 117.20 ms. The speed build won ten of twelve rounds. The standard browser measurement was collected separately.

In a [separate DaveBench run](data/performance/speed-trident.json), the [speed build at f8e6c8a](data/performance/speed-artifact.json) completed the same 1,306 examples in both formats. SVG took 954 ms and PNG took 10.93 s at the median. Both ranges overlap the [standard build's ranges](TRIDENT.md#davebench). The smaller build remains the default.

The [variant test](../tests/speed.mjs) compares all 7,915 fixed inputs with standard Siren and exercises a custom measurer on all 522 documentation examples. It supplements the main compatibility replay. The opt-in build has not had a separate 43-suite replay.

## Delivery size

| Browser build, gzip level 9 | Pele | Siren |
| --- | ---: | ---: |
| [Full public module](data/performance/isolated.json) | 276,067 B | 1,064,729 B |
| [Pie only](../tests/subset.mjs) | 25,435 B | 145,126 B |
| [Flowchart and pie](../tests/subset.mjs) | 67,308 B | 382,153 B |

Run `node tests/subset.mjs` to build both family selections and bundle the equivalent Pele imports. Selecting pie alone cuts Siren's transfer by 86%. It still costs more than Pele's equivalent pie import. The full Siren module grew from 1,025,647 compressed bytes as support expanded. The [standalone factory](PORTS.md) and separately compressed WASM together take 936,913 bytes and offer a smaller API. For static pages, [compile the SVG ahead of time](USAGE.md#static-pages-and-streaming) to eliminate renderer transfer.

The machine-specific addon is local only. Link-time section removal and stripping cut its shared object from 5,255,128 to 4,209,016 bytes. Its wrapper and fallback binary add 375,244 and 2,366,932 bytes on disk. Excluding them would understate deployment size.

[Earlier benchmark reports](https://github.com/adewale/siren/blob/ca8cb60/docs/BENCHMARKS.md) use different revisions and runs. [Compare the seven engines visually](PORTS.md#visual-review).
