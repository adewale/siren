# Compatibility and performance audit at d133594

> Historical results from the incomplete port. The [verification guide](verification.md) describes the current gate. The [dependency plan](../PLAN.md) tracks the work since this audit.

**Development preview. The release gate fails.** Siren [d133594](https://github.com/adewale/siren/tree/d133594) reproduces the 522 documentation examples and all 1,342 DaveBench outcomes on both tested hosts. A wider test matrix still finds failures. Use the [per-family breakdown](data/audit/families.json) and [work plan](../PLAN.md) for the remaining work.

The comparison pins [Pele 1.13.0](../upstream.lock). Trident ran the packaged browser module. Its SHA-256 matches both the module in the independent checkout and the digest in the Trident campaign. The [measurement guide](../evaluation/README.md) gives the procedure. No workflow or hosted job runs the suite.

## Why the previous gate missed this

I let a development baseline define success. An incomplete drawing could pass merely by producing a nonempty hash. Structural properties, agreement between the two Siren builds and external acceptance checks did not establish fidelity to Pele. The previous plan also treated a finished report as completion. In a controlled replay, deleting the entire body of a state diagram still produced a passing verdict. The replacement check fails on that exact case.

The [root-cause trace](ROOT-CAUSE.md) identifies the commits and negative controls. Full browser execution caught a second blind spot. Rasterizing headless SVGs in Chromium did not exercise Pele’s use of Canvas to measure text. The live packages initially disagreed on 333 of 522 documentation SVGs. Measurement through the browser host, correct style selection and signed rounding closed that gap. A bounded font cache audit then exposed stale mounted drawings and a missed reset from an options getter.

## Comparison with Pele

The historical column replays [7b1ffa7](https://github.com/adewale/siren/tree/7b1ffa7) on the expanded inputs. Exact SVG counts use only inputs that Pele rendered. The last column includes rejected inputs and counts a case once if any observed field differs, including rejection details. Duplicate examples remain in the upstream denominators. DaveBench has 662 distinct source strings. These suites overlap.

| Source and execution host | Inputs | Earlier exact | Current exact / Pele renders | Incompatible inputs |
| --- | ---: | ---: | ---: | ---: |
| Pele documentation, Node | 522 | 377 | 522 / 522 | 0 |
| Pele documentation, Chromium | 522 | — | 522 / 522 | 0 |
| Trident DaveBench, Node | 1,342 | 895 | 1,306 / 1,306 | 0 |
| Trident DaveBench, Chromium | 1,342 | — | 1,306 / 1,306 | 0 |
| Trident Drawing Correctness, Node | 127 | — | 101 / 126 | 25 |
| Trident Drawing Correctness, Chromium | 127 | — | 101 / 126 | 25 |
| Mermaid 13 end-to-end examples, Node | 3,799 | 1,475 | 2,449 / 3,680 | 1,263 |
| Mermaid 13 end-to-end examples, Chromium | 3,799 | — | 2,448 / 3,680 | 1,264 |
| Seeded edits, Node | 6,000 | 1,088 | 1,590 / 2,164 | 3,618 |
| Configuration and error probes, Node | 17 | 3 | 10 / 10 | 0 |

* DaveBench's 36 shared rejections matched on error details. They do not count as rendered diagrams. The 17 targeted probes include seven expected errors.
* On Mermaid 13 inputs, the reference is still Pele. The engines disagree on acceptance for 195 inputs. The largest Node gaps by number of incompatible cases are flowcharts (387), states (142), classes (128) and ER diagrams (103).
* The property run uses seed 424242, checks recovery and shrinks a disagreement. It found 899 acceptance differences and 2,456 differences in diagnostic messages. Field counts can overlap. Neither the live browser suites nor the Node differential suites recorded a WASM trap or invalid Siren SVG.
* Public `parse`, `register` and `registered` remain missing. Trident's separate Mermaid Fidelity benchmark requires an observable parser model. Siren has no score there. Calling a renderer successfully cannot establish parser fidelity.
* All 203 native tests passed, including the new routing properties. The [verification record](verification.md) covers the eight bounded Everystate models and deliberate failures. The DOM comparison matched all 20 events. The [original results](data/audit/before.json) and [current observations](data/audit/compatibility.json) are separate.

## Independent Trident evidence

[Drawing Correctness](data/audit/drawing.json) evaluates visible labels on reviewed cases. The [layout observer](data/audit/trident-layout.json) uses geometry derived from retained browser SVGs. The structure checks have their own coverage limits. A label pass never overrides a structural failure.

| Trident assessment | Pele | Siren |
| --- | ---: | ---: |
| Correct labels | 124 | 126 |
| Incorrect labels | 0 | 0 |
| Unknown label result | 2 | 0 |
| Renderer failure | 1 | 1 |
| Topology passed / failed / unassessed / inapplicable | 67 / 2 / 46 / 12 | 63 / 1 / 51 / 12 |
| Layout passed / failed / unassessed / inapplicable | 90 / 1 / 35 / 1 | 90 / 1 / 35 / 1 |

The first Siren run returned 117 correct, 2 incorrect, 4 unknown and 4 renderer failures. It exposed clipped labels, double-escaped entities, overlapping captions, anonymous subgraphs and accessibility metadata that the Pele documentation missed. Both final engines reject ZenUML (`drawing:d7362afef7c26051`). It is the only Siren failure on these three axes. Unknown and unassessed rows are still gaps. Pele's two unknown label results came from overlapping retries and an observer deadline. This evidence cannot establish that Siren is generally more correct.

### Visual review

* The [documentation gallery](comparison.html) preserves the same colors, type, hierarchy and placement across all 522 examples. Independently rasterizing the two headless results in Chromium at a common scale found no changed pixels, and all 7,331 reference word and number tokens were retained. The same Gantt example has no foreground in either engine. Exact matches can share problems.
* The [Trident gallery](drawing-comparison.html) pairs the 126 retained SVGs collected from the actual browser APIs. Of these, 101 match byte for byte. The others show different tradeoffs in how the eye follows edges. In [the retry example](drawing-comparison.html#drawing:90e78c1ed707e7e4), eight labels in Pele are separated by just eight horizontal pixels. Siren uses 21-pixel vertical steps. The [labels are readable](images/retry-labels.png) at the cost of 120 additional pixels of height. Tracing an individual curve to its caption is still difficult.
* In [the state workflow](drawing-comparison.html#drawing:3042977d4e6d813b), Pele's curved paths use less space. Siren gives the long bypass a separate horizontal run above the main sequence. We fixed a detached arrowhead on the downward approach, though Trident still marks the topology unassessed.
* A label pass also hid three extra crossings and one edge through a caption in [the order flow](drawing-comparison.html#drawing:529e14e4d09b944a). Declaration order had placed a long bypass on the wrong side of a short branch. The new algorithm reorders intermediate bends when both neighboring ranks agree and then assigns ports in geometric order. The corrected diagram takes 40 more pixels of width. Trident now observes zero crossings or caption intersections on this case. [Before](data/audit/pre-routing.json) and [after](data/audit/trident-layout.json) measurements are retained.
* Across the **same assessed cases**, both implementations have one crossing in 60 flows, no node overlaps in 67, no label overlaps in 54 and no edge through another caption in 49. The observer selected 72 flowcharts. These counts exclude every pair it could not assess for that metric.

### Suggested improvements to Trident

1. Check later text as a possible occluder even when the normal paint pass succeeds. The initial Siren SVG put eight retry captions at exactly the same point, yet `drawing:90e78c1ed707e7e4` received a correct label verdict. Add a negative control with distinct coincident, stroked captions.
2. Preserve the stage and duration for every timeout and offer a separate replay budget on retained SVGs. On `drawing:dbc553f665d05c10`, Pele returned a 69,350-byte drawing. Its label and structure observers ran out of time. Keep the original result when replaying.
3. Require route visibility only when the source expects relationships. Six Pele cases with no edges, including `drawing:03019928d457c65c`, were unassessed because that check was absent. Keep the empty relationship inventory check to detect extra edges.
4. Show the number of assessed structures beside label totals. Separate no-output cases from measured topology issues. For example, Pele passed labels but failed the dotted reverse arrow in `drawing:e54c4b6195e240be`. Siren is unassessed there. A paired coverage view would make that distinction visible.
5. Distinguish confirmed ordinary edge paths and markers from possible path-based glyphs. In the first Siren run, the same escaping bug yielded an incorrect verdict for `drawing:3f4b6bd0b23e6927` and an unknown verdict for `drawing:478ab66bb4c7e4f5`, which had a route path. Retain uncertainty for genuinely ambiguous path fonts.


## Speed and memory

Trident timed 1,342 calls per format, three rounds after 30 warm-ups each. The compared versions completed the same 1,306 inputs and failed on the same 36, with zero timeouts and zero strict XML failures. Each was run separately on the same host. The [paired observations](data/audit/trident-time.json) apply Trident's range rule. They do not change its published rankings.

| DaveBench | Pele median and range | Siren median and range | Reading |
| --- | ---: | ---: | --- |
| SVG | 1.312 s (1.305–2.365) | 0.651 s (0.628–0.716) | 2.02× throughput for Siren |
| PNG via Trident | 11.658 s (10.624–16.780) | 12.069 s (11.705–12.533) | Ranges overlap |

Trident discards timed outputs. Separate differential runs compared all 1,342 inputs using each public package. For the supported drawings those checks include the entire SVG, dimensions, type names and ordered links.

The [Node CPU profile](data/audit/profile.json) used twelve measured passes over the same 522 drawings after warm-up. Median thread CPU time was 93.31 ms for Pele and 63.92 ms for Siren. With previously parsed models, Pele took 63.84 ms to draw them, essentially equal to Siren's full text-to-SVG time. Pele parsing alone took 28.02 ms. Adding a second source detection pass to Siren cost about 4 ms on this run. A prior run had a smaller wall-time difference for that last control. The independent loops can overlap in the work they perform, so their times should not be added.

Ten alternating Node wall-clock batches on the 522 examples took a median of 65.7 ms in Siren and 122.4 ms in Pele. Median individual latency was 92 µs versus 164 µs, and the 95th percentiles were 349 µs versus 632 µs.

A [direct Chromium test](data/audit/browser-profile.json) after full warm-up was close. On 522 documents the medians were 109.65 ms in Siren and 109.00 ms in Pele. On the [1,306 successful DaveBench inputs](data/audit/browser-davebench.json) they were 299.4 ms and 290.5 ms. Both pairs of ranges overlapped. The larger lead in Trident depends on how the applications are exercised.

| Footprint | Prior Siren, 36a7e01 | Siren, d133594 | Pele 1.13.0 |
| --- | ---: | ---: | ---: |
| Embedded ES module, bytes | 3,968,131 | 870,967 | 729,332 |
| Gzip level 9, bytes | 1,394,630 | 636,065 | 276,067 |
| Initial linear memory | 1,152 KiB | 384 KiB | — |
| Warm linear memory | 1,280 KiB | 512 KiB | — |
| Retained JS heap increase | 4.37 MiB | 2.29 MiB | 13.65 MiB |
| Peak process RSS | 103.06 MiB | 76.41 MiB | 103.61 MiB |
| Import through first render | 58.2 ms | 58.5 ms | 56.3 ms |

The embedded file shrank 78%, the gzip transfer shrank 54% and warm linear memory fell 60%. The earlier build took 60.0 ms of CPU per 522-case batch versus 63.9 ms now. The newer build includes more renderer work and the browser measurement bridge, so this comparison cannot isolate the compiler flag. Siren still transfers 2.30 times Pele's compressed bytes and had a slightly slower first render. Peak process RSS was 26% lower than Pele on this workload. These are medians from five separate Linux processes per entry point.

In a [warm-up control](data/audit/browser-start.json), each engine used a fresh offline page, 30 warm-ups and the same ordered 1,342 sources three consecutive times. Over six trials, Pele went from 811 ms to 304 ms to 297 ms. Siren went from 640 ms to 302 ms to 309 ms. This explains why a fresh traversal favors Siren more than repeated work. The control uses the same ESM calling convention for both libraries. It reproduces part of the Trident advantage, and does not establish why the full Trident difference is larger. Trident loads each project's declared entry point and times individual calls in a newly opened session each round.

### Interpreting the speed difference

Siren takes a narrower path from text to SVG. It encodes input directly into the reusable WASM memory. One call handles detection, parsing, diagram-specific layout and serialization. That call returns type names and drawing together. There is no cache of complete benchmark outputs. With a browser canvas it reuses bounded text advances, while the headless build uses compiled metrics.

[Pele’s public path](https://github.com/obsidianmd/pele/blob/3a2f075ee0c3d914f0fad3545fc0f193693975ac/src/core.ts#L83) preprocesses source, locates errors, invokes the registered family parser, then runs configurable drawing through the parsed model. Pele can accept a reusable model on the next render. Siren does not yet offer that feature. Scenarios involving repeated edits to parsed models are outside this comparison.

The CPU profile separates parsing from drawing as a control. It does not isolate the effect of Blood as a language from the parser, layout algorithms, coverage, memory management or timing boundary. Any smaller gap on pre-parsed models is evidence that parsing matters. Width measurement still crosses from WASM to JavaScript in a live browser. Trident also uses a distinct browser adapter for each candidate. A claim that every diagram or host is faster would exceed these measurements.

### Packaging choices

The browser build uses Blood release size optimization and a 256 KiB stack. The synchronous module includes compressed WASM and a small decoder verified against the original binary at build time and through 120 property trials. After the first import, drawing reuses the instance. WebAssembly traps and exceptions from the Canvas host discard it. A streaming server can instead serve the factory plus the raw module with HTTP compression. This changes startup and transport costs. It does not add a runtime Pele dependency.

See the [byte counts](data/audit/transfer.json), [fresh-process samples](data/audit/memory.json), [timing samples](data/audit/timing.json) and [method](../evaluation/README.md). RSS includes Node, inputs, compilation and runtime storage. JavaScript heap, WASM pages and RSS overlap. These are Linux process measurements and do not measure the browser tab.
