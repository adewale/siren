# Verification record

The target is [Pele 1.13.0](../upstream.lock). `npm run verify:fixes` checks reviewed corrections. `npm run verify` compares against the original bytes and exits nonzero on deliberate repairs. Both use the [same local runner](../tools/check.sh). Inspect the exit status and `dist/compatibility.json` from that run. The [31-suite comparison](RESULTS.md), [historical audit](COMPATIBILITY-AUDIT.md) and [first issue review](UPSTREAM-ISSUES.md#verification) describe earlier revisions.

The [Agentic Mermaid review](AGENTIC-MERMAID.md) now guards small numeric model edits, accessibility descriptions, alpha colors and identical SVGs with incorrect geometry. The pinned results below describe only the inputs and assertions that were run.

## Pinned replay

The [43-suite report](data/replay.json) covers 113,532 comparisons across 18,675 distinct input hashes. A comparison is one case through one interface. Some suites repeat the same text. All accept and reject decisions agreed. **65,738 SVGs were byte-identical**, 46,728 rejections matched and 1,066 drawings differed in geometry or paint. Raw agreement was 99.06% including rejections and 98.40% among drawings. The strict verdict remains `incompatible`.

| Interface | Comparisons | Exact SVG | Both rejected | Changed drawing |
| --- | ---: | ---: | ---: | ---: |
| Node source | 19,936 | 11,292 | 8,432 | 212 |
| Chromium source | 19,936 | 11,445 | 8,432 | 59 |
| Node parsed model | 13,915 | 9,167 | 4,589 | 159 |
| Native CLI | 19,915 | 11,278 | 8,425 | 212 |
| Raw WASM | 19,915 | 11,278 | 8,425 | 212 |
| WASI | 19,915 | 11,278 | 8,425 | 212 |

The previous 1,042 differences kept their original hashes. All 24 new observations come from [four flowcharts](../tests/loop-clearance.mjs) on six interfaces. They include three overlapping-loop examples and a missing reverse arrow. The [reviewed fingerprints](../tests/issue-layouts.json) preserve each source and the two SVG hashes. No new acceptance, detection, metadata or public diagnostic mismatch, invalid SVG or WebAssembly trap appeared in the pinned comparison.
The optimized build preserved **every recorded observation** from the previous build. The [replay check](data/replay-check.json) pins a digest per suite, including input identities, generated edits, failure details and reviewed differences. Run `node evaluation/compare-replays.mjs` after `npm run verify:fixes`. Build hashes are reported separately. The [option comparison](data/feature-matrix.json) is independent of this check.

All [561 native tests](../src/) passed. A separate run exercised all 500 seeded properties at 64 seeds each. The 61 unseeded tests run in the regular suite. `blood lint` still reports 60 warnings, mostly unused locals and exports.

### What happened to the 137 disagreements

The previous public replay found 70 missed renders, 37 different drawings and 30 differing failures. We pinned all [2,125 inputs](../tests/corpora/README.md#pele-render-tests) and independently checked the extraction. On **each of six interfaces** there are now 1,511 byte-identical drawings, 613 matching rejections and one changed SVG. Of the previous 137 public disagreements, 136 reached exact agreement. The remaining one is the [Pele #138 correction](../tests/route-clearance.mjs). Two routes avoid five collisions without changing the 12 services, nine links, endpoints or markers. Those six observations and the 691 changes from the [first issue review](UPSTREAM-ISSUES.md) account for 697 differences.

### What the second sample caught

The second 6,000 seeded edits contain 5,997 distinct texts within that sample. They exposed more parser and layout gaps after the first 6,000 passed their reviewed checks. They also caught an incorrect assumption about measurement. Edit 6,411 contained an emoji inside a color declaration. Changing text widths left the difference in place. Fixing [label paint](../src/diagrams/block_style.blood) removed it across all hosts.

Chromium matched all 6,000 edits, including 3,820 rejections. Each headless path retained 69 corrected emoji layouts, adding 345 observations. Across **all** corpora the [measurement control](../tests/measure-control.mjs) restored Pele’s exact SVG with only the font advances changed for 153 records, covering 712 headless-only observations. The native and WASI controls use the raw Blood WASM renderer after reproducing both recorded hashes with the same stream text and clock. Neither executable accepts a JavaScript callback.

The other 354 observations correspond to 59 records across six interfaces. These include 28 Gantt theme changes, 21 flowchart corrections, eight architecture reroutes and two strikethrough cases. The 1,066 changed observations represent 204 distinct source hashes. A different output for any of them requires review. This evidence applies to the pinned inputs and settings.

## Feature coverage

Siren implements the ten exports of Pele’s main JavaScript entry point. [Targeted tests](../tests/features.mjs) exercise each of the 23 top-level render options on a case where Pele demonstrably changes output, using both source and parsed models. The [model checks](../tests/models.mjs) cover 7,915 public parser outcomes across five corpora, including failures. The public grammar and model constructors are generated from the same upstream sources. The CLI, raw factory and WASI check separate Blood parsers. All built-in layout and SVG rendering run in Blood.

The [broader option audit](../evaluation/feature-matrix.mjs) checks nine settings against 522 documents each. The first numeric column counts matches **only when the setting changed Pele’s result**. The second includes unchanged cases. This compares the common result fields including SVG, dimensions, metadata and links. Siren adds `fits` for positive `maxWidth` and tests it separately.

| Setting | Match when effective | Match across all 522 |
| --- | ---: | ---: |
| `fontFamily: 'Serif'` | 519 / 522 | 519 |
| `fontSize: 20` | 519 / 522 | 519 |
| `padding: 32` | 519 / 522 | 519 |
| `responsive: false` | 518 / 521 | 519 |
| `idPrefix: 'probe-'` | 15 / 16 | 519 |
| `maxWidth: 90` with automatic direction | 330 / 342 | 507 |
| `config.theme: 'dark'` | no change in Pele | 508 |
| `config.pie.textPosition: 0.25` | 1 / 1 | 519 |
| Monospace for files, members, messages and attributes | 81 / 82 | 519 |

All 4,698 calls rendered. [4,648 matched and 50 differed](data/feature-matrix.json), down from 1,117 differences at [ca8cb60](https://github.com/adewale/siren/tree/ca8cb60). The nine added differences are Sankey corrections. The [independent controls](../tests/option-controls.mjs) check each difference on the same source, with the actual and reference hashes from the sweep.

* Restoring Pele's headless advances reproduces its complete result on 17 emoji observations.
* All nine settings preserve the 68 Sankey links and keep the ribbons within their bars. Pele's output fails the independent endpoint check.
* Eleven Gantt diagrams use the requested dark palette. Removing only the paint differences restores the same geometry, captions and layers.
* Nine Gantt charts use the requested viewport and one keeps an explicit `useWidth`. Three Cynefin diagrams shrink unused space before scaling. Rendering the equivalent plot in Pele and changing only the outer dimensions reproduces those three SVGs exactly.

The option check pins every differing ID, setting, field list and pair of SVG hashes. `node evaluation/feature-matrix.mjs --strict` fails on any difference. `dist/option-differences.json` records the individual cases. The nine settings cannot establish correctness for every combination, plugin or [model edit](USAGE.md#interactive-diagrams).

### Edits and alternate builds

The [model tests](../tests/models.mjs) now mutate a node label, edge caption, title and direction independently on every applicable swimlane example. All 51 effective edits matched Pele. Another 24 seeded edits exercise individual edges in a Cartesian product. Separate controls check declarations after comments, front matter and inline configuration. Reordering edges, editing graph topology and arbitrary model changes remain outside the [supported edits](USAGE.md#interactive-diagrams).

The optional [Linux Node-API check](../tests/addon.mjs) compares against Siren’s public WASM module on 7,915 cases, plus options, retry behavior and workers. That establishes agreement between two Siren builds. These comparisons are separate from the independent Pele count.

## Appearance

The [candidate raster check](data/replay-visual.json) rendered both headless SVGs independently at the same scale in Chromium 154. Pixels matched on 519 of 522 examples. In the [paired review](examples/comparison.png), the sequence lifelines, numbered messages and simple node typography are identical. Emoji layouts grew from 758 to 762 pixels in `mindmap-12` and from 152 to 157 in `treeview-11`. The largest visible change is `sankey-0`. Fitting narrow flows moves several groups and improves separation at the bars. Small labels still compete with the colored bands at reduced scale. All 7,331 normalized word and number tokens from Pele’s text elements were retained. One Gantt input sets a tick interval and weekday without any tasks. Both outputs are blank. The [gallery](comparison.html) lets you inspect the drawings side by side after downloading the file.

The [seven-engine gallery](PORTS.md#visual-review) documents a separate historical comparison. The [Trident study](TRIDENT.md) checks label visibility, topology and layout separately.

The [README examples](examples/) use the same SVG renderer with responsive sizing disabled. A surrounding SVG provides a pale background and CSS variables so the text stays legible on dark GitHub pages. [Regenerate or check them](../evaluation/readme.mjs) with `node evaluation/readme.mjs --write` or omit `--write` for verification.

## Stateful behavior

Independent reviewers used the [audit prompt](../AGENTS.md) to identify state transitions and reproduce suspected failures. The linked notes give the bounds, assumptions and counterexamples for each model. These finite checks cover the specified transitions. Blood properties and comparisons with Pele exercise the implementations.

Everystate exhausted **41,720 distinct states across 40 models**, summing the separate state counts. All 40 negative controls produced a counterexample. The [runner](../tools/models.mjs) requires an empty queue on every successful run and an invariant violation with a trace and exit code 12 on each faulty configuration. It writes model and configuration hashes, results and counterexamples to `dist/models.json`.

| Model and audit | Distinct states | What the model checks |
| --- | ---: | --- |
| [AgentEdge](../verification/AgentEdge.md) | 44 | A quoted label and trailing text stay within the edge that owns them. |
| [AgentMembership](../verification/AgentMembership.md) | 12,096 | Parent claims cannot form cycles. A collapsed group supplies the visible endpoint. |
| [BlockSettle](../verification/BlockSettle.md) | 2,055 | Shared boundaries retain the greatest requested displacement for each pass. |
| [BlockVisibility](../verification/BlockVisibility.md) | 48 | Replacing a group with a leaf hides its descendants during measurement and drawing. |
| [C4](../verification/C4.md) | 4,972 | Closing a frame restores its parent. Children are measured before their enclosing frame. |
| [ChartDelimiter](../verification/ChartDelimiter.md) | 121 | Quoted quadrant and radar labels keep delimiters as text. |
| [Compatibility](../verification/Compatibility.md) | 1,776 | Only a fresh, complete strict run can pass, even if another run overwrites the report. |
| [CynefinScope](../verification/CynefinScope.md) | 25 | A title or transition closes the preceding list of domain items. |
| [FlowAttributes](../verification/FlowAttributes.md) | 30 | Quoted separators in a flowchart attribute stay in one field. |
| [FlowFit](../verification/FlowFit.md) | 80 | Only a successful fit can replace the original drawing after wrapping. |
| [FlowNodes](../verification/FlowNodes.md) | 181 | Updating a node’s label preserves its shape and vice versa. |
| [FontCache](../verification/FontCache.md) | 9,081 | A font generation or face count change invalidates cached widths. |
| [FrontMatter](../verification/FrontMatter.md) | 2,264 | Quoted braces and brackets leave the collection stack unchanged. |
| [GanttRetry](../verification/GanttRetry.md) | 144 | Retrying dependencies refreshes provisional task dates. |
| [GitLanes](../verification/GitLanes.md) | 160 | Sorting lanes preserves the selected branch and its head. |
| [LabelStrike](../verification/LabelStrike.md) | 320 | Nested deletions keep their formatting across line breaks and inner closing tags. |
| [LayerOrientation](../verification/LayerOrientation.md) | 1,114 | Reversing back edges leaves an acyclic graph for ranking. |
| [OutlineMarker](../verification/OutlineMarker.md) | 81 | Only a marker outside a quoted Kanban label starts metadata. |
| [Packet](../verification/Packet.md) | 256 | Each bit field begins immediately after its predecessor. |
| [Pie](../verification/Pie.md) | 81 | The first quantity for a repeated label wins, including zero. |
| [Preview](../verification/Preview.md) | 27 | An eligible repeat uses the current font generation and source. |
| [Registry](../verification/Registry.md) | 156 | A parsed model keeps its original provider across later registrations. |
| [RenderScope](../verification/RenderScope.md) | 6 | Reentrant callbacks own separate slots and clean up after failures. |
| [RequirementStyle](../verification/RequirementStyle.md) | 1,421 | A requirement and an element sharing one name have independent style histories. |
| [SankeyFit](../verification/SankeyFit.md) | 1,454 | Retries use fresh graph columns at each candidate width. |
| [SchemaRows](../verification/SchemaRows.md) | 77 | A brace in a quoted ER identifier or comment cannot end a table. |
| [Sequence](../verification/Sequence.md) | 848 | Each creation gets one header. Both message endpoints can receive a destruction cross. |
| [SequenceBox](../verification/SequenceBox.md) | 22 | A participant belongs to at most one box. |
| [SequenceFields](../verification/SequenceFields.md) | 81 | Dedenting from a nested field restores the participant alias scope. |
| [SequenceTokens](../verification/SequenceTokens.md) | 1,421 | An alias cannot start participant metadata or swallow later messages. |
| [StateNote](../verification/StateNote.md) | 683 | Dividers, comments and arrow continuations inside a note remain literal. |
| [StateRegions](../verification/StateRegions.md) | 10 | Explicit separators take region identifiers before implicit final regions. |
| [TreemapParents](../verification/TreemapParents.md) | 140 | The nearest less-indented section owns the row. Leaves cannot become parents. |
| [UsecaseSymbols](../verification/UsecaseSymbols.md) | 72 | Relations can infer use cases while notes alone cannot create valid targets. |
| [Validation](../verification/Validation.md) | 6 | Provider replacement invalidates successful source validations. |
| [VennText](../verification/VennText.md) | 104 | Indented text belongs to the current region. A style statement clears the implicit owner. |
| [WardleyPipeline](../verification/WardleyPipeline.md) | 109 | Repeated child IDs still count toward the dashed pipeline segment. |
| [WebOutput](../verification/WebOutput.md) | 40 | Success and failure clear a borrowed overflow result before the next draw. |
| [XyTokens](../verification/XyTokens.md) | 101 | Closing a category or point list restores the enclosing axis or series mode. |
| [Zoom](../verification/Zoom.md) | 13 | Focus stays usable and teardown clears stale contacts and viewport listeners. |

## Reproduce the checks

Use the toolchain in the [README](../README.md). Full verification requires local Chromium. Set `CHROMIUM` if it is outside `/usr/bin/chromium`. The first run fetches the pinned Pele source unless `PELE` points to a clean checkout at that commit.

```sh
npm ci --ignore-scripts
npm run verify:fixes
TZ=UTC node evaluation/feature-matrix.mjs
```

The [comparison](../tests/compatibility.mjs) checks the public module in Node and Chromium, including metadata and rejection diagnostics. It also exercises rendering parsed models in Node. The [standalone checks](../tests/standalone.mjs) bypass the public model grammar and compare exact SVG or rejection separately for the native CLI, raw WebAssembly factory and [WASI streams](../tests/wasi-host.mjs). The WASI runner uses a new instance for every call, verifies that rejections produce no output and compares with Pele at the Unix epoch. The other hosts use 2026-01-15 12:00 UTC, with specific clock overrides in the options suite.

The strict run uses at least 12,000 generated edits with the fixed seed 424242. Increase `MUTATIONS` for a larger run. The report records the revision, module hash, reference commit and directory of per-case results. A final [completeness check](../tests/contract.mjs) requires each input ID and source hash in order on every applicable host. It recounts disagreements directly from the rows. A match covers the inputs and fields exercised by that run.

| Local command | Scope |
| --- | --- |
| `node tools/models.mjs` | Run only the bounded models and negative controls. |
| `blood test --engine native --seeds 64` | Repeat native properties with more seeds. |
| `npm run unit` | Run host and Blood tests, the native build, generated properties and model checks. |
| `npm run verify:fixes` | Run a fresh comparison, check the [reviewed layout fingerprints](../tests/issue-layouts.json), reproduce the headless measurement control and verify the option report. |
| `npm run regression` | Check native snapshots and produce a diagnostic comparison. This mode can exit successfully with reported differences. |
| `npm run corpus` | Require exact native output on the documentation corpus after building. |

## Keeping the port in sync

The [documentation baseline](../tests/coverage.json) keys each example by family, position and a source hash. The [regression check](../tests/contract.mjs) rejects changed IDs or order, failed renders, detection failures and the loss of an exact match. A recorded non-exact output must retain its hash or reach parity. The strict comparison always uses fresh observations.

Run `npm run upstream -- latest` to check the npm release or pass a specific version. Review `dist/candidate.json` and the associated diff and impact map in its `directory` before [changing the pin](USAGE.md#track-pele). The [rehearsal](USAGE.md#upgrade-rehearsal) covers both upgrade and rollback using the union of documentation and regression inputs.

For timing, visual comparisons and independent Trident measurements, follow the [measurement guide](../evaluation/README.md) after verification.
