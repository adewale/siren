# Verification record

See the [post-preview comparison](OPTIMISATIONS.md) for the renderer changes, the tests against the previous package and the Trident results.

The target is [Pele 1.13.0](../upstream.lock). `npm test` checks reviewed corrections and compares every replay digest. The same run records the unfiltered verdict in `dist/compatibility.json`. `npm run verify` compares against the original bytes and exits nonzero on deliberate repairs. Both use the [same local runner](../tools/check.sh). Inspect the exit status and `dist/compatibility.json` from that run. The [31-suite comparison](RESULTS.md), [historical audit](COMPATIBILITY-AUDIT.md) and [first issue review](UPSTREAM-ISSUES.md#verification) describe earlier revisions.

The [Agentic Mermaid review](AGENTIC-MERMAID.md) now guards small numeric model edits, accessibility descriptions, alpha colors and identical SVGs with incorrect geometry. The pinned results below describe only the inputs and assertions that were run.

The [compact graph comparison](COMPACT.md#final-comparison) covers the measured build at `c6e16ac`, graph ownership, direct layout and Trident rerun. The [shared flowchart model study](SHARED-MODEL.md) covers the earlier parser, SVG writer and alignment changes. It compares the new path directly with a control using the source grammar.

## Pinned replay

The [101-input investigation](SVG-DIFFERENCES.md) isolates the original four Node source benchmarks. The larger matrix below also includes generated mutations, additional upstream examples, parsed models and multiple hosts. The two counts answer different questions.

The [0.0.1 candidate](PREVIEW.md) at [83dadf9](https://github.com/adewale/siren/tree/83dadf9) reproduced all [43 suite results](data/performance/preview/replay.json) and the independent observation digests. The pre-existing option differences also reproduced. Browser lifecycle corrections have dedicated controls outside this matrix.

The [43-suite report](data/performance/four/replay.json) covers **113,532 comparisons** through six interfaces for 18,675 distinct input hashes. All acceptance decisions agreed. There were 65,548 exact SVGs, 46,728 shared rejections and 1,256 different drawings. Agreement was 98.89% including rejections and 98.12% among drawings. The strict verdict is **incompatible**. The [reviewed check](../tests/issue-regression.mjs) binds every row, including successful matches and diagnostics, to a suite fingerprint and checks the local build.

| Interface | Comparisons | Exact SVG | Both rejected | Changed drawing |
| --- | ---: | ---: | ---: | ---: |
| Node source | 19,936 | 11,260 | 8,432 | 244 |
| Chromium source | 19,936 | 11,413 | 8,432 | 91 |
| Node parsed model | 13,915 | 9,137 | 4,589 | 189 |
| Native CLI | 19,915 | 11,246 | 8,425 | 244 |
| Raw WASM | 19,915 | 11,246 | 8,425 | 244 |
| WASI | 19,915 | 11,246 | 8,425 | 244 |

[35b6d48](https://github.com/adewale/siren/tree/35b6d48) passed **628 native tests** plus the separate zero-capability library consumer. Both clean checkouts passed the review map for 259 Blood files. The [comparison with cdfb11e](data/performance/four/replay-check.json) holds every observation digest fixed, including rejection details. The [native peer probe](data/performance/four/blood-peer.json) checks the complete framed output of Siren and Blood Mermaid on 522 documents against separate expected fingerprints. On all 114 documentation flowcharts we additionally checked JSON geometry, static SVG elements and attributes, bounded ASCII, and equality of checked and ordinary draws. The option sweep still found 50 differences in 4,698 probes.

We built [bd85769](https://github.com/adewale/siren/tree/bd85769) with Blood 0.0.29 and [16bd565](https://github.com/adewale/siren/tree/16bd565) with 0.0.30, with a reviewed and an unfiltered checkout of each. All four checks reproduced the same ten build and input hashes. The [comparison against ca30294](data/replay-check.json) matched all 43 observation digests despite the renderer changing. The older [0711abf report](data/replay.json) remains the pin for the earlier timing study.

[Fresh and repeated draws](../tests/repeat.mjs) agreed on 7,915 cases. Both the ordinary call and an explicit empty options object may use successful prior work. The control supplies a non-default source limit to force fresh validation and rendering. [Direct binding tests](../tests/preview-commit.mjs) isolate response eviction from [grammar eviction](../tests/public-source.mjs). The addon's five comparison sets covered 7,915 cases, with separate controls for host options, model edits, large outputs and concurrent workers.

At 16bd565, Blood 0.0.30 passed 602 native tests and emitted 60 lint suggestions, with zero warnings and zero errors. The 45 bounded models at that revision produced the expected results across 42,820 states and each deliberate fault yielded a counterexample. The normal option sweep still reports 50 differences in 4,698 probes.

The separate 64-seed run passed all 536 seeded native tests. The other 66 run in the normal suite. A clean [a487480](https://github.com/adewale/siren/tree/a487480) passed the full plan check after fixing a [moving-clock comparison](../tests/models.mjs) in the test harness. A live Gantt marker moved by 0.01 pixels between two valid renders. The regression now pins one instant for equality and separately verifies that the marker advances and returns with the clock. No reference SVG or exception list was changed.

### What makes strict comparison fail

The [breakdown](data/differences.json) groups each differing observation by the corresponding Chromium drawing, with a separate category when Chromium agrees. The [replay checker](../evaluation/compare-replays.mjs) recomputes both columns. Each interface counts separately. **232 distinct inputs** explain all 1,256 differences.

| Difference | Observations | Distinct inputs | What changed |
| --- | ---: | ---: | --- |
| Headless text measurement | 712 | 147 | Siren reserves extra width for emoji. Restoring [Pele’s advances](../tests/measure-control.mjs) reproduces each complete SVG. |
| Flowchart | 168 | 28 | Group links, nested outlines, arrow terminals, label clearance and rich text. |
| Gantt | 168 | 27 | Named themes affect the painted chart. |
| Sankey | 136 | 19 | Minimum-width ribbons must fit the endpoint bars. |
| Architecture | 66 | 10 | Detours keep connectors clear of unrelated services. |
| Kanban | 6 | 1 | The rich label in `plain-vs-markdown.mmd` preserves the requested strikethrough. |

The first row has a direct substitution control. The other rows group observed differences by family, including side effects of general fixes. This count cannot establish that every changed drawing is preferable. The [issue reproductions](UPSTREAM-ISSUES.md), [paint checks](AGENTIC-MERMAID.md) and [independent review](FINAL-REVIEW.md) give the evidence for individual choices. The separate 4,698 option probes use different inputs and settings.

### Changes between b00c499 and 0711abf

The [candidate review](data/review-summary.json) compares 0711abf to b00c499. We inspected 208 changed observations for 35 records across 31 distinct source hashes. Eighteen observations were already divergent architecture drawings. The other 190 introduce deliberate differences. No decision, detection, link, public error, source location or other returned field changed outside SVG and dimensions. Every changed record has a geometry check in Node. Chromium also checks [nine distinct browser layouts](../tests/canvas-geometry.mjs) and every changed Sankey SVG directly.

| Records | Reason | Independent checks |
| ---: | --- | --- |
| 23 | Respect minimum Sankey thickness without spilling out of a bar | [Emitted cubic ends, bar positions, overlap, IDs and titles](../tests/bands.mjs) |
| 6 | Route architecture connections around unrelated services | [Pele issue 138](../tests/route-clearance.mjs) and [five other examples](../tests/layout-geometry.mjs) |
| 5 | Terminate a lightning connection on the visible outline | [Painted polygon distances and known-bad controls](../tests/agentic-assertions.mjs) |
| 1 | Preserve clearance while routing the loop around a retry label | [Emitted path and caption checks](../tests/layout-geometry.mjs) |

The retry fixture is a side effect of the generalized routing correction. Both engines clear its caption. The independent [fan-out reproducer](AGENTIC-MERMAID.md#drawing-geometry) demonstrates the actual Pele collision.

The [change inventory](../evaluation/review-changes.mjs) is specific to this migration. Run it after [replaying the frozen baseline](ACCEPTANCE.md#reviewing-a-change). The four benchmark suites contain 5,790 records and 4,585 distinct sources. Of 5,634 accepted records 5,522 match bytes. Counting each source once, 4,346 of 4,447 accepted sources match. All 156 rejections match, or 138 distinct rejections.

The clean build at [7763941](https://github.com/adewale/siren/tree/7763941) passed all 590 native tests. The separate 64-seed run exercised 524 properties. The 66 unseeded tests run with the normal command.

At that revision, Blood 0.0.29 reported zero errors and zero warnings. The [local gate](../tools/check.sh) rejects warnings even if the compiler exits successfully. The compiler also reported 61 lower-severity suggestions. Forty suggest making copies implicit, 16 offer alternative loop syntax, one identifies a shadowed size variable, and four concern storage or dictionary lookups. The candidate preserves existing ownership and growth behavior. These include two per-branch vectors in [railroad layout](../src/diagrams/railroad_render.blood), growing [block gaps](../src/diagrams/block_labels.blood) and a second [use-case lookup](../src/diagrams/usecase_symbols.blood). They have no measured performance claim.

### What happened to the 137 disagreements

The previous public replay found 70 missed renders, 37 different drawings and 30 differing failures. We pinned the [2,125 inputs](../tests/corpora/README.md#pele-render-tests). Each of the six interfaces now has 1,510 byte-identical drawings, 613 shared rejections and two differing drawings. [Three rerouted connections](../tests/route-clearance.mjs) avoid six crossings of five different services in Pele #138. The other difference is a Sankey correction on `combined-30938d4bf1f7`.

### What the second sample caught

The second 6,000 seeded edits contain 5,997 distinct texts within that sample. They exposed more parser and layout gaps after the first 6,000 passed their reviewed checks. They also caught an incorrect assumption about measurement. Edit 6,411 contained an emoji inside a color declaration. Changing text widths left the difference in place. Fixing [label paint](../src/diagrams/block_style.blood) removed it across all hosts.

Chromium matched 5,994 of the second 6,000 edits including 3,820 rejections. The six differences are changes to Sankey bands. The five headless paths each had 69 additional differences from emoji metrics. Across all suites the [font control](../tests/measure-control.mjs) injects Pele's advances only after proving the inputs and original output hashes agree. For CLI and WASI it first reproduces the recorded result in raw Blood WASM with the same text and clock. The [reviewed hashes](../tests/issue-layouts.json) cover 232 distinct changed source hashes, including the earlier deliberate corrections.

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

[Browser updates](../tests/dom.mjs) snapshot the last successfully parsed limits. An explicit update with configuration reparses because nested fields can change in place. Rejection cancels a pending hidden model and invalidates the proposed sizing result. A host [sanitizer](../tests/mount-sanitize.mjs) may start another update or mount. Only the current owner and request may insert the resulting fragment.

Independent reviewers used the [audit prompt](../AGENTS.md) to identify state transitions and reproduce suspected failures. The linked notes give the bounds, assumptions and counterexamples for each model. These finite checks cover the specified transitions. Blood properties and comparisons with Pele exercise the implementations.

Everystate exhausted **43,074 distinct states across 52 models**, summing the separate state counts. Each of the 52 negative controls must produce a counterexample. The [runner](../tools/models.mjs) requires an empty queue on every successful run and an invariant violation with a trace and exit code 12 on each faulty configuration. It writes [model and configuration hashes, results and counterexamples](data/model-checks.json) to `dist/models.json`.

| Model and audit | Distinct states | What the model checks |
| --- | ---: | --- |
| [AgentEdge](../verification/AgentEdge.md) | 44 | A quoted label and trailing text stay within the edge that owns them. |
| [AgentMembership](../verification/AgentMembership.md) | 12,096 | Parent claims cannot form cycles. A collapsed group supplies the visible endpoint. |
| [BlockSettle](../verification/BlockSettle.md) | 2,055 | Shared boundaries retain the greatest requested displacement for each pass. |
| [BlockVisibility](../verification/BlockVisibility.md) | 48 | Replacing a group with a leaf hides its descendants during measurement and drawing. |
| [C4](../verification/C4.md) | 4,972 | Closing a frame restores its parent. Children are measured before their enclosing frame. |
| [CacheBudget](../verification/CacheBudget.md) | 28 | A clear or policy change prevents an older draw from repopulating the cache, including during a callback. |
| [ChartDelimiter](../verification/ChartDelimiter.md) | 121 | Quoted quadrant and radar labels keep delimiters as text. |
| [CliOutput](../verification/CliOutput.md) | 62 | Concurrent file writers cannot replace an existing diagram. |
| [Compatibility](../verification/Compatibility.md) | 1,776 | Only a fresh, complete strict run can pass, even if another run overwrites the report. |
| [CynefinScope](../verification/CynefinScope.md) | 25 | A title or transition closes the preceding list of domain items. |
| [FlowAttributes](../verification/FlowAttributes.md) | 30 | Quoted separators in a flowchart attribute stay in one field. |
| [FlowFit](../verification/FlowFit.md) | 80 | Only a successful fit can replace the original drawing after wrapping. |
| [FlowHandles](../verification/FlowHandles.md) | 28 | Replacing the renderer or retiring a graph invalidates its old handles. A draw holds an exclusive lease. |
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
| [MountLimits](../verification/MountLimits.md) | 54 | A rejected hidden update never reaches the page, and the last drawing still fits the new width. |
| [MountPublish](../verification/MountPublish.md) | 14 | A nested callback can replace or reject a draw without leaking its width cache. |
| [MountReject](../verification/MountReject.md) | 10 | A rejected update is reported once and never reveals an abandoned drawing. |
| [Preview](../verification/Preview.md) | 27 | An eligible repeat uses the current font generation and source. |
| [Registry](../verification/Registry.md) | 156 | A parsed model keeps its original provider across later registrations. |
| [RenderScope](../verification/RenderScope.md) | 6 | Reentrant callbacks own separate slots and clean up after failures. |
| [Recurring](../verification/Recurring.md) | 33 | A retained preview needs a current source validation and matching font generation. |
| [RenderWork](../verification/RenderWork.md) | 108 | Multiple layout trials draw on one balance and cannot turn exhaustion into success. |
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
| [ModelEdits](../verification/ModelEdits.md) | 224 | Edits preserve edge identity and provider generation. |
| [PreviewCommit](../verification/PreviewCommit.md) | 7 | A failed or nested draw cannot publish an incomplete preview. |
| [ReleaseReport](../verification/ReleaseReport.md) | 26 | Concurrent release checks publish coherent reports. |
| [SpatialRows](../verification/SpatialRows.md) | 781 | Insertions remain observable after a fallback to a full scan. |
| [Zoom](../verification/Zoom.md) | 13 | Focus stays usable and teardown clears stale contacts and viewport listeners. |

## Reproduce the checks

Use the toolchain in the [README](../README.md). Full verification requires local Chromium. Set `CHROMIUM` if it is outside `/usr/bin/chromium`. The first run fetches the pinned Pele source unless `PELE` points to a clean checkout at that commit.

### macOS

We ran every stage on Apple silicon with macOS 27, Node 24.22.3, Apple Clang 21 and LLD 23 on 2 January 2027. All 643 native tests passed. The 35 suites without a browser reproduced the reviewed observations exactly. All 113,532 accept or reject decisions agreed with Pele.

`npm test` still stops on a Mac. Seven Chromium suites use fonts that differ from the reviewed Linux run, so their digests differ. Each has the same number of differences from Pele as on Linux. Inspect these instead of replacing the reviewed digests. The font probe needs `PROBE_FONT` set to a copy of `DejaVuSansMono.ttf`.

Install the build tools with `brew install node@24 lld` and put `$(brew --prefix node@24)/bin` first on your path. Node 26 runs the installed package but cannot regenerate the browser host, because it removed the TypeScript transform that the script uses.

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
| `node tests/acceptance.mjs [seed]` | Damage each fixture once and report where Blood alone and Pele disagree on accepting it. Known differences remain, so only `--strict` fails. Use `--family` to list them. |
| `npm run corpus` | Require exact native output on the documentation corpus after building. |

## Keeping the port in sync

The [documentation baseline](../tests/coverage.json) keys each example by family, position and a source hash. The [regression check](../tests/contract.mjs) rejects changed IDs or order, failed renders, detection failures and the loss of an exact match. A recorded non-exact output must retain its hash or reach parity. The strict comparison always uses fresh observations.

Run `npm run upstream -- latest` to check the npm release or pass a specific version. Review `dist/candidate.json` and the associated diff and impact map in its `directory` before [changing the pin](USAGE.md#track-pele). The [rehearsal](USAGE.md#upgrade-rehearsal) covers both upgrade and rollback using the union of documentation and regression inputs.

For timing, visual comparisons and independent Trident measurements, follow the [measurement guide](../evaluation/README.md) after verification.
