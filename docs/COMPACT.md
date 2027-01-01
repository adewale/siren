# Reusing a flowchart in Blood

[Latest measurements](#final-comparison) · [First compact renderer a954931](https://github.com/adewale/siren/tree/a954931dd86a1d66f3c56127dbecbb65f2b72248) · [First graph transfer](SHARED-MODEL.md) · [User guide](ACCESS.md)

Use the same imported module for multiple calls. Use a model to edit individual labels or the direction. Reparse the source when adding or removing nodes, edges or groups.

```js
import { parse, render } from '@adewale/siren'

const diagram = parse('flowchart LR\n A[Draft] --> B[Publish]')
const first = render(diagram)
diagram.nodes.get('A').text = 'Reviewed'
const edited = render(diagram, { maxWidth: 360 })
```

Callers own the mutable public object. A second render can reuse the underlying graph. It still runs layout and produces a new drawing. No handle or disposal API is needed. [Supported edits](../js/model-source.mjs) are checked on every call. The [CLI](ACCESS.md) starts a new process for each invocation, so it does not carry graphs between commands.

## What changed

[The first implementation](SHARED-MODEL.md) assembled a second, delimited copy of a flowchart during parse. Blood received the source as well, split the fields, reconstructed a graph and discarded it after drawing. This slowed fresh renders even though it removed a grammar pass.

* **Parse only.** The [registry](../js/registry.mjs) snapshots the original captions, direction and structure. It defers transfer until the first draw. Even an edit before that draw travels separately from the original graph.
* **First draw.** The [encoder](../js/model-source.mjs) writes a directory of UTF-8 byte offset deltas and a string pool. Edges reference node ordinals. Parallel edges keep their own IDs. The [Blood decoder](../src/diagrams/flow_model.blood) checks counts, budgets, offsets, character boundaries and references before accepting the graph. Plain sources send the diagram keyword. Directives, front matter and accessibility text keep the original source available to Blood. Diagnostics refer to the authored text.
* **Redraw.** The [WebAssembly binding](../js/siren.mjs) indexes graphs by the complete immutable packet within a single instance. A default draw borrows the graph. Edits, fitting or custom styling can use a private copy. No measured widths or layout coordinates are retained in the graph. Inline icon and math callbacks bypass retention. Single-use source draws and the optional native addon can use the compact packet without a persistent handle.
* **Limits.** The FIFO holds up to 128 packets and 24,576 UTF-16 units in total. Blood enforces separate [limits on decoded graphs and expanded styles](../verification/FlowHandles.md). If retention is declined the normal one-shot transfer still works. Invalid packets fail. Unrepresentable source constructs, such as ambiguous reverse arrows, take the source route before transfer.
* **Layout.** [Plain graphs](../src/diagrams/flow_attributes.blood) skip empty style resolution while preserving entity decoding, classes, icons and size checks. The [scene builder](../src/diagrams/flow_graph.blood) reserves space for nodes, edges, labels and boxes from the validated counts.

## Bytes sent on a fresh pass

The [instrumented comparison](../tests/flow-model.mjs) requires the same projection decision and full result on each accepted input. It forces the public grammar and bypasses the completed drawing cache. Rows count fixtures, including repetitions across suites. Bytes measure the encoded input to WebAssembly and exclude SVG output.

| Set | Projected / accepted | Old graph bytes | New graph bytes | Old source bytes | New source bytes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Pele docs | 106 / 114 | 11,277 | 6,444 | 9,360 | 3,682 |
| Trident drawings | 70 / 72 | 22,562 | 9,984 | 9,162 | 1,059 |
| Trident timings | 267 / 285 | 40,376 | 23,062 | 32,590 | 13,745 |
| Mermaid 13 | 493 / 620 | 178,215 | 99,390 | 305,445 | 303,691 |
| Upstream | 228 / 286 | 23,443 | 11,845 | 14,811 | 5,978 |
| **Total** | **1,164 / 1,377** | **275,873** | **150,725** | **371,368** | **328,155** |

[Graph data](data/performance/compact/flow-wire.json) fell 45.4%. Including the source, transfer fell from 647,241 to 478,880 bytes (26.0%). Keeping the source path for the other 213 inputs preserves information that the JavaScript model can discard.

## Cost of ownership

The [memory probe](../evaluation/flow-memory.mjs) checks actual WebAssembly calls and output digests. All **918 SVGs matched**. The first 114 examples created 101 distinct handles for 106 draws. Repeating those examples made 106 handle draws, eight source draws and zero new handles. The second pass did not grow linear memory.

The old instance peaked at eight 64 KiB pages. The new one used twelve after the first pass and thirteen after 384 unique small graphs. It stayed at thirteen through 192 longer graphs and a final pass over the examples. The cost was **320 KiB of additional WebAssembly capacity** in this test. [Pages](data/performance/compact/flow-memory.json) include free allocator space and exclude JavaScript heap and other process memory.

[Lifecycle checks](../tests/flow-reuse.mjs) cover eviction by count and length, UTF-8 boundaries, nested measurements, failed draws and edits. [Raw ABI tests](../tests/flow-handles.mjs) force reuse after slot exhaustion. The same numeric handle can occur in two instances. The [Everystate model](../verification/FlowHandles.md) reproduces the failure when the instance check is removed.

## Compatibility and package checks

Two clean checkouts built the same browser module with Blood 0.0.30. All 638 native tests passed. Across [43 suites](data/performance/compact/replay.json), the [observation digests](data/performance/compact/replay-check.json) matched 37a6143, including diagnostics. The reviewed gate passed. Strict compatibility with Pele is **112,276 / 113,532** (98.89%). There were 65,548 exact drawings and 46,728 common rejections. The [existing 1,256 drawing differences](verification.md#what-makes-strict-comparison-fail) remain across 232 distinct inputs. All acceptance decisions agree.

The [access run](data/performance/compact/access.json) used the same archive as Trident. Node 24.19.0 and Bun 1.4.2 agreed on 7,146 accepted inputs, their SVGs and 769 rejections in both the embedded and external bindings. One invalid JSON input produced different diagnostic text between runtimes, also observed in Pele.

The [installed CLI](ACCESS.md) can create a standalone editor. A clean install of the 82-file archive rendered the examples and accepted a draft through stdin. The localhost check loaded the generated page in Chromium, disconnected the browser, edited a label and checked the downloaded SVG. The [offline test](../tests/offline.mjs) also covers invalid drafts, stale image loads and source recovery after WebAssembly fails. Direct file navigation depends on browser policy. No public package or release was published.

The embedded module grew from 1,456,013 to 1,466,326 bytes. At gzip level 9 it grew from 946,001 to 952,875 bytes (+0.73%). The WebAssembly file grew from 2,392,758 to 2,408,078 bytes.

## Trident correctness

The [drawing run](data/performance/compact/drawing.json) produced 126 correct label results in 127 cases. The missing drawing was ZenUML. All 126 SVGs matched 37a6143 and 122 matched Pele byte for byte. Among the successful drawings, all 75 assessed topology checks and all 91 assessed layout checks passed. One large flowchart timed out in the [structure observer](data/performance/compact/observer-replay.json) at both 8 and 60 seconds for Siren and Pele. It stays unassessed.

The [72 flowchart layout observations](data/performance/compact/trident-layout.json) had unchanged aggregate metrics. The [visibility check](data/performance/compact/trident-visibility.json) covered 67 drawings. Another 58 went unassessed, one drawing was missing and one observer error remained.

## First timing run

The first [12 rounds](data/performance/compact/compact.json) compared the pre-transfer renderer, the first shared graph and this compact build under Node. Each figure is a median of 12 process medians in milliseconds per 114 documentation flowcharts. Every source draw runs the grammar. Parse-only calls and parsed draws improved. **Fresh source rendering regressed**, so we investigated it separately.

| Operation | 35b6d48 | 37a6143 | a954931 |
| --- | ---: | ---: | ---: |
| Parse | 5.30 | 6.83 | 4.89 |
| Fresh source | 12.54 | 13.06 | 13.57 |
| Parsed redraw | 9.02 | 8.08 | 7.49 |
| Title change | 9.73 | 9.10 | 8.58 |

[DaveBench](data/performance/compact/trident-ports.json) reported 675.5 ms SVG and 10.04 s PNG, compared with 653.8 ms and 9.67 s for [37a6143 rerun here](data/performance/compact/previous-trident-ports.json). Both ranges overlapped. The [browser control](data/performance/compact/flow-browser.json) measured 681.65 ms for the new build, 672.15 ms with projection disabled, and 653.10 ms for 37a6143. The older historical result of 802 ms overstated the apparent benefit. These results do not establish a browser speedup.

Run `node evaluation/shared-model.mjs --compact` to check the archived reports.

## Reducing work on fresh input

The [next build](https://github.com/adewale/siren/tree/c6e16ac411917cc78f51a5e135014ab6ee1c5b56) keeps the same transfer rules. On the 114 documentation examples, 65 have exactly one node and no edges. The old code still constructed a containment tree, allocated a graph for ranking, reduced crossings and joined routes. The [direct layout](../src/diagrams/flow_path.blood) centers a single box. For an unlabelled chain with one forward edge per rank, it uses the widest cross section and the configured rank spacing. Groups, loops, edge labels, long links, ports that need compound routing, explicit work budgets and ambiguous cases still use the full solver.

Two parser changes reduce redundant string scans. The [registry](../js/registry.mjs) recognizes literal v2 flowchart headers when preprocessing cannot change the input. The [provider](../tools/model-binding.mjs) handles a narrow two-field shape declaration whose label is an unescaped quoted string. Other forms go through the pinned YAML reader. A change to that reader’s fingerprint stops the build for review. Both changes keep the public grammar and error mapping.

* [500 generated layouts](../src/diagrams/flow_path.blood) matched the compound solver's geometry within a millionth of a pixel. [2,000 generated drawings](data/performance/path/path-control.json) matched the entire previous public result, including fits, Unicode, custom text measurements and all four directions.
* The [normalization test](../tests/public-source.mjs) checked 384 generated inputs against the pinned preprocessor, detector and entity encoder. The [metadata comparison](../tests/flow-metadata.mjs) checked 810 inputs against Pele, including malformed shapes, escapes, edits and fallback behavior.
* The [fresh transfer counts](data/performance/path/flow-wire.json) and [memory high-water marks](data/performance/path/flow-memory.json) were unchanged from the first compact build. The embedded module is now 1,467,305 bytes, 953,402 with gzip level 9. The external WebAssembly file is 2,409,404 bytes.

## Final comparison

The [final renderer](https://github.com/adewale/siren/tree/c6e16ac411917cc78f51a5e135014ab6ee1c5b56) passed **639 native tests**. Its two clean builds reproduced [all 43 suite totals](data/performance/path/replay.json) and [every observation digest](data/performance/path/replay-check.json). The [package](data/performance/path/access.json) matched across Node and Bun except for the previously observed JSON diagnostic wording. It has no npm runtime dependencies. The build still uses the pinned Pele model grammar. The parser and renderer are distributed with the package.

[Trident drawings](data/performance/path/drawing.json) reproduced all 126 previous SVGs. The [layout](data/performance/path/trident-layout.json) and [visibility](data/performance/path/trident-visibility.json) observations were also unchanged. The large flowchart still timed out during [structural analysis](data/performance/path/observer-replay.json).

### Node

The [matched comparison](data/performance/path/compact.json) uses 114 flowcharts and 12 rounds. Each worker checks every SVG outside the timer, including alternating edits. It discards three warm-ups, keeps eight batches, and reports the median of the 12 process medians. The last column counts rounds beating 37a6143 in the same round and document order. A non-default input limit forces a full public parse on each fresh draw. Parsed draws retain the model and still execute layout.

| Milliseconds per batch | Before transfer 35b6d48 | First transfer 37a6143 | Final c6e16ac | Wins / 12 |
| --- | ---: | ---: | ---: | ---: |
| Parse only | 5.33 | 5.48 | 4.85 | 9 |
| Fresh source | 12.55 | 14.01 | 12.38 | 11 |
| Parsed redraw | 8.97 | 8.13 | 7.41 | 10 |
| Title change | 10.32 | 9.17 | 8.56 | 11 |

Pairing the times within each round before taking the median gives 14.5%, 9.0%, 9.6% and 9.4% lower times respectively than 37a6143. Fresh draws were effectively level with 35b6d48 (0.5% lower paired time and seven wins). Redraws and edits won eleven and twelve rounds against that build. These measurements cover the changes together. They cannot assign a separate speedup to each optimization.

The [warm package test](data/performance/path/access.json) covers a different workload. Repeating the same 522 diagrams with completed-drawing reuse took 9.04 ms in Node and 8.73 ms in Bun for the external binary. The embedded versions took 7.76 ms and 8.07 ms. These figures exclude import and first draw.

### Trident browser exports

All four completed the same 1,306 of 1,342 inputs in each timed pass, with no invalid XML among successful SVGs. [DaveBench](data/performance/path/trident-ports.json) ran each format three times. Entries show median and range. The 127-case drawing test is separate.

| Engine | Correct labels | SVG ms | PNG seconds |
| --- | ---: | ---: | ---: |
| Siren | 126 | 641.3 (583.8–973.4) | 10.12 (9.47–12.02) |
| Ondine | 124 | 381.3 (378.0–393.5) | 9.49 (8.99–9.71) |
| Bezel | 125 | 535.0 (520.7–567.7) | 9.90 (9.89–11.22) |
| Pele | 125 | 946.1 (777.7–967.9) | 10.12 (9.56–10.86) |

Under Trident’s adjacent-range rule Ondine ranks first in both formats. Bezel ranks second for SVG. Siren and Pele share third on SVG. Bezel, Siren and Pele share second for PNG.

The [alternating Chromium comparison](data/performance/path/flow-browser.json) cycled all six execution orders twice. It compared complete result digests in a fresh page for each arm. It measures calls to the renderer without the rest of the export harness. Across the 287 flowchart inputs the median fell from 76.30 ms to 70.95 ms, with nine wins out of twelve against 37a6143. The all-diagram median was effectively flat (679.50 versus 679.65 ms, five wins). Disabling projection in the final build gave a flowchart median of 70.50 ms. **The browser measurements do not isolate a speedup from the compact transfer itself.** The direct layout also benefits the source path.

The [previous build rerun in DaveBench](data/performance/path/previous-trident-ports.json) took 725.9 ms SVG (719.4–878.9) and 10.08 s PNG (9.84–10.67). The final SVG median is 11.7% lower. Both ranges overlap. No reliable improvement in PNG or in overall browser rendering follows from these runs.

### Mermaid Fidelity

Trident’s [review list](https://github.com/adewale/trident/blob/2e0df3ef766f06a89a5445261f6981f31126c92a/unified/mermaid-fidelity/views/reviewed-versions.mjs#L24-L39) does not include this archive. **All 4,844 scored callbacks were blocked.** There is no official Fidelity score. In the [352-file raw comparison](data/performance/path/fidelity-raw.json), Vitest reported 3,407 passes, 2,957 failures, 73 skips and 2 todos. Trident marked 20 files missing. Statuses, failure messages before stack traces, operations, calls and rejections were unchanged. Three full traces differed. These tests exercise Mermaid’s own API and have a different scope from the Pele comparison.

## Reproduce the checks

To check both archives from the repository root without rerunning the benchmarks, use Node 24.

```sh
node evaluation/shared-model.mjs --compact
node evaluation/shared-model.mjs --path
```

For new samples build 35b6d48, 37a6143, a954931 and c6e16ac in separate directories with the [pinned toolchain](USAGE.md). Run `npm ci --ignore-scripts`, `npm run upstream` and `npm test` in each checkout. Keep the same Pele checkout and UTC time zone. For the extra control scripts, use the reporting checkout with the c6e16ac runtime. Set `OLD`, `FIRST` and `OFFSET` to the paths of the first three builds’ `dist/index.js` files, respectively.

```sh
export TZ=UTC
node tests/flow-model.mjs "$FIRST"
node evaluation/path-control.mjs "$OFFSET"
node evaluation/flow-memory.mjs "$FIRST"
node evaluation/compact.mjs "$OLD" "$FIRST"
node evaluation/flow-browser.mjs "$FIRST"
```

The [Trident instructions](TRIDENT.md) cover local tarball preparation and the official commands. The two archives use the same 0.1.0-dev.0 version. Identify a run by revision and archive SHA-256. Repacking after a README change can change the digest without changing the browser code.
