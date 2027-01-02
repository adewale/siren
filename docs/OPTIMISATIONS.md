# Rendering after the npm preview

[Measured source](https://github.com/adewale/siren/tree/b3a34a2b0db3c8b074b71f1ea8b527725a7decf9) · [Previous preview](PREVIEW.md) · [Measurements](data/performance/boost) · [Original budgets](PERFORMANCE.md#eight-original-budgets)

## Investigating 4.3% slower SVG

The two original Trident runs used the same generated parser and the same Blood binary. The JavaScript changes touched CLI behavior, mounting and SVG filtering. Trident calls the public render function with default options. It does not run the CLI or mount a diagram.

| Browser SVG | Three trials in milliseconds | Median |
| --- | --- | ---: |
| Before preview | 973.4, 583.8, 641.3 | 641.3 |
| Preview | 703.2, 640.1, 668.8 | 668.8 |

The change in medians was 27.5 ms. [Counting the actual calls](data/performance/boost/projection.json) showed that only 12 drawings entered SVG filtering. All 12 had anchors and took the general branch. The shortcut ran zero times. A positive control with links disabled took it once. The [earlier filter benchmark](data/performance/preview/project-svg.json) measures a different workload.

A [three-way comparison](data/performance/boost/incident.json) used the older module, that module with only the SVG policy change and the preview. Across 12 rounds, their medians were 837.2, 850.8 and 851.3 ms. All 1,342 SVG or error records matched. The two newer builds won five and three pairs respectively against the older build. The observed variation warranted a separate comparison with a duplicate control.

## Five changes and their tradeoffs

### Loading the parser

[Generate the registry](../tools/model-binding.mjs) with eager provider metadata and a synchronous initializer for each grammar. Detecting a type no longer initializes every parser. The build reads type, configuration section, math and comment behavior from the pinned TypeScript and fails on unknown fields. The build bundles all providers locally. No extra request or runtime dependency is needed.

The [32 fresh-process pairs](data/performance/boost/startup.json) alternate which build goes first and verify the first agentflow drawing against a pinned digest. Times exclude process creation. Import and first drawing have independent medians, so they need not sum to the median total.

| Entry | Import before → after | First render after import | Total before → after | Faster totals |
| --- | ---: | ---: | ---: | ---: |
| Embedded | 30.42 → 23.13 ms | 39.85 → 46.22 ms | 71.53 → 69.89 ms | 15/32 |
| Node | 22.30 → 16.95 ms | 37.06 → 42.78 ms | 58.07 → 61.03 ms | 10/32 |

Imports improved in 30 and 29 pairs. Some work moved into the first render. The paired median total ratios were 1.010 and 1.041. The first-draw target of 49.3 ms remains open, with a small regression for the separate Node entry. Import time alone overstates the benefit for a CLI.

### Portable bytes

Full link-time optimization reduces WebAssembly code and data. Local variable minification also covers the registry. Delaying the parsers costs some JavaScript. The separate browser and Node entry points need the accompanying binary. The single-file index includes the compressed binary.

| Artifact | Preview bytes | Current bytes | Preview gzip-9 | Current gzip-9 |
| --- | ---: | ---: | ---: | ---: |
| Embedded index | 1,467,856 | 1,467,785 | 953,583 | 949,311 |
| Node entry | 377,449 | 388,370 | 132,979 | 137,185 |
| WebAssembly | 2,409,404 | 2,318,746 | 954,215 | 940,732 |

The portable transfer fell by 4,272 bytes, or 0.45%. Its uncompressed size barely moved. At 927.1 KiB gzip it remains well above the 267 KiB goal. The local npm archive went from 2,219,926 to 2,210,713 bytes.

### Avoiding a second model

Simple timelines, journeys, contiguous packet fields and more flat sequences can skip JavaScript model construction on a source draw. Blood still parses and validates the source. Full models, plugins, adjusted limits and ambiguous statements keep the public parser. Flowcharts and pies retain their earlier paths.

The [coverage scan](data/performance/boost/coverage.json) inspected 19,915 source occurrences including 12,000 seeded edits. Of 382 eligible occurrences in the four families, 378 were new, covering 312 distinct strings. Both versions parsed these examples and returned equal render results or diagnostics. These counts describe eligibility. Repeated draws can already hit the cache. The [property tests](../tests/public-source.mjs) also cover command boundaries, reserved actors, packet gaps and clock callbacks.

### Native working set

Sequence, state, class and ER diagrams write layers directly into the root SVG buffer. On the [247-document workload](data/performance/boost/native.json) cumulative heap allocation fell from 7,974,369 to 7,663,921 bytes. On all 522 documents it fell from 24,156,751 to 23,838,919. Every output matched.

| Native worker, 247 documents | Median ms | Peak KiB |
| --- | ---: | ---: |
| Preview release | 8.38 | 3,680 |
| Current release | 8.41 | 3,812 |
| Preview, optimized for size | 8.95 | 3,582 |
| Current, optimized for size | 9.23 | 3,304 |

Fewer bytes allocated over a batch did not lower the default peak. Much of the working set is executable code. The size build cut the current measured peak by 13.3% and took 9.7% longer. Use `npm run build:small` to apply the same compiler settings to the native CLI. The benchmarks use the persistent worker. Both builds still exceed 2.5 MiB.

### Browser text measurement

[Canvas width replay](data/performance/boost/width-replay.json) isolates the change to the host binding. It replays 15,171 width requests from Trident, including 14,588 short ASCII labels. Siren reuses the active font lookup and reads short ASCII directly from the current memory view. [Controls](../tests/width-run.mjs) cover fonts, eviction, UTF-8, buffer replacement, callbacks and reentry.

With cached widths, the median fell from 9.90 to 5.67 ms and the candidate won all 12 pairs. With an empty cache, it won six pairs with a median ratio of 0.993. Only the warm result is convincing. Both builds produced identical public results and widths. This component accounts for a small part of the full browser run.

## Correctness and Trident

The [43-suite replay](data/performance/boost/replay.json) matched all prior observation digests. All 113,532 acceptance decisions agreed with Pele, with 46,728 joint rejections. Of the 66,804 drawings, 65,548 were exact and 1,256 differed across 232 distinct inputs. [Strict compatibility](verification.md#what-makes-strict-comparison-fail) is still below 100%. The separate option comparison kept its 50 known differences. All 641 native tests passed. The 50 bounded state models explored 43,036 states and reproduced every negative control.

The [installed archive](data/performance/boost/access-compatibility.json) passed on Linux with Node 22.23.4, Node 24.19.0 and Bun 1.4.2. The Node 24 and Bun checks compared 7,915 inputs through both public entries. All 7,146 accepted outputs matched, as did all 769 rejection decisions. One invalid JSON message differed between runtimes, including in the original Pele implementation.

[Trident Drawing Correctness](data/performance/boost/drawing.json) assessed 127 drawings, with 126 correct. ZenUML remains unsupported. The complete outputs array and ordered case verdicts matched the prior preview, including every successful SVG hash. This is a separate test from exact compatibility with Pele.
