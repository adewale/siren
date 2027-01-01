# Flowcharts from a single validated graph

This report describes the first implementation. See [the follow-up](COMPACT.md#final-comparison) for measured changes. The [current binding](../js/model-source.mjs) uses offsets and [retains decoded graphs](../verification/FlowHandles.md) across draws.

[Renderer 37a6143](https://github.com/adewale/siren/tree/37a6143c6cc4b37a1753e8a1d6c2510ef70933cf) · [Previous measurements](PERFORMANCE.md) · [Tests](../tests/flow-model.mjs)

The JavaScript binding used to validate a flowchart and then ask Blood to parse the graph again. It now sends the ordered node, edge, group and style fields to [Blood](../src/diagrams/flow_model.blood). That builds the same typed `FlowGraph` as the native parser. Both paths apply label and direction edits before measuring and share layout, fitting and SVG output. Source text still supplies the header, configuration and diagnostics.

The [binding](../js/model-source.mjs) captures the fields before exposing the mutable public model. Parallel edges keep both their ordinal and ID. A changed label cannot rename a sibling. A structural change still requires a new parse. Successful default source validations may retain the immutable packet in the existing FIFO. Source and packet share the 262,144 UTF-16 unit budget. Custom providers cannot supply a packet.

## Where the second parse was removed

The [comparison](../tests/flow-model.mjs) disables the separate simple-source shortcut and preview hits. It loads an independent copy of the same release with just graph transfer disabled and compares the complete source and parsed results. A [native property](../src/diagrams/flow_model.blood) supplies an invalid graph body alongside a valid packet. It checks that both unchanged and edited results match the native source path and malformed packets fail.

| Input set | Accepted flowcharts | Used validated graph | Retained source path |
| --- | ---: | ---: | ---: |
| Pele documentation | 114 | 106 | 8 |
| Trident drawing | 72 | 70 | 2 |
| Trident benchmark | 285 | 267 | 18 |
| Mermaid 13 | 620 | 493 | 127 |
| Upstream examples | 286 | 228 | 58 |
| **Total** | **1,377** | **1,164** | **213** |

These counts include repeated examples across suites. Ordinary simple-source renders can already skip construction of a JavaScript graph. The table measures the full grammar path. The other 213 inputs still use the source parser for reasons including clicks, direct styles, nested groups, media, entity handling and ambiguous arrows. For example, the public model can lose the tail of a reverse arrow. The binding chooses the path before drawing. It never retries a rejected packet as source. Native callers and the standalone factory already have one parser.

## What the graph transfer costs

On the 114 documentation flowcharts the [binding test](../tests/flow-model.mjs) counted **9,360 UTF-8 bytes of source plus 11,277 bytes of graph data** for one fresh pass. Removing the second grammar still leaves serialization, copying and decoding. The binding joins the fields into a string, and Blood splits that string into fields to construct its graph. There is no live Blood graph handle across calls.

| Operation, ms per 114 | Previous build | New build with transfer disabled | Shared graph | Faster than disabled, rounds |
| --- | ---: | ---: | ---: | ---: |
| Parse into public objects | 5.86 | 4.73 | 5.79 | 3/12 |
| Validate and draw from source | 12.78 | 12.97 | 15.20 | 4/12 |
| Draw previously parsed models | 9.29 | 8.97 | 8.51 | 6/12 |
| Edit titles and draw | 10.06 | 10.46 | 9.63 | 9/12 |

**Fresh source rendering was slower.** Against the same build with transfer disabled, the median rose 17.2%. The median for titled edits fell 8.0%. Redraws split six rounds each way. These are workload-specific observations. The next experiment should measure a compact representation that reads fields by offset and transfers only the header when the original text is unnecessary.

The [driver](../evaluation/flow-transfer.mjs) rotates the three arms through all six orders twice in fresh Node processes. Each round shuffles the same documents for every arm, warms up three passes and measures eight. The table gives the median of 12 process medians. The fresh case uses a non-default source budget to force validation. Parsed and edited cases reuse the caller’s parsed objects. Every render is checked outside the timer against the expected SVG hash or the same edit on the previous release. [Raw samples](data/performance/shared/flow-transfer.json)

## Memory experiments

We kept two changes with measurable allocation benefits. They were evaluated independently against the previous code. The figures cannot be added together to predict peak process memory or latency.

* The [pre-sized SVG writer](../evaluation/writer-trial/README.md) appends the layers directly into the final document. It cut cumulative heap bytes requested for 139 graph examples from 4,472,314 to 4,083,834 (8.7%). The saving across all 522 documents was 1.8%.
* The [packed alignment table](../evaluation/arena-trial/README.md) records member order in a single array. On 522 documents, heap calls fell from 128,495 to 127,528 and buffer copies from 5,400 to 5,168. A five-node state model and a deliberately broken update check that group membership survives joins.

We left the scoped arenas in the experiment. On the same 522 inputs, using arenas instead of equivalent fixed heap buffers reduced calls from 127,528 to 122,486. After three passes the browser still held 1,638,400 bytes of linear memory compared with 589,824 bytes for each of the other builds. Neither the writer nor the packed table produced a repeatable native speedup.

## Compatibility

Two independent checkouts built [37a6143](https://github.com/adewale/siren/tree/37a6143) with Blood 0.0.30. Both passed 632 native tests and reproduced the [previous observations](data/performance/shared/replay-check.json) for every one of the [43 suites](data/performance/shared/replay.json). The reviewed run passed. The unfiltered comparison with Pele remains at **112,276 of 113,532** strict matches (98.89%). The 1,256 existing drawing differences span 232 distinct inputs. No acceptance decision changed. [The compatibility record](verification.md#what-makes-strict-comparison-fail) explains the remaining differences.

The embedded browser entry grew from 1,450,295 to 1,456,013 bytes. Node gzip at level 9 went from 942,880 to 946,001 bytes (+0.33%). The standalone WASM grew from 2,385,696 to 2,392,758 bytes.

The [package check](data/performance/shared/access.json) ran both the external and embedded entries in Node 24.19.0 and Bun 1.4.2. Acceptance and output agreed on 7,915 cases. The same invalid use-case JSON produced different message wording between runtimes, also seen in Pele.

## Trident drawing checks

* [Drawing correctness](data/performance/shared/drawing.json) produced **126 correct labels in 127 cases**. All 126 successful SVGs were byte-identical to 35b6d48. Of those, 122 matched Pele exactly. Both renderers lack ZenUML, the one missing drawing.
* Among the successful drawings, all 75 assessed topology checks and all 91 assessed layout checks passed. The other 51 and 35 respectively were unassessed or inapplicable. The [extended observer replay](data/performance/shared/observer-replay.json) still timed out after 60 seconds on one large flowchart. That result stays unassessed.
* All [72 flowchart layout measurements](data/performance/shared/trident-layout.json) had the same aggregate metrics as before. The [visibility observer](data/performance/shared/trident-visibility.json) covered 67 drawings, with 58 unassessed, one missing drawing and one observer error.

## Trident browser timing

[DaveBench](data/performance/shared/trident-ports.json) used the persistent browser API, three timed runs per format and all 1,342 inputs. All four renderers completed the same 1,306 cases in every run. The 36 failures remain in the report. Labels use the separate 127-case drawing corpus.

| Renderer | Correct labels | SVG median, ms | SVG range, ms | PNG median, s | PNG range, s |
| --- | ---: | ---: | ---: | ---: | ---: |
| Siren | 126 | 802.3 | 785.3–883.9 | 10.67 | 10.53–10.75 |
| Pele | 125 | 881.6 | 835.3–923.7 | 10.29 | 10.17–10.67 |
| Ondine | 124 | 405.1 | 404.4–420.0 | 10.38 | 9.93–10.87 |
| Bezel | 125 | 507.9 | 499.7–520.5 | 11.28 | 11.13–11.60 |

Siren and Pele shared third place for SVG under Trident’s overlap rule. Ondine finished the SVG batch in about half Siren’s time. Siren, Pele and Ondine shared the top PNG group. [Paired Siren and Pele times](data/performance/shared/trident-time.json)

### Did the change improve browser speed?

The [previous archive](data/performance/shared/previous-trident-ports.json) ran separately on the same machine. Its SVG median was 680.9 ms (657.8–749.7), so this DaveBench run was **17.8% slower**. Its PNG median was 10.87 s (10.38–11.41), overlapping the new range. These sequential runs measure the whole batch and cannot assign the change to a particular implementation detail.

A [second experiment](../evaluation/flow-browser.mjs) rotated the three bindings through all six orders twice, starting a fresh Chromium page for each arm. It used the same 1,342 inputs, a fixed clock, 30 warmups and the default public API. It timed only the rendering call. All 36 pages returned 1,306 SVGs and had the same digest for their complete ordered SVG and error results. The [12 rounds](data/performance/shared/flow-browser.json) include 287 detected flowcharts per page, including two rejections.

| Median per page | Previous build | New build with transfer disabled | Shared graph |
| --- | ---: | ---: | ---: |
| Flowchart calls | 95.30 ms | 85.40 ms | 75.75 ms |
| All calls | 777.00 ms | 726.35 ms | 715.55 ms |

The shared path won 9/12 flowchart comparisons and 8/12 full batches against the same build with transfer disabled. This diagnostic allows normal caching and omits DaveBench’s admission checks between calls. The ordering reversed relative to the sequential runs. The data support a benefit on these browser flowcharts, with no reliable overall speedup across workloads.

## Mermaid Fidelity

Trident’s [reviewed versions](https://github.com/adewale/trident/blob/2e0df3ef766f06a89a5445261f6981f31126c92a/unified/mermaid-fidelity/views/reviewed-versions.mjs#L24-L39) do not include this revision and archive. **All 4,844 scored callbacks remain blocked.** The [raw comparison](data/performance/shared/fidelity-raw.json) covers 352 files against the pinned Mermaid 12.3.0 control. The new and previous builds both reproduced the same test statuses, pre-stack failure messages, operations, calls and rejections as the common control build. Only three full stack traces differed. Vitest reported 3,407 passes, 2,957 failures, 73 skips and 2 todos. Trident marked 20 files missing. The raw counts cannot supply a Fidelity score.

## Reproduce

Run `node evaluation/shared-model.mjs` to verify the archived reports. For fresh measurements, build the two pinned revisions in separate checkouts using `npm ci` and `npm test` with Blood 0.0.30. Run these commands in the current checkout, pointing `PELE` at the pinned source if it is outside the default cache.

```sh
node tests/flow-model.mjs
node evaluation/flow-transfer.mjs ../previous/dist/index.js
node evaluation/flow-browser.mjs ../previous/dist/index.js
```

The [Trident guide](TRIDENT.md) covers local preparation and the official commands. All timing results here are local measurements.
