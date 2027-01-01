# Benchmarks

[Siren d89b93b](https://github.com/adewale/siren/tree/d89b93b) and Pele 1.13.0 ran on Linux x64, Xeon Platinum 8573C, with Node 24.19.0 and Chromium 154. The Siren module has the same SHA-256 as the [43-suite comparison](data/replay.json). For the [local commands and controls](../evaluation/README.md), use an idle machine and UTC.

| Median or file size | Pele | Siren |
| --- | ---: | ---: |
| [Node, separate processes](data/replay/isolated.json) | 111.39 ms | 138.73 ms |
| [Node, shared process](data/replay/timing.json) | 113.83 ms | 136.41 ms |
| [Chromium, shared page](data/replay/browser-profile.json) | 100.70 ms | 172.30 ms |
| [Import and first render in Node](data/replay/memory.json) | 51.72 ms | 99.81 ms |
| [Full module, gzip level 9](data/replay/isolated.json) | 276,067 B | 1,025,647 B |
| [Retained JS heap increase](data/replay/memory.json) | 13.62 MiB | 7.38 MiB |
| [Peak process RSS](data/replay/memory.json) | 104.64 MiB | 98.71 MiB |

The first three rows time 522 warm renders through the public JS API. Each engine saw the same shuffled orders. The Node outputs differ on two emoji examples. Each fresh child verified every drawing against its own engine’s validated hash before timing. All 522 browser outputs matched with Canvas measurement. Pele won six of six isolated Node pairs and eleven of twelve Chromium rounds.

The isolated result is the median of six process medians. Each process did a verification pass, four warm-ups and seven measured batches. Chromium used three warm-ups and twelve measured rounds. The shared Node benchmark also times individual calls. Keep comparisons within each row.

The memory experiment uses five fresh processes per engine and three passes over the 520 examples with identical output. It excludes `mindmap-12` and `treeview-11`. First render includes import and excludes Node startup. Siren retained less JS heap. Its WASM memory and other external allocations also contribute to the process footprint. Its compressed module was 3.72 times the size of Pele’s. For static sites [ship the SVG alone](USAGE.md#static-pages-and-streaming).

## Earlier measurements

These measurements refer to the revisions named below. For the expanded suites and current limitations see [verification](verification.md).

[Siren 9134a70](https://github.com/adewale/siren/tree/9134a70) used less JavaScript heap than Pele 1.13.0, but its compressed module was 3.34× as large and its peak process memory was slightly higher. Pele was faster in every paired Chromium round. Node results depended on how the benchmarks ran.

## Rendering time and footprint

We measured the public JavaScript APIs on Linux x64 (Xeon Platinum 8573C) with Node 24.19.0 and Chromium 154. Each warm batch rendered the same 522 documentation examples in a shuffled order. Times are medians unless marked p95. The first render includes module import and excludes Node startup.

| Measurement | Pele 1.13.0 | Siren |
| --- | ---: | ---: |
| [Node, first render](data/matched/memory.json) | 50.75 ms | 101.16 ms |
| [Node, warm batch in separate processes](data/benchmark-review.json) | 113.41 ms | 137.17 ms |
| [Node, warm batch in one shared process](data/matched/timing.json) | 155.91 ms | 146.21 ms |
| [Node, single call in the shared process](data/matched/timing.json) | 199 µs | 216 µs |
| [Node, single call p95 in the shared process](data/matched/timing.json) | 903 µs | 696 µs |
| [Chromium, warm batch](data/matched/browser-profile.json) | 108.15 ms | 201.50 ms |
| [Trident DaveBench, SVG export of 1,342 inputs](data/matched/trident-time.json) | 897.0 ms | 1,075.4 ms |
| [Full JS module, gzip level 9](data/matched/timing.json) | 276,067 B | 922,038 B |
| [Retained JS heap increase](data/matched/memory.json) | 13.66 MiB | 7.20 MiB |
| [Peak Node process RSS](data/matched/memory.json) | 93.66 MiB | 95.69 MiB |

That Siren revision was faster in 6 of 10 shared-process rounds, which timed individual calls as well as batches. Pele was faster in all six pairs when each engine ran in a fresh process and we timed only whole batches. For that experiment, we took the median of seven batches after four warm-ups in each process, then the median across processes.

DaveBench measured three complete passes per engine. Both engines completed 1,306 SVGs per pass and failed on the same 36 inputs.

Siren’s full module includes WebAssembly. Its memory use extends beyond the JS heap. For [static pages](USAGE.md#static-pages-and-streaming), precompile the SVG to avoid shipping a renderer.

## Compatibility and visual results

In the [subsequent issue-fix comparison](UPSTREAM-ISSUES.md#verification), both engines accepted and rejected the same inputs across all 31 suites. Of 64,782 comparisons, 64,091 matched and 691 changed SVG layout or paint. The [full report](data/issue-fixes.json) keeps these differences visible.

Before the open-issue fixes, the [31 pinned suites](data/matched/compatibility.json) recorded 44,652 byte-identical SVGs and 20,130 matching rejections across 10,577 distinct source texts. Chromium produced identical pixels for [522 documentation pairs](data/matched/visual.json) and [126 Trident drawing pairs](data/matched/drawing-visual.json). Both engines rejected the remaining Trident drawing.

The [follow-up review](data/benchmark-review.json) found differences outside those suites on that earlier build. Counts below are per interface. The same failure can occur on several interfaces.

| Additional inputs | Public JS disagreements | CLI, WASI or raw WASM disagreements |
| --- | ---: | ---: |
| 2,125 distinct sources from Pele’s own tests | 146 | 158 |
| Generated edits 6,001–12,000, seed `424242` | 77 | 111 |

On the original benchmark build, Siren rejected 76 of the 1,512 additional upstream inputs Pele rendered and drew 40 differently. The [first replay after those fixes](UPSTREAM-ISSUES.md#verification) reduced those counts to 70 and 37. The JS package shares Pele’s grammar, and its tests compare detailed errors. The CLI, WASI and raw factory use independent Blood parsers. Their tests compare SVG output or rejection.

On [Trident Mermaid Fidelity](data/benchmark-review.json), both engines passed 3,287 of 3,496 scored callbacks. The [official scoring step](https://github.com/adewale/trident/blob/48e9604/results/release/README.md#L124-L125) excluded 1,348 of the 4,844 callbacks in the initial report. Each engine had 85 failures, 120 unsupported cases and 4 blocked by Trident.

## Other Pele ports

Pele rendered 5,634 of [5,790 inputs](data/matched/ports.json). The table covers those 5,634 successful renders. Styling and serialization affect byte equality, so use the [gallery](ports.html) to judge appearance.

| Port | Rendered out of 5,634 | Byte-identical SVGs |
| --- | ---: | ---: |
| Siren | 5,634 | 5,634 |
| Ondine 0.0.3 | 5,634 | 0 |
| pele-go | 5,634 | 5,276 |
| pele_dart | 5,626 | 5,622 |
| pele-rs | 2,729 | 0 |

Ondine uses its own visual style, Go targets Pele 1.10.0, Dart ran in CSS variable mode and Rust supports eight families. See the [six-engine comparison](PORTS.md) for versions and examples.
