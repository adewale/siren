# Why Ondine wins on new documents

**Ondine’s architecture does less work on a new source.** Siren pays for a public JavaScript model layer as well as a Blood renderer. The cost is measurable. The remaining speed difference has several plausible causes, including memory management, font measurement and the compiler build. The measurements do not assign a percentage to each.

## Two controlled comparisons

The [local study](data/performance/four/render-paths.json) used Node 24.19.0 and the 522 distinct Pele documents. The first column of times starts after importing the JS entry. It includes reading, compiling and instantiating an external WASM file on first use. The second measures seven shuffled redraws after four passes. The [driver](../evaluation/render-paths.mjs) sets the same non-default source limit for all redraws. This deliberately disables Siren’s validation and drawing reuse. These timings answer a different question from the [default API results](PERFORMANCE.md#first-and-recurring-visits).

| Path | First 522, ms | Warm redraw of 522, ms |
| --- | ---: | ---: |
| Siren public Node entry | 487.39 | 133.95 |
| Siren raw factory, same WASM | 268.13 | 72.58 |
| Ondine 0.0.3 fast WASM | 325.75 | 52.20 |
| Ondine 0.0.3 compact WASM | 248.51 | 63.95 |

* **Change only the Siren entry path.** The raw factory was faster in all eight pairs for both measurements. It beat Ondine fast on seven first visits but only two warmed redraws. Against Ondine compact, first visits split four apiece. The raw factory avoids the [registry](../js/registry.mjs), public model construction and related validation and option handling. This measures their combined cost, including first-use compilation of JS functions. It cannot isolate parsing alone.
* **Change only the Ondine binary.** Its compact module won all eight first visits. Its fast module won six of eight warmed redraws. The same JS wrapper used the published [speed and size profiles](https://github.com/wevm/ondine/blob/51ba8db369fd8b355ba30fe517ce9e345c427a21/Cargo.toml). The fast binary is 3,678,935 bytes. The compact one is 1,477,928 bytes and matches Trident’s browser binary by SHA-256. Its lower startup cost is consistent with less code to load and compile. The two releases also differ in generated instructions.

Each arm ran in eight fresh processes with balanced order and identical shuffles. These are medians of process measurements. All 183,744 SVGs matched their own engine’s expected bytes after timing. The two Siren arms agreed on these successful inputs, as did both Ondine arms. This does not show that the engines agree with each other, or that the raw factory has the public entry’s diagnostics. In an [earlier bypass trial](HOST-TRIALS.md#grammar-authority), skipping validation changed 2,853 diagnostics and accepted two extra invalid inputs.

## How the implementations differ

| Decision | Ondine 0.0.3 | Siren 35b6d48 |
| --- | --- | --- |
| Parse and draw | For a [flowchart](https://github.com/wevm/ondine/blob/51ba8db369fd8b355ba30fe517ce9e345c427a21/crates/compiler/src/diagrams/flowchart.rs#L26-L38), Rust parses one graph and lends it to the renderer. It can still try multiple layouts. | On a full public source call the [JS provider](../js/registry.mjs#L113-L158) builds a model and the [Blood flowchart renderer](../src/diagrams/flow_render.blood#L192-L193) parses the source again. Simple inputs have a checked shortcut. |
| Temporary memory | The [WASM allocator](https://github.com/wevm/ondine/blob/51ba8db369fd8b355ba30fe517ce9e345c427a21/crates/wasm/src/lib.rs#L26-L125) resets a pointer per call and keeps grown memory pages. | [Rank and placement scratch](../evaluation/rank-storage/README.md) is reused within a graph. The [JS binding](../js/siren.mjs#L365-L405) allocates input and output buffers. Nested calls need independent storage. |
| Host interface | [One allocation](https://github.com/wevm/ondine/blob/51ba8db369fd8b355ba30fe517ce9e345c427a21/src/internal/Wasm.ts#L61-L94) holds source and options. Returned fields include dimensions and links. The SVG is still copied. | Siren also writes UTF-8 directly into WASM memory. It processes output policies and reads dimensions back from SVG. Reusing only the host buffers [did little](HOST-TRIALS.md#crossings-copies-and-measurement). |
| Text widths | [Monospace advances](https://github.com/wevm/ondine/blob/51ba8db369fd8b355ba30fe517ce9e345c427a21/crates/compiler/src/text/measure.rs#L1-L30) of 0.6 or 1.2 em with zero-width exceptions. No Canvas calls. | [Headless widths](../src/text/measurer.blood) account for style and emoji clusters. Browser rendering can ask [Canvas](../js/siren.mjs#L213-L245) for actual measurements. Canvas cannot explain the Node gap. |

The [browser run](PERFORMANCE.md#trident) completed the same 1,306 of 1,342 attempts per engine. Ondine took 392.8 ms for SVG against Siren’s 643.7 ms. Ondine’s PNG win cannot be attributed entirely to faster SVG generation. [Only 7.49%](PNG.md) of Siren’s instrumented PNG pass went into successful SVG generation. Different SVG contents and image dimensions can change the cost of browser conversion. An isolated Ondine PNG trace would be needed to apportion that gap.

## When the cache pays for itself

This is a separate [default API study](data/performance/four/visits.json) using embedded Siren and Ondine fast. For each process, add import time to the sum of its first N visits, then take the median. This excludes process startup and the time spent hashing outputs. A visit redraws the same 522 sources in a new order.

| Visits so far | Siren total ms | Ondine total ms | Siren ahead in paired runs |
| ---: | ---: | ---: | ---: |
| 1 | 503.37 | 303.36 | 0/8 |
| 2 | 647.46 | 443.20 | 0/8 |
| 3 | 662.17 | 561.58 | 1/8 |
| 4 | 675.52 | 676.80 | 3/8 |
| 5 | 686.84 | 799.92 | 8/8 |

Siren won the third individual visit in every pair. Recovering the earlier startup and admission costs took longer. The crossover depends on how many sources recur, their sizes and whether the cache can hold them. On this workload median post-collection RSS was 105.45 MiB for Siren and 139.03 MiB for Ondine. An arena can retain pages and a cache can retain strings. Neither number measures just that component.

## Who else is faster

* **Pele** finished the first 522 after import in 445 ms, against Siren’s 481 ms. Its [JS implementation](https://github.com/obsidianmd/pele/blob/3a2f075ee0c3d914f0fad3545fc0f193693975ac/src/core.ts#L128-L172) renders its own model without loading a second WASM renderer. Its Node package also transferred fewer bytes. Siren won on repeats and Trident SVG.
* **Bezel** took 487.1 ms for browser SVG. Its [Rust entry](https://github.com/crabtalk/bezel/blob/79a1913fdc479ad5628f32c7f233675992347c21/crates/mermaid/src/lib.rs#L197-L284) parses to a typed model and passes it to the renderer. The Trident adapter uses static metrics and only needs the SVG. Its Node peak was 316 MiB on the shared 247 versus 78.9 for Siren.
* **Blood Mermaid** took 3.18 ms against 5.24 ms in [native Blood](BLOOD-MERMAID.md#matched-native-measurements), despite emitting over twice as many SVG bytes. It [reserves and batches output](https://github.com/anomalyco/blood/blob/v0.0.30/pkg/mermaid/svg.blood), uses cell-based widths and serves a narrower grammar. Only 149 of 522 documents rendered in both. This comparison rules out language alone as an explanation.
* **Other native ports** were measured in the [earlier panel](../README.md#headless-rendering). Zig’s 9.29 ms beat the then-current 9.96 ms native worker but came with 2,517 acceptance disagreements across 5,790 inputs. A comparison across dates with today’s 8.94 ms would be inconclusive.

## What to try first

Start with a single family. Give a Blood renderer one validated, typed input with source spans. Keep the public model API and compare every diagnostic, option, edit and geometry result before broadening coverage. Then isolate request-scoped allocation and a pre-sized SVG writer in separate trials. Test nested calls, failure cleanup and retained memory after a large document. Keep browser font fidelity and rerun actual first visits.

To reproduce, use the same artifacts and peer output ledger as the [main study](PERFORMANCE.md#repeat-the-comparison). Run `TZ=UTC node evaluation/render-paths.mjs "$PEERS"` with Ondine 0.0.3 installed under `$PEERS/node_modules`. Check the saved medians and artifact identities with `node evaluation/render-paths.mjs --check`.
