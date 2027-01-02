# What the other ports taught us

The [README comparison](../README.md#how-siren-compares) covers 25 renderers we could exercise on Linux, including Pele 1.13 and Siren. All 27 builds have timing, peak RSS, payload size and correctness results. The [raw report](data/performance/resources-all.json) preserves each process sample. [Engineering notes](ENGINEERING.md) describe upstream defects, local invariants and changes worth testing.

## Which implementations count?

We included independently implemented Mermaid-to-SVG engines that identify Pele as a reference or port, plus the original. The study covers the public projects we identified. A different implementation can target an older Pele release or a subset of the grammar. It still faces the same 1.13 reference. The results describe the specified builds, including the selected theme, library and host.

The original panel covered twelve renderers. The [additional adapters](../evaluation/ports/resources/README.md#all-measured-ports) cover thirteen more implementations.

| Sources and pinned builds | What ran |
| --- | --- |
| [Go](../evaluation/ports/resources/go/README.md) | firede/Limu, elvis972602/pele-go, imuxin/pele-go |
| [Rust](../evaluation/ports/resources/rust/README.md) | firede/limu-rs, tenyi/Fermaid, nexmoe/pele-rs, osmelmora/Rune and vini-fda/pele_typst. We used the native libraries, excluding the Rune UI and Typst host. |
| [Rust, Pele 1.6 baseline](../evaluation/ports/resources/vijay/README.md) | vijayksingh/pele-rs with its built-in engine |
| [Zebra](../evaluation/ports/resources/rust/zebra.sh) and [Zig](../evaluation/ports/resources/zig/build.sh) | entropysniper-app/zebra-mermaid and DivyanshGolyan/pele-zig |
| [Kotlin](../evaluation/ports/resources/kotlin/README.md) | tnorbye/pele and Reaziii/pele_kotlin on OpenJDK 21 |

Check the extra fields in the raw report before interpreting totals. For example, imuxin drew 5,601, including seven inputs Pele rejected, and missed 40 that Pele drew. That gives 47 disagreements. The two Limu implementations matched every acceptance decision but use different SVG representations. The tnorbye and Rune builds matched all 5,634 SVGs. We did not score error wording or browser fidelity for these additional adapters.

The [repository review](UPSTREAM-ISSUES.md) also turned up copies, older forks and wrappers. We counted 4o4E/pele with tnorbye, douglance/pele-rs with vijayksingh, tmnd1991/nimaki with pietroppeter, norman-abramovitz/pele-go with Broderick-Westrope and BiwaAnalytics/pelers with its original project. Packages that run Pele's JS, embed its SVG or supply an editor integration do not add a new layout engine.

## Platform-specific ports

These numbers come from their authors. Neither project ran in our Linux panel. A dash means no comparable result.

| Project | Time | Peak RSS | Payload | Correctness |
| --- | --- | --- | --- | --- |
| [Graphite-Note/MermaidDiagrams](https://github.com/Graphite-Note/MermaidDiagrams/blob/3e7f487acedcc5001b31937756ca507737bbf605/Package.swift#L14-L22) · Swift | [3.82 µs median with SVG vs 21.23 µs for Pele](https://github.com/Graphite-Note/MermaidDiagrams/blob/3e7f487acedcc5001b31937756ca507737bbf605/docs/Benchmarks.md#L40-L44), 114 examples, M5 Max, 0.8.0 | — | — | [22 known differences across 825 scene checks](https://github.com/Graphite-Note/MermaidDiagrams/blob/3e7f487acedcc5001b31937756ca507737bbf605/docs/Tests.md#L8) |
| [hougaard/AL-Mermaid](https://github.com/hougaard/AL-Mermaid/tree/5477ed765775dfb70e293a63ad7bb963870bd253) · AL | — | — | — | — |

Swift requires Apple frameworks. Its scene check considers dimensions, text and edge counts, and its retained layout heap is a different quantity from peak process RSS. AL requires a Business Central server. No Linux value was inferred for either port.

## Original twelve renderers

We tested Pele 1.13, Siren and ten other ports against the same 5,790 inputs. The [reproduction guide](../evaluation/ports/README.md) covers the first seven engines, [two release artifacts](../evaluation/ports/portable.md) and [three more Rust ports](../evaluation/ports/extra-README.md). The [source notes](PORT-NOTES.md) distinguish release builds from source snapshots. None of the other ports ships with Siren.

### Compatibility has several meanings

Pele drew 5,634 inputs and rejected 156. Each suite column counts exact SVG strings out of Pele's successful draws. The final column counts identical error codes out of 156. The error column in this study is less strict than Siren’s own gate, which checks diagnostics, positions, metadata, browser measurement and generated edits separately. The repeated DaveBench inputs retain their original weights.

| Engine | Docs / 522 | Drawing / 126 | DaveBench / 1,306 | Mermaid 13 / 3,680 | Same error code |
| --- | ---: | ---: | ---: | ---: | ---: |
| [Siren 0711abf](https://github.com/adewale/siren/tree/0711abf) | 519 | 117 | 1,290 | 3,596 | 156 |
| Bezel 0.2.26 | 0 | 0 | 0 | 0 | unavailable |
| Ondine 0.0.3 | 0 | 0 | 0 | 0 | 156 |
| pele-go | 492 | 124 | 1,238 | 3,422 | 156 |
| pele_dart | 522 | 126 | 1,304 | 3,670 | 156 |
| pele-rs (autistic-computer) | 0 | 0 | 0 | 0 | 141 |
| pele.mbt 0.2.0 | 522 | 126 | 1,306 | 3,680 | 156 |
| Nimaki 0.4.0 | 522 | 126 | 1,306 | 3,679 | 156 |
| Pelers 0.1.0-alpha.5 | 0 | 0 | 0 | 0 | 156 |
| pele-rs (Hexuria) | 516 | 126 | 1,294 | 3,628 | 156 |
| Pelago (themeable) | 521 | 126 | 1,304 | 3,304 | 156 |
| Pelago (static) | 0 | 0 | 0 | 0 | 156 |

* Siren drew all 5,634, with 5,522 exact SVGs and 112 [reviewed differences](verification.md). Its headless text metrics reserve more room for emoji. Deliberate geometry differences include bar endpoints, clipping and obstacle clearance. Comparing the same inputs in Chromium changes the counts.
* Bezel drew exactly the same inputs. Its class names and CSS properties use its own prefix, so even a visually identical SVG fails the byte check. The tested adapter returns unclassified error messages. All 156 rejections agreed.
* Ondine drew precisely the same 5,634 inputs as Pele. Its drawing language, typography and serialization differ. It is an excellent second opinion for input handling. Byte equality gives no credit for its deliberate visual changes.
* Go drew that same set and produced 5,276 identical SVGs. Its own reference is **1.10.0**. A mismatch against 1.13.0 can represent a change in Pele. Recheck against the port's actual pin before filing a defect.
* Dart used CSS variables for comparability. Its default flattened output serves a different use case. It drew 5,626 inputs, of which 5,622 matched exactly. Eight inputs accepted by Pele had no drawing, including two uncaught conversion faults. One involved a Gantt milestone without a duration. The other had an oversized Git branch order. A fault counts as a fault even when both engines produce no drawing.
* The smaller Rust port advertises a subset of eight families. It drew 2,731 inputs, including two accepted only by that port. Review just the supported family before using this broader comparison to judge a drawing.
* MoonBit’s Typst plugin matched every SVG and rejection code when called directly through its WASM interface. This test stops before Typst displays the image. Nimaki’s only difference was a Git diagram at 147 × 91 versus 147 × 89. Both drew the same set as Pele.
* Pelers also drew the same 5,634. Its own `pelers-` prefix changes the bytes throughout. Hexuria targets an earlier Pele and rejected three Gantt examples that Pele 1.13 drew.
* Pelago drew 5,258 in both modes. Its static output resolves CSS variables. With `raw` enabled, 5,255 SVGs matched. Of the 376 lost drawings, 373 were from the Mermaid 13 suite. A single front matter description reproduces a rejection on this build.

See the [first seven engines](data/performance/ports.json) and [five additional ports](data/performance/extra-ports.json) for results and binary hashes. The [harness](../evaluation/ports.mjs) stores the source and output hashes for every port and fixture. It passes a fixed clock to engines that support it and runs in UTC. It does no XML, style or whitespace normalization. Comparing a Rust debug CLI, two native executables and two Node bindings by process elapsed time would conflate startup, serialization, and actual drawing time. The [timings](BENCHMARKS.md) compare public calls and separate Trident exports.

## Visual review

Download the [offline gallery](ports.html) and open it locally. It has eight sources, seven cards per source with three per row on a wide screen, and an enlarged view. Compare the dimensions as well as the fitted cards.

* In the publication workflow (`drawing:3042977d4e6d813b`), Pele, Siren, Bezel, Go and Dart occupy 770 × 125. Ondine uses 836 × 125. Stronger borders and monospaced labels make short identifiers easy to pick out. The longer return arrow and extra width leave less space for text after scaling down to the same card. The smaller Rust port looks very similar to Pele even though the markup differs.
* In the Neovim workflow (`drawing:22e97a0fc1fff023`), Pele's muted rounded nodes leave the labels prominent. Ondine's heavier black outlines make group boundaries easier to trace. Its natural width is 384 instead of 332 at the same 800 height. Retain Pele's default theme for embedders expecting the existing CSS variables.
* In the reverse-arrow example (`drawing:e54c4b6195e240be`), `Top <--> Bot` and `Top <-.- Bot` call for three arrowheads. Only Siren and the smaller Rust port draw the third one. A label inventory alone would miss that.
* In the retry example (`drawing:90e78c1ed707e7e4`), Pele and the five other ports in the gallery overprint repeated labels. Siren places alternate loops on opposite faces. That reduces the number of overlapping caption pairs from 25 to zero. The drawing goes from 1,343 × 256 to 738 × 293. The [geometry tests](../tests/loop-clearance.mjs) check the three known failures and 312 generated cases. Trident now reads all eight retries.

![Pele places all eight retries in the same small area to the right of Queue.](examples/retries-pele.png)

![Siren separates the retries and keeps the start and end nodes aligned.](examples/retries-siren.png)

## Engineering decisions

| Port | Useful practice | What we applied in Siren |
| --- | --- | --- |
| [Bezel](https://github.com/crabtalk/bezel/blob/79a1913fdc479ad5628f32c7f233675992347c21/crates/mermaid/src/text/label.rs) | Skip unnecessary rich text processing on simple labels | Bypass markup scans for plain labels and avoid decoding printable ASCII as multibyte text. |
| [Pelers](PORT-NOTES.md) | Write directly into the SVG buffer and expose a native renderer to Node | [Flowchart paths](../src/diagrams/flow_route.blood) append numbers and labels in place. A [local Linux build](USAGE.md) calls Blood through Node-API and falls back to WASM for callbacks. |
| [Ondine](https://github.com/wevm/ondine/tree/51ba8db369fd8b355ba30fe517ce9e345c427a21) | Rust compiler with feature-selected families, lazy fast compiler, small browser modules, build-time Markdown and Vite paths | [Static SVG compilation](../js/compile.mjs), lazy embedded WASM, streaming via [the factory](../js/siren.mjs), a raw WASM loader for Node and [family-specific builds](../tools/subset.mjs). |
| [Go](https://github.com/Broderick-Westrope/pele-go/blob/8e1d852eb7d9a613601558e7cc08b83fa7ebbbb0/docs/parity.md) | Replay upstream calls with equivalent text measurement, dates and fuzz inputs | Added an explicit CLI clock, UTC leap-day and epoch controls, parse-then-render comparisons and replay of all 6,000 edits through both host measurement paths. Trident separately runs original Mermaid callbacks. |
| [Dart](https://github.com/tkinnis/pele_dart/blob/43a312718460dedb2f4ec9323917d7e1ecefd254/UPSTREAM.md) | One machine-readable upstream pin and per-module status | Keep [the lock](../upstream.lock) authoritative for source, model generation, differential testing and regeneration. Treat overflow and invalid dates as separate cases from ordinary parser rejections. |
| [Rust subset](https://github.com/autistic-computer/pele-rs/tree/2be4e4a50ef557b8dd76f5cc1d005ee14e1ebf93) | Explicit support boundaries | Separate package APIs, plugin behavior and rendering from the standalone factory, CLI and WASI. Count unsupported, unknown, and failed observations separately. |
| [Nimaki](PORT-NOTES.md) | Run a known-bad oracle comparison | [Change one label byte](../tests/contract.test.mjs) and require strict verification to identify the right case. |
| [Basalt](BASALT.md) | Prove a previous result is safe to reuse | The [preview guard](../verification/Preview.md) checks source, font state and options before reusing a drawing. |

Ondine's published all-family fast and size-oriented WASM binaries measured 3,678,935 and 1,477,928 bytes respectively, or 1,270,443 and 637,238 with gzip level 9. These binary sizes exclude loaders, JS grammar and optional integrations. For Siren, see the [delivery sizes by entry point](BENCHMARKS.md#delivery-size). The Bezel benchmark adapter includes the binary and glue in one file, 2,038,029 bytes compressed. That number applies only to the adapter used by Trident. The [factory](../js/siren.mjs) can load a binary independently. The default JS module includes the compressed binary and decoder. The [streaming browser entry](USAGE.md) supports the full API with separate assets. Lazy initialization defers decompression, compilation and memory allocation. Static pages can ship only the resulting SVG. Measure the whole delivery path used by the application.

### What helped uncached WASM

| Source | Decision in Siren | How we checked it |
| --- | --- | --- |
| [Zebra’s borrowed model](https://github.com/entropysniper-app/zebra-mermaid/blob/a003fd7b6a2b03b84546fd2296f7d53e6ad407c3/crates/zebra-mermaid/src/engine.rs#L141-L150) | Avoid building a second model for source-only draws that pass a sufficient grammar. New cases include Git histories, ER relations and standalone named shapes. Public `parse()` still returns a fresh, editable model. | [Compare each admitted source to the full parser](../evaluation/source-checks.mjs), including errors and links. A missed shortcut costs time. A false acceptance changes the API. |
| [Ondine’s compiler](https://github.com/wevm/ondine/tree/51ba8db369fd8b355ba30fe517ce9e345c427a21) | Keep the host boundary small. The registry indexes the pinned detectors by initial character, loads each grammar once and creates a fixed set of result fields. No source or drawing is retained when caching is off. | [Exercise all detector aliases](../tests/grammar-dispatch.mjs) and [retry interrupted module initialization](../tests/lazy-grammars.mjs). The [factory comparison](CACHE-BENCHMARK.md#what-the-public-api-costs) isolates the remaining host work. |
| [Bezel’s handling of plain labels](https://github.com/crabtalk/bezel/blob/79a1913fdc479ad5628f32c7f233675992347c21/crates/mermaid/src/text/label.rs) | Decode each pair of printable glyph metrics together and borrow unchanged entity text. Rich labels, emoji and Canvas callbacks retain their original paths. | [Check advances against the original formula](../src/text/label_tests.blood) and compare complete drawings on both headless and browser hosts. |

Flat flowcharts go straight to the [same layered solver](../src/diagrams/flow_path.blood). The fast path preserves parallel links and self-loops. Grouped graphs, swimlanes and calls with work quotas still take their general paths. With Blood allocation counters on the 114 flowchart examples, this change alone reduced native heap allocations from 14,363 to 13,453 and buffer copies from 641 to 547. These counts do not measure elapsed WASM time.

We also tried storing a short caption inline, inspired by [Zebra’s label representation](https://github.com/entropysniper-app/zebra-mermaid/blob/a003fd7b6a2b03b84546fd2296f7d53e6ad407c3/crates/zebra-mermaid/src/text/render_label.rs). On 522 documents the prototype saved 262 native allocations but increased total allocated bytes by 54,072 and added 1,342 bytes to WASM. We dropped it. Adding an inline field to every label had a cost even on diagrams that never used it.

We also tested extra checks for state and class diagrams, one combined allocation for transfer buffers, shared preprocessing and a rewrite of line wrapping. Each prototype matched all 522 examples. None reduced main-thread CPU time in a majority of 24 alternating trial passes. The [optional compiler profile](CACHE-BENCHMARK.md#compiler-settings) also failed to beat Pele in the public API comparison.

We tried Binaryen 130 on the external module after the main campaign. More aggressive inlining grew WASM from 2,411,926 to 4,084,394 bytes. A separate size pass (`-Os --merge-similar-functions --code-folding -Os`) saved 134,744 raw bytes but only 13,517 gzip bytes. The smaller module matched the default on 19,915 inputs and 522 custom-measurer calls. Neither variant won a majority of eight exploratory pairs against Pele using the same public API worker. We kept Binaryen out of the build.

## Dependencies and provenance

Pele 1.13 and Siren both have zero runtime npm dependencies. Siren's [Blood manifest](../package.blood) has no third-party libraries. For native and WASI builds we implemented the diagram-specific parsers, a limited front matter and directive reader, UTF-16 counting, entity handling, text metrics, graph layout and routing, calendar arithmetic, link and paint policies, XML escaping and SVG output in Blood. The full browser module embeds a Zstandard decoder from [zstddec 0.3.4](../LICENSE.zstddec), pinned as a build dependency. Node uses its built-in Zstandard decoder. Small family selections can instead use our JavaScript DEFLATE reader when that gives a smaller transfer. Neither the split browser entry nor the Node-specific entry embeds a decoder. The implementations cover the operations the diagrams need.

The JavaScript package has a material **source dependency** on MIT-licensed Pele. [Model generation](../tools/model-binding.mjs) bundles its public model grammar, constructors, validation and related helpers. The generated DOM and zoom adapters also come from the pinned checkout. Built-in layout and drawing run in Blood. The shared grammar means identical JS model data and many identical error messages are evidence of API compatibility, with limited independence as parser tests. A host plugin supplies its own implementation. No released Pele JS package is needed to run Siren.

The [lockfile](../package-lock.json) pins nine direct development packages. esbuild and zstddec build the web modules. Pele supplies types and reference results. TypeScript and the Node declarations check consumers and support the corpus extractor. Everystate, fast-check, Playwright Core and xmldom support verification. The other 28 records cover pure-rand, undici-types and 26 optional esbuild platform binaries. The [installed archive test](../tests/package.mjs) checks integrity fields and recorded licenses, installs offline and compares distributed notices with Pele, zstddec (MIT and BSD-3-Clause), Blood 0.0.30 and Unicode. These notices cover their respective components. [Siren’s original code](../LICENSE) is MIT licensed.

The build uses Blood, LLVM tools and Node. Chromium provides real browser metrics for verification. Pele uses tools such as Jison, js-yaml, the Mermaid parser and sanitize-url as development dependencies. We did not have to port those packages wholesale. Go uses a test-only JS engine. Dart uses meta. Ondine's compiler uses Rust standard library facilities and its npm package lists incur along with optional peers. The smaller Rust port uses external crates including regex, serde_yaml and indexmap.
