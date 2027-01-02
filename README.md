# Siren

Render Mermaid diagrams as SVG from the command line, Node.js or a browser. Siren is a [Blood](https://github.com/anomalyco/blood) port of [Pele](https://pele.run) with native, WASI and synchronous JavaScript builds.

![An approval flow. Approved drafts go to publication and rejected drafts return for revision.](https://raw.githubusercontent.com/adewale/siren/main/docs/examples/review.svg)

[Features and who they’re for](https://github.com/adewale/siren/blob/main/docs/FEATURES.md) · [Diagram source](https://github.com/adewale/siren/blob/main/docs/examples/review.mmd) · [Open a .mmd file in Blood By Example](https://blood-by-example.annualclock32.chatgpt.site/workbench/#siren)

## Use the npm package

Install the preview from npm, or [build it yourself](#build-from-source). The `@next` tag selects the newest preview. We tested the package on Linux with Node 22.23.4, Node 24.19.0 and Bun 1.4.2, and on Apple silicon with Node 24.22.3, Node 26.13.1 and Bun 1.4.4.

```sh
npm install @ade_oshineye/siren@next
printf 'flowchart LR\n  Draft --> Publish\n' | ./node_modules/.bin/siren -o diagram.svg
```

The [0.0.2 release](https://github.com/adewale/siren/releases/tag/v0.0.2) has the same archive. Install it with `npm install https://github.com/adewale/siren/releases/download/v0.0.2/ade_oshineye-siren-0.0.2.tgz`.

The command needs Node 18.3 or later. See [supported environments](https://github.com/adewale/siren/blob/main/docs/USAGE.md#supported-environments) for CommonJS and TypeScript.

**For agents**, start with `./node_modules/.bin/siren --capabilities --json`. Keep the Mermaid source. Use `siren --json -o diagram.svg input.mmd` to render once, or `siren --check --json input.mmd` for diagnostics alone. See the [agent contract](https://github.com/adewale/siren/blob/main/docs/AGENTS.md) and [Bun and CLI guide](https://github.com/adewale/siren/blob/main/docs/ACCESS.md).

For the JavaScript API, save this as `diagram.mjs` and run `node diagram.mjs > review.svg`.

```js
import { render } from '@ade_oshineye/siren/node'

const { svg } = render('flowchart LR\n  Draft --> Review --> Publish')
console.log(svg)
```

For a browser, import `@ade_oshineye/siren` with a bundler or copy the self-contained `dist/index.js` from the package. Keep the [license notices](https://github.com/adewale/siren/blob/main/docs/USAGE.md#choose-a-build) with redistributed code.

## Build from source

From a checkout with [Blood 0.0.30](https://github.com/anomalyco/blood/releases/tag/v0.0.30) and [Clang for your platform](https://github.com/adewale/siren/blob/main/docs/USAGE.md) on your path, render the [flowchart above](https://github.com/adewale/siren/blob/main/docs/examples/review.mmd).

```sh
blood build siren.main -o siren
./siren < docs/examples/review.mmd > review.svg
./siren --text < docs/examples/review.mmd
```

The [native flowchart tools](https://github.com/adewale/siren/blob/main/docs/USAGE.md#native-flowchart-tools) also export JSON geometry, ASCII and static SVG.

For JavaScript, add Node 24.4 or newer in the 24 series, Git and LLD with `wasm-ld`. Build the module locally.

```sh
npm ci --ignore-scripts
npm run upstream
npm run build:web
npm pack --ignore-scripts
```

Install `ade_oshineye-siren-0.0.2.tgz` in a separate project.

[Verification](https://github.com/adewale/siren/blob/main/docs/verification.md) · [Release checklist](https://github.com/adewale/siren/blob/main/docs/PREVIEW.md) · [Usage and options](https://github.com/adewale/siren/blob/main/docs/USAGE.md) · [Browser controls](https://github.com/adewale/siren/blob/main/docs/USAGE.md#interactive-diagrams) · [Static sites](https://github.com/adewale/siren/blob/main/docs/USAGE.md#static-pages-and-streaming)

![Power from wind, solar and hydro flows through the grid and a battery to homes, industry and transit.](https://raw.githubusercontent.com/adewale/siren/main/docs/examples/power.svg)

[Power diagram source](https://github.com/adewale/siren/blob/main/docs/examples/power.mmd) · [Cache sequence](https://raw.githubusercontent.com/adewale/siren/main/docs/examples/cache.svg) · [Rebuild these illustrations](https://github.com/adewale/siren/blob/main/evaluation/readme.mjs)

## Compatibility

Siren renders all [522 examples](https://github.com/adewale/siren/blob/main/COMPATIBILITY.md) from [Pele 1.13.0](https://github.com/adewale/siren/blob/main/upstream.lock). In Node, 519 SVGs match byte for byte. Two reserve more room for emoji and one keeps Sankey ribbons inside their bars. Across [2,125 additional inputs](https://github.com/adewale/siren/blob/main/tests/corpora/README.md#pele-render-tests), both renderers accept 1,512 and reject 613. Two drawings differ. Siren routes around services and fits the Sankey bands.

Across [43 suites](https://github.com/adewale/siren/blob/main/docs/verification.md#what-makes-strict-comparison-fail), all 113,532 accept or reject decisions agree. Of 66,804 successful renders, 98.12% match Pele byte for byte.

We traced [101 distinct inputs with different SVGs](https://github.com/adewale/siren/blob/main/docs/SVG-DIFFERENCES.md) in the four Node source benchmarks. Siren corrects a demonstrated problem in 43. The other 58 reflect emoji widths, Gantt colors or layout choices. ZenUML is unsupported. See [verification and model editing limits](https://github.com/adewale/siren/blob/main/docs/verification.md). Run `npm run verify:fixes` locally. `npm run verify` flags every difference from Pele.

## How Siren compares

**Pele still led on uncached renders.** Recomputing 522 diagrams took Pele 146.71 ms, external Siren 149.83 ms and embedded Siren 153.28 ms. Each Siren build beat Pele in three of eight rounds. With 503 drawing hits, embedded Siren took 13.56 ms.

The table shows **milliseconds per 522 diagrams** across 33 families in Node. Lower is better. Recompute disables Siren’s caches before warm-up. Peers use their default APIs. Default repeat lets Siren reuse work. The last two columns use the same 16 MiB application cache for result records or SVG strings. Bezel returns only strings.

<!-- cache-comparison -->
| Node · 522 inputs | Recompute | Default repeat | Record LRU | SVG LRU |
| --- | ---: | ---: | ---: | ---: |
| Siren embedded WASM | 153.28 | 13.56 | 0.684 | 0.678 |
| Siren external WASM | 149.83 | 13.26 | 0.715 | 0.613 |
| Pele | 146.71 | 146.71 | 0.725 | 0.698 |
| Ondine | 87.40 | 87.40 | 1.268 | 1.118 |
| Bezel | 86.89 | 86.89 | — | 1.035 |
<!-- /cache-comparison -->

![Two Siren charts showing rendering time with reuse disabled and the effect of priming half or all the inputs](https://raw.githubusercontent.com/adewale/siren/main/docs/examples/cache-comparison.svg)

In a [matched comparison](https://github.com/adewale/siren/blob/main/docs/CACHE-BENCHMARK.md#what-the-public-api-costs), the current public Node entry beat the previous build in six of eight rounds. The median time reduction within a round was 8.0%. The lower-level WASM factory took 80.13 ms. It skips the public grammar and model layer. [What we learned from Zebra, Ondine and Bezel](https://github.com/adewale/siren/blob/main/docs/PORTS.md#what-helped-uncached-wasm).

The [delivery test](https://github.com/adewale/siren/blob/main/docs/CACHE-BENCHMARK.md#delivery-and-startup) timed native Blood at **27.79 ms**, embedded WASM at **148.58 ms** and external WASM at **149.14 ms**. Native calls Blood directly. This test discarded results after counting bytes. The table above retained and verified every result.

On the [original 247 inputs](https://github.com/adewale/siren/blob/main/docs/CACHE-BENCHMARK.md#the-original-247-inputs), uncached external Siren took **60.18 ms**, embedded Siren **62.01 ms** and Pele **62.51 ms**. Each Siren build won two of four rounds against Pele. With built-in caching, embedded Siren took 6.21 ms and Agentic Mermaid 986.44 ms. Zebra’s native Rust cache returned shared results for all 522 inputs in 1.03 ms.

The [benchmark report](https://github.com/adewale/siren/blob/main/docs/CACHE-BENCHMARK.md) includes the original 247 inputs, Agentic Mermaid, Zebra Mermaid, startup costs, hit counts and raw timings. The old 5.32 ms versus 48.64 ms comparison measured revisits. It overstated Siren’s advantage for new diagrams.

From a checkout, use `npm run bench` for uncached rendering or `npm run bench -- --cached` for repeats. The new [cache controls](https://github.com/adewale/siren/blob/main/docs/USAGE.md#cache-controls) are available on `main` and postdate the 0.0.2 package.

<details>
<summary>Historical browser, memory, bundle size and repeated-render measurements</summary>

[Flowchart and Trident results](https://github.com/adewale/siren/blob/main/docs/COMPACT.md#final-comparison) for [c6e16ac](https://github.com/adewale/siren/tree/c6e16ac). On 114 flowcharts in Node, fresh renders took 12.38 ms, parsed redraws 7.41 ms and edits 8.56 ms. Across five corpora the compact format cut input traffic by 26%. Retaining graphs cost 320 KiB more WebAssembly capacity in the eviction test.

| Trident | Correct labels / 127 | SVG ms | PNG s |
| --- | ---: | ---: | ---: |
| Siren | 126 | 641.3 | 10.12 |
| Ondine | 124 | 381.3 | 9.49 |
| Bezel | 125 | 535.0 | 9.90 |
| Pele | 125 | 946.1 | 10.12 |

All four finished the same 1,306 of 1,342 Chromium inputs. Times are medians of three runs. Siren and Pele tied for SVG rank under Trident’s overlap rule. In a [separate browser comparison](https://github.com/adewale/siren/blob/main/docs/COMPACT.md#trident-browser-exports), flowcharts improved in 9 of 12 rounds. The all-diagram medians differed by 0.15 ms.

### Earlier cross-platform study

The charts and figures below use the [35b6d48 measurements](https://github.com/adewale/siren/blob/main/docs/PERFORMANCE.md) for a consistent comparison across memory, size and speed.

On 522 diagrams across 33 families, a warm Node pass took **9.25 ms** for portable Siren, 49.57 ms for Ondine and 115.44 ms for Pele. Siren’s optional Linux addon took 8.60 ms.

On a [first pass after import](https://github.com/adewale/siren/blob/main/docs/PERFORMANCE.md#first-and-recurring-visits) the same 522 documents took 481 ms for Siren, 301 ms for Ondine and 445 ms for Pele. Siren can reuse successful validation and retain drawings after a repeat. The cache helps an editor revisiting diagrams more than a batch of new files.

![Four Siren charts comparing warm Node render time, peak memory, gzip size and browser SVG export time for Siren, Pele, Ondine and Bezel](https://raw.githubusercontent.com/adewale/siren/main/docs/examples/performance.svg)

Lower is better in each panel. Siren rendered the [four charts](https://github.com/adewale/siren/blob/main/evaluation/scorecard.mjs) from the saved measurements.

<!-- current -->
| Renderer | Node ms | Peak MiB | gzip KiB | SVG ms | PNG s |
| --- | ---: | ---: | ---: | ---: | ---: |
| Siren | 5.32 | 78.9 | 924 | 643.7 | 9.95 |
| Pele | 48.64 | 102.4 | 267 | 778.0 | 10.17 |
| Ondine | 37.05 | 126.2 | 1239 | 392.8 | 9.07 |
| Bezel | 43.80 | 316.0 | 2001 | 487.1 | 10.82 |
<!-- /current -->

Node times cover 247 repeated drawings. Siren could reuse its cached results. Peak memory covers the whole process. Size counts the Node payload. Trident timed 1,342 Chromium attempts including 1,306 successes per renderer. Ondine led both browser timings. Siren tied for second on PNG under Trident’s overlap rule. Ondine uses a smaller module in the browser.

**[Blood Mermaid](https://github.com/adewale/siren/blob/main/docs/BLOOD-MERMAID.md)** drew 149 of the 522 examples. Siren drew all 522. On those 149 in native Blood, Siren took 5.24 ms and peaked at 3.48 MiB. Blood Mermaid took 3.18 ms and peaked at 1.72 MiB.

Siren met four of eight [performance targets](https://github.com/adewale/siren/blob/main/docs/PERFORMANCE.md). Warm Node time, Node peak memory, native time and PNG passed. First draw, SVG export, gzip size and native peak memory remain [open](https://github.com/adewale/siren/blob/main/docs/SESSION-REVIEW.md).

</details>

<details>
<summary>Earlier study of 25 renderers, including native ports, correctness and size</summary>

The tables below compare [Siren 0711abf](https://github.com/adewale/siren/tree/0711abf) with pinned builds on Linux. Browser timings for the other engines come from earlier runs on this host.

On [522 repeated diagrams](https://github.com/adewale/siren/blob/main/docs/BENCHMARKS.md#the-522-documentation-examples), the Linux binding took 44.1 ms, Ondine 61.7 ms, standard Siren 79.9 ms and Pele 118.0 ms. On the final timed pass Ondine led the binding, 40.2 to 42.5 ms. Pele had the quicker first Node draw (52.9 vs 76.6 ms) and smaller bundle.

### Browser exports

[Trident](https://github.com/adewale/siren/blob/main/docs/TRIDENT.md) measured visible labels separately from export time. All four engines completed the same 1,306 of 1,342 exports. Times are medians of three Chromium runs. One Siren label check timed out on the shared host. An [isolated repeat](https://github.com/adewale/siren/blob/main/docs/data/performance/trident-quiet-drawing.json) passed 126 of 127 with identical SVGs. The remaining input requires ZenUML.

<!-- browser -->
| Renderer | Label checks passed / 127 | SVG / batch | PNG / batch |
| --- | ---: | ---: | ---: |
| **Siren** | 125 | 765 ms | 11.06 s |
| Pele 1.13 | 125 | 873 ms | 11.05 s |
| Ondine | 124 | 402 ms | 10.22 s |
| Bezel | 125 | 509 ms | 10.06 s |
<!-- /browser -->

### Headless rendering

The [study](https://github.com/adewale/siren/blob/main/docs/PORTS.md) covers 25 renderers and measures Siren in three builds. We timed the same 247 diagrams across 8 families that **every** build drew. The eight-family Rust port limits this sample, which includes 112 flowcharts. See the [33-family results](https://github.com/adewale/siren/blob/main/docs/BENCHMARKS.md#how-warm-up-affects-the-comparison) for the broader workload. Times cover one batch, with three warm-ups and seven timed passes in each of eight fresh processes.

**RSS** is median peak process memory, including startup. **Raw / gzip** counts the JS or WASM bundle, native executable with driver, or Kotlin JARs. Node and the JVM are excluded from file size. Compare sizes within a host.

**Correctness** uses all 5,790 inputs. **Drawn** counts returned SVGs. **Disagree** counts different accept or reject decisions and faults. **Exact SVG** counts byte matches against Pele’s 5,634 drawings. Changing a CSS prefix can bring that count to zero.

<!-- resources -->
**Standard Siren took 22% less time and used 8% less peak memory than Pele** on this batch. Its gzip bundle was 3.5× as large.

| Renderer | Build | ms | RSS MiB | Raw / gzip KiB | Drawn | Disagree | Exact SVG |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| **Siren** | Node · WASM | 39.89 | 83.1 | 1,467 / 931 | 5,634 | 0 | 5,522 |
| Pele 1.13 | Node · JS | 51.26 | 90.7 | 712 / 267 | 5,634 | 0 | 5,634 |
| **Siren** | Node-API | 18.14 | 55.3 | 6,817 / 3,033 | 5,634 | 0 | 5,522 |
| Ondine | Node · fast WASM | 44.48 | 125.2 | 3,600 / 1,239 | 5,634 | 0 | 0 |
| Bezel | Node · Trident adapter | 55.71 | 391.6 | 6,191 / 2,001 | 5,634 | 0 | 0 |
| pele.mbt | Node · WASM | 95.30 | 122.4 | 2,226 / 903 | 5,634 | 0 | 5,634 |
| Nimaki | Node · JS | 481.47 | 167.6 | 3,093 / 684 | 5,634 | 0 | 5,633 |
| **Siren** | Native Blood | 9.96 | 3.6 | 4,013 / 1,952 | 5,634 | 0 | 5,522 |
| pele-go (Broderick-Westrope) | Go | 24.58 | 14.5 | 8,124 / 3,348 | 5,634 | 0 | 5,276 |
| pele-go (elvis972602) | Go | 22.80 | 15.9 | 8,464 / 3,485 | 5,629 | 5 | 5,628 |
| pele-go (imuxin) | Go | 37.21 | 14.5 | 7,064 / 2,966 | 5,601 | 47 | 0 |
| Limu | Go | 25.22 | 15.4 | 8,548 / 3,445 | 5,634 | 0 | 0 |
| pele_dart | Dart AOT | 27.07 | 20.0 | 10,177 / 4,043 | 5,626 | 8 | 5,622 |
| pele-zig | Zig | 9.29 | 2.6 | 2,374 / 1,128 | 3,117 | 2,517 | 2,877 |
| Fermaid | Rust | 15.84 | 5.1 | 4,491 / 1,897 | 5,633 | 3 | 0 |
| limu-rs | Rust | 16.81 | 5.7 | 5,082 / 2,124 | 5,634 | 0 | 0 |
| Pelago (themeable) | Rust | 17.63 | 5.4 | 4,811 / 2,013 | 5,258 | 376 | 5,255 |
| Pelers | Rust | 16.93 | 8.4 | 6,882 / 2,777 | 5,634 | 0 | 0 |
| pele-rs (autistic-computer) | Rust | 19.93 | 6.0 | 4,129 / 1,645 | 2,731 | 2,907 | 0 |
| pele-rs (Hexuria) | Rust | 20.23 | 5.4 | 4,640 / 1,946 | 5,631 | 3 | 5,564 |
| pele-rs (nexmoe) | Rust | 17.46 | 5.4 | 4,727 / 2,002 | 5,633 | 1 | 5,370 |
| pele-rs (vijayksingh) | Rust | 19.46 | 9.4 | 7,607 / 3,022 | 5,634 | 0 | 4,552 |
| pele_typst (core) | Rust | 23.88 | 11.2 | 8,394 / 2,787 | 5,634 | 0 | 5,567 |
| Rune (core) | Rust | 23.69 | 6.4 | 5,691 / 2,349 | 5,634 | 0 | 5,634 |
| Zebra Mermaid | Rust | 14.28 | 7.4 | 9,857 / 3,949 | 5,634 | 0 | 5,620 |
| pele (tnorbye) | Kotlin/JVM | 184.82 | 297.5 | 4,252 / 4,033 | 5,634 | 0 | 5,634 |
| pele_kotlin (Reaziii) | Kotlin/JVM | 176.17 | 274.9 | 4,095 / 3,874 | 5,632 | 2 | 5,627 |
<!-- /resources -->

[Swift and Business Central](https://github.com/adewale/siren/blob/main/docs/PORTS.md#platform-specific-ports) require other hosts. [Raw samples](https://github.com/adewale/siren/blob/main/docs/data/performance/resources-all.json) · [Versions and reproduction](https://github.com/adewale/siren/blob/main/evaluation/ports/resources/README.md) · [Gallery](https://github.com/adewale/siren/blob/main/docs/PORTS.md#visual-review)

</details>

### What the numbers miss

The [Agentic Mermaid review](https://github.com/adewale/siren/blob/main/docs/AGENTIC-MERMAID.md) led to fixes for model edits, contrast and four shared drawing errors. In the original Trident order, Siren reused 634 previews. Separating identical neighbors preserved every result and reduced preview hits to zero.

Pele 1.13 drops a reverse arrowhead, overlaps retry labels and routes links through unrelated services in [three examples](https://github.com/adewale/siren/blob/main/docs/ENGINEERING.md#three-bugs-in-pele-1130). Siren assigns crowded self-loops on the same node to separate bands before routing. That prevents those captions from sharing a slot by construction. [Geometry tests](https://github.com/adewale/siren/blob/main/tests/loop-clearance.mjs) check the result.

[Layout trials](https://github.com/adewale/siren/blob/main/docs/LAYOUT-TRIALS.md) include negative results and the memory cost of faster searches. [Open performance work](https://github.com/adewale/siren/blob/main/docs/PREVIEW.md#remaining-performance-work) includes startup, portable size and fresh draws.

## Ideas we borrowed

| From | What changed in Siren |
| --- | --- |
| Mermaid 13 | Count neighbors before allocating a flat adjacency array. |
| Limu | Merge wide ranks while preserving tie order. |
| imuxin’s pele-go | Search nearby caption candidates before scanning the whole diagram. |
| Zebra | Avoid building a second model for simple source draws. Keep editable models independent. |
| Ondine | Ship only the diagram families a page needs. Return large SVGs without running layout twice. |
| Bezel | Skip markup processing for plain labels. |
| Pelers | Write coordinates directly into the SVG buffer. Offer a native Node binding. |
| Nimaki | Change one byte and check that the comparison catches it. |
| pele-go and pele_dart | Pin upstream, freeze the clock and replay edits through both engines. |
| [Agentic Mermaid’s Basalt branch](https://github.com/adewale/siren/blob/main/docs/BASALT.md) | Reuse a preview only when the source, options and font state allow it. |

[Porting with AI agents](https://github.com/adewale/siren/blob/main/Porting_lessons.md) · [Tracking Pele](https://github.com/adewale/siren/blob/main/docs/USAGE.md#track-pele) · [Dependencies and other ports](https://github.com/adewale/siren/blob/main/docs/PORTS.md) · [MIT license](https://github.com/adewale/siren/blob/main/LICENSE) · [Pele license](https://github.com/adewale/siren/blob/main/LICENSE.pele)
