# Siren and Pele 1.13.0

This page records the earlier 31-suite study. See the [43-suite replay](verification.md), [latest Trident checks](TRIDENT.md) and [benchmarks](BENCHMARKS.md) for the current build.

[Candidate 9134a70](https://github.com/adewale/siren/tree/9134a70d9b19d9623b2e4f630064312d4d40022c) is an unpublished development build. The reference is [Pele 1.13.0](../upstream.lock). [Trident PR 109](https://github.com/adewale/trident/pull/109) accepts this exact archive and revision for the reviewed public model adapter. All comparisons ran locally.

| Artifact | SHA-256 |
| --- | --- |
| npm archive | `e23be98c5f0e2c051a3c30d5ab095e56c75402ec451bc9de23a61be1fef1614b` |
| Embedded ES module | `b074dbb5cfaef3df57276f11f1714018391fd680310f72ec1435f013b16fe8b9` |
| Browser WASM | `22c6e22c4e8a58123d1085c9db9c2bdf627dfa27061974e3e939355310c9f286` |

## What matched

**64,782 of 64,782 comparisons matched across 31 suites.** There were 44,652 byte-identical SVGs, 20,130 matching rejections and zero missing APIs. Counts are executions across hosts and modes. A shared rejection is never a successful drawing.

The [first clean candidate](data/matched/candidate.json) passed 52,992 comparisons in 26 suites. The final [gate](data/matched/compatibility.json) added WASI streams and a mandatory per-input completeness check. The [clean verification checkout](https://github.com/adewale/siren/tree/642013444c81024c3591c0742e817bd81e9aac3b) reproduced the identical npm archive, including the ES module and WASM binary. The only local change during that check was marking the last two plan rows ready for verification. The three missing functions are present on the public module. `parse` produces the model, `register` installs or replaces a provider, and `registered` reports whether a provider exists. The binding retains the provider selected at parse time.

| One pass over source inputs | Records | Drawn by Pele | Rejected by Pele | Unique within set |
| --- | ---: | ---: | ---: | ---: |
| Documentation | 522 | 522 | 0 | 522 |
| DaveBench | 1,342 | 1,306 | 36 | 662 |
| Trident Drawing Correctness | 127 | 126 | 1 | 127 |
| Mermaid 13 fixtures | 3,799 | 3,680 | 119 | 3,795 |
| Generated edits | 6,000 | 2,164 | 3,836 | 5,995 |
| Options | 21 | 14 | 7 | 14 |

There are 4,585 distinct source hashes across the first four sets, 10,577 including edits and options. An input can recur on different hosts, in more than one corpus, or with different options. Comparing the same drawing in multiple environments catches issues such as browser measurements and stale caches. Those comparisons are not independent examples of syntax.

* Node and Chromium compare source rendering, detection, support, dimensions, ordered links, both type names, complete SVG and detailed JavaScript errors. Both run the option probes. Node also compares parsed-model rendering on the four corpora. Separate tests cover the data structures, extension lifecycle, invalidation, [mount and zoom](data/matched/dom.json).
* The CLI, WASI and raw WebAssembly factory run the four corpora plus all edits through Blood directly. They compare full SVGs or rejection and detect host failures. Only the JS package promises source-level diagnostics. WASI uses a zero clock on both sides. The other source comparisons use 15 January 2026 at noon UTC, except explicit clock probes.
* Outside the matrix, 369 native checks passed. All 314 seeded properties also passed at 64 seeds. Another 295 flowchart probes included 196 SVGs and 99 matching rejections. [Everystate](data/matched/models.json) exhausted 34,115 states across 27 bounded models. All 27 broken controls produced the expected counterexamples.

The public JS model grammar, constructors and validation are generated from pinned MIT-licensed Pele sources. Detailed error agreement therefore has a shared implementation. The independent Blood parser checks are essential. Built-in layout and SVG generation run in Blood. Rendering an edited built-in model is supported for pie and info fields, flow direction and ordinary node captions. Edit the source and parse it again for other changes. Arbitrary options, custom measurement injection and unrestricted model edits remain outside this contract.

The [root-cause investigation](ROOT-CAUSE.md) explains how valid XML, a weak baseline and the shared JavaScript grammar each hid different problems. Follow the [verification guide](verification.md) to check a new pin.

## Visual comparison

The [documentation gallery](comparison.html), [retained Trident drawings](drawing-comparison.html) and [six-engine gallery](ports.html) open locally in a browser. Download the HTML to use the controls.

| Sample | Exact SVGs | Identical rasters | Reference text tokens retained |
| --- | ---: | ---: | ---: |
| [Documentation](data/matched/visual.json) | 522/522 | 522/522 | 7,331/7,331 |
| [Successful Trident drawings](data/matched/drawing-visual.json) | 126/126 | 126/126 | 1,091/1,091 |

Chromium 154 rasterized both sides independently on white at a shared scale, within 960 × 640. No pixels differed. The two blank pairs have a source explanation. One Gantt example sets a tick interval and weekday without tasks. One flowchart contains just the header. Both have zero reference text tokens.

Siren reproduces Pele's spacing, typography, rounded contours and muted palette. Ondine's darker outlines give groups more emphasis, with a width penalty on the reviewed workflows. The [comparison with Ondine, Go, Dart and Rust](PORTS.md) gives the examples, sizes, exact match counts, engineering changes and dependency inventory.

## Independent Trident observations

The [drawing comparison](data/matched/drawing.json) pairs the same 127 case IDs, source hashes and assessment profiles. All 126 returned SVGs were byte-identical. Both engines rejected the ZenUML checkout diagram. The table gives the identical counts for each engine. It keeps missing output in the all-cases denominator.

| Observation | Pass | Failure including missing output | Unknown or unassessed | Inapplicable |
| --- | ---: | ---: | ---: | ---: |
| Labels | 125 | 1 | 1 | 0 |
| Topology | 72 | 2 | 41 | 12 |
| Layout | 89 | 1 | 36 | 1 |

* **Label readability.** Eight retry captions occupy the same space in `drawing:90e78c1ed707e7e4`. A text extraction check alone gives misleading credit. Both receive an unknown verdict for overprinting.
* **Edge semantics.** In `drawing:e54c4b6195e240be`, the two nodes Top and Bot have the correct captions. Trident flags painted relationships and marker ownership on parallel bidirectional and dotted edges. This is the one measured topology failure among correctly labelled drawings.
* **Coverage.** The other structural failures reflect the shared ZenUML rejection. In a separate [layout observer run](data/matched/trident-layout.json), the 13 metrics had between 5 and 67 jointly assessed inputs. All paired values agreed. One crossing was counted on each side across 61 assessed cases. Zero observed differences cannot account for the cases that were never measured.

The PR adds paired coverage counts, explicit empty-route handling, checks for overprinted labels, and a distinction between proven connectors and potential glyph outlines. It records when and where observers time out. Replaying one large retained Pele SVG with a 60-second budget recovered the label observation. Structure remained unassessed even at 180 seconds. Further work on Trident should measure time by structural check and narrow the expensive contour comparisons without changing the original verdicts. Extend the geometry profiles where many cases remain unassessed. Keep the original retained outputs for comparing observer revisions.

## Mermaid Fidelity

Trident ran the original 352 test files using its pinned Mermaid 12.3.0 control. This is separate from the 3,799 Mermaid 13 source fixtures. The [paired run](data/matched/trident-fidelity-fresh.json) checked all 7,364 callback rows by file, full name and occurrence. Siren and Pele agreed on status, calls, rejections, missing files and failure messages. The 17 different complete traces differed only in stack frames.

In the fresh control, 18 callbacks were skipped and two were unqualified. The whitespace-heavy front matter timing check exceeded its ratio threshold and a swimlane layout test ran for 5.11 seconds. Trident also [replayed the same archive against an existing control](data/matched/trident-fidelity.json) with the same verified identity and all 7,346 eligible callbacks. The two additional callbacks were blocked for both ports. The replay returned 3,402 passes, 94 failures, 266 unsupported, 3,584 blocked and 18 upstream skips on each side. All 7,364 dispositions agreed again. The scored population stayed unchanged.

| Trident's scored subset | Pele | Siren |
| --- | ---: | ---: |
| Passed | 3,392 | 3,392 |
| Failed | 94 | 94 |
| Unsupported | 243 | 243 |
| Trident blocked | 1,115 | 1,115 |
| Total | 4,844 | 4,844 |

Identical verdicts do not mean that either implementation passes all Mermaid tests. In the fresh run 56 of the 94 failures included at least one parser rejection. In nine GitGraph cases the eventual error complained about a missing `statements` field after a rejection. Trident could surface the first parser rejection alongside the final assertion. It could also distinguish an unavailable import from a file that did not collect callbacks more prominently. Twenty files had no expanded callbacks on either candidate. This is a measurement gap.

The [comparison script](../evaluation/trident-fidelity.mjs) checks control identity, selected files, reference status, observations and the scores separately. The published JSON omits local executable paths.

## Where time goes

These are paired measurements on Linux x64, Node 24.19 and Chromium 154, with the same SVG output on successful inputs. The [method](../evaluation/README.md) alternates order and preserves each round. Times are medians. They depend on host, warm-up, workload and how the API is called.

| Workload | Pele | Siren |
| --- | ---: | ---: |
| [Node batch](data/matched/timing.json), 522 sources, 10 rounds | 155.91 ms | 146.21 ms |
| Individual Node median | 199 µs | 216 µs |
| Individual Node p95 | 903 µs | 696 µs |
| [Node thread CPU](data/matched/profile.json), 522 sources, 12 rounds | 123.86 ms | 121.94 ms |
| Parse only, thread CPU | 34.02 ms | 33.49 ms |
| Draw parsed models, thread CPU | 82.40 ms | 75.99 ms |
| [Chromium](data/matched/browser-profile.json), 522 documentation sources | 108.15 ms | 201.50 ms |
| [Chromium](data/matched/browser-davebench.json), 1,306 successful DaveBench sources | 309.70 ms | 503.70 ms |
| [Trident DaveBench SVG](data/matched/trident-time.json), 1,342 sources | 0.897 s | 1.075 s |
| [Trident DaveBench PNG](data/matched/trident-time.json), 1,342 sources | 11.296 s | 11.999 s |
| [First Node result](data/matched/memory.json), including import | 50.75 ms | 101.16 ms |

Trident ran three complete passes per project and format, with all Pele passes followed by all Siren passes. The identical 36 failures on each pass left 1,306 completions, with no timeouts or invalid XML. Siren took 19.9% longer on SVG. PNG includes rasterization and the measured ranges overlap. This workload includes rejected sources and a different warm-up from the direct Chromium measurements.

Siren's 6.2% shorter median Node batch coexists with a slower median individual call. Expensive calls matter to batch totals. The p95 was about 23% lower and the draw phase used about 8% less CPU. Batch ranges overlap, and a separate 12-round CPU experiment recorded nearly identical elapsed medians, 122.96 ms for Pele and 123.14 ms for Siren. A general speed advantage is unproven.

The [earlier Siren](https://github.com/adewale/siren/tree/ee4868bdb777225f1facc117d05774d604760766) used 149.98 ms of thread CPU for the same 522-source batch. The candidate used 18.7% less. We [bulk-copied output and skipped unnecessary UTF-16 scans](https://github.com/adewale/siren/commit/3abec97), [reduced temporary strings in escaping and coordinate formatting](https://github.com/adewale/siren/commit/ef11236), and skipped redundant cleanup on simple inputs. The binding reuses WASM memory without caching SVGs. Those measurements cover all intervening changes, so they cannot attribute an exact savings to each edit.

The raw Blood factory took 71.84 ms of CPU per batch. It does less work than the full public module. A public source call prepares the JavaScript model and detailed diagnostics, then invokes the Blood renderer, which parses retained text itself. The browser also crosses the host boundary for canvas measurements. Neither path makes WebAssembly inherently faster. In the [browser start control](data/matched/browser-start.json), the first ordered DaveBench pass after 30 warm-ups took 777 ms in Pele and 1,083 ms in Siren. The third took 304 and 407 ms. The browser disadvantage persisted after warm-up. The next profiling targets are the two parsing passes and text measurement calls. Preserve exact error locations and font invalidation when testing alternatives.

## Transfer and memory costs

| Artifact or process metric | Pele | Siren |
| --- | ---: | ---: |
| Self-contained JS module | 729,332 B | 1,419,684 B |
| Same module, gzip level 9 | 276,067 B | 922,038 B |
| Retained JavaScript heap increase | 13.66 MiB | 7.20 MiB |
| Retained external memory increase | < 0.01 MiB | 3.27 MiB |
| Retained RSS increase | 58.66 MiB | 62.82 MiB |
| Peak process RSS | 93.66 MiB | 95.69 MiB |

The [memory experiment](data/matched/memory.json) used medians of five fresh processes after three passes each. Siren's JS heap increase was about 47% smaller. The embedded binary, decoder, compiled code and external storage still cost memory. The WASM linear memory grew from 384 KiB to 576 KiB. Linear memory can overlap external storage in process accounting. Do not sum these columns to estimate total memory.

The full browser module was 3.34 times Pele's gzip size. Compact glue, size-oriented WASM compilation and lazy initialization help, but adding grammar validation grew the compressed module by 44,408 bytes against ee4868b. The loader defers compilation and allocation while still downloading the embedded bytes. For static pages, [precompile SVG](../js/compile.mjs) and ship no renderer. For an application that only needs the lower-level rendering contract, load the factory and the separate WASM resource. Their combined gzip size is 795,959 bytes. The public module remains appropriate for extensions and reference diagnostics.

For runtime dependencies, installation and ported library functions, see [the dependency inventory](PORTS.md#dependencies-and-provenance). The Linux executable links to the system C library. The web package needs no npm dependencies at runtime.
