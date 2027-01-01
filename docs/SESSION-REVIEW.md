# What Siren still needs

**Keep the package private for now.** Someone with the [single HTML file](ACCESS.md#try-siren-without-installing-anything) can preview and save diagrams offline. A local npm archive adds the CLI and JavaScript APIs. A user arriving from npm cannot install Siren by name. The biggest remaining usability improvement is a tested distribution that requires no compiler. For an agent, the biggest gap is saving an edit back to Mermaid source.

This review compares the [specification](../SPEC.md) and [work plan](../PLAN.md) with what a consumer can use. Counts below refer to the [Blood 0.0.30 replay at 35b6d48](data/performance/four/replay.json) and [installed development archive](PREVIEW.md#what-we-tested). The [observation digests](data/performance/four/replay-check.json) are unchanged from cdfb11e. Rerun the checks on the exact candidate before carrying any result forward.

## Why strict compatibility is below 100%

All 113,532 acceptance decisions agreed. That number counts repeated observations through six interfaces, including 46,728 shared rejections. Of 66,804 drawings, 65,548 matched byte for byte. The other **1,256 drawings came from 232 distinct inputs**. In 712 observations, restoring Pele’s headless emoji widths reproduced the entire SVG. The rest involve flowchart geometry and text, Gantt themes, Sankey ribbons, architecture detours and a Kanban strikethrough. See the [breakdown and controls](verification.md#what-makes-strict-comparison-fail).

A strict match can reproduce a bug, such as an arrow ending inside a lightning bolt. Conversely, a changed SVG can reflect a side effect of a fix. Keep the [independent geometry checks](AGENTIC-MERMAID.md#drawing-geometry), report the unfiltered result and investigate every new difference. Only retire an exception when the agreed reference and implementation match again. The [option comparison](verification.md#feature-coverage) has a separate denominator and 50 differences in 4,698 probes.

The [137 earlier disagreements](verification.md#what-happened-to-the-137-disagreements) were 70 missed renders, 37 changed drawings and 30 differing failures. One architecture correction remained after that repair pass. A later Sankey correction introduced a second difference. Each interface in the replay records 1,510 identical drawings, 613 shared rejections and two changed drawings on those 2,125 inputs. The [extractor](../tests/corpora/README.md#pele-render-tests) recovers sources, omitting dynamic calls and the original test assertions and options. The Mermaid 13 files likewise test Siren against Pele on those inputs. They do not establish Mermaid 13 conformance.

## What users and agents can do

| Product | First use | Editing and inspection |
| --- | --- | --- |
| [Pele 1.13.0](https://github.com/obsidianmd/pele/blob/3a2f075ee0c3d914f0fad3545fc0f193693975ac/README.md#install) | Public npm package, CDN global, playground, browser mount, per-family or lazy imports. The [manifest](https://github.com/obsidianmd/pele/blob/3a2f075ee0c3d914f0fad3545fc0f193693975ac/package.json) has no command-line executable. | Reference JS parser and models, SVG rendering and responsive embedding. |
| [Agentic Mermaid](https://github.com/adewale/agentic-mermaid/blob/78dc5748747a2edad6675e96896144525a37ed7a/README.md#agent-quick-start) | Public npm or Bun install, CLI, editor and agent instructions. | Per-family operation schemas, structured mutation, verification and serialization where supported. MCP, PNG, terminal and JSON layout outputs. |
| [Siren](ACCESS.md) | Open a prepared offline HTML file or install the local tarball with npm or Bun. It includes JS, types, WebAssembly and the same command under `siren` and `siren-compile`. The browser module can be copied or bundled. | SVG, JSON metadata, file and stdin checks, discovery and structured errors. The native executable has additional preview modes. No Mermaid serializer, bundled PNG writer or MCP server. |

**Bun works for the tested package.** The [Linux consumer comparison](ACCESS.md#reproduce-the-runtime-checks) covered Node 24.19.0 and Bun 1.4.2 with both JS entries. All 7,915 decisions and 7,146 successful results matched. One invalid JSON message varied, as in Pele. Use its error code and location. [The latest run](PERFORMANCE.md#bun-and-node) favoured Bun for CLI launch and repeated external draws. Node was slightly faster with the embedded build. Use `bun --bun ./node_modules/.bin/siren` to force Bun despite the Node shebang.

An agent with a local installation can start with two commands.

```sh
./node_modules/.bin/siren --capabilities --json
./node_modules/.bin/siren --no-links --no-images --check --json diagram.mmd
```

Check the exit status and read errors from stderr. A check renders the diagram. Header detection alone cannot establish validity. Keep the source as the editable record. The [registry](../js/registry.mjs) supplies `parse`, `register` and `registered`, but only four of the 33 built-ins advertise [editable JS fields](data/model-capabilities.json). They are flowchart, swimlane, pie and info. Change topology in source and reparse. A useful next step is a source-preserving label edit that round-trips comments, quoting, repeated edge IDs and untouched text before exposing it through an agent tool.

## Follow-through

| Area | Evidence and remaining work |
| --- | --- |
| Upstream sync | [Compare a release on demand](USAGE.md#track-pele), review the changed paths and run both gates before moving the pin. The public grammar is generated from Pele. Keep native, raw factory and WASI comparisons independent. Review new dynamic tests and browser behavior by hand. |
| Properties and state | [Generated edits and bounded models](verification.md) cover selected transitions. Keep deliberate broken controls and add a reproducer for every newly found failure. A finite search cannot certify arbitrary inputs. |
| Trident | [PR 109](https://github.com/adewale/trident/pull/109) supplies the adapter. Keep label, structure and visible-ink verdicts separate. Leave observer timeouts unknown. The [unreviewed archive](PERFORMANCE.md#mermaid-fidelity) was blocked for official Fidelity scoring. Request review for the actual candidate. A raw replay cannot grant that approval. |
| Comparisons | [Bezel, Ondine and the firede ports](PORTS.md), [Basalt](BASALT.md) and the [issue survey](UPSTREAM-ISSUES.md) cover pinned versions and selected defects. Recheck active peers and unresolved cases when updating. Keep ZenUML and unavailable platforms visible. |
| Speed | The original plan marks 179 steps complete and excludes 150 by request. The [16bd565 campaign](https://github.com/adewale/siren/blob/29dea36/docs/PERFORMANCE.md) missed all eight numerical goals. The [four trials](PERFORMANCE.md#eight-original-budgets) brought the count from two to four. Cold Node, Trident SVG, native peak RSS and gzip size still missed. Keep the optional Linux addon separate from portable results. Recompute the [charts](../evaluation/scorecard.mjs) and run `node evaluation/status.mjs --require-targets` on each campaign. |

## What the four optimisation trials found

1. [Startup and transfer](PERFORMANCE.md#where-first-draw-time-goes) improved modestly. The full embedded renderer still exceeds 267 KiB. Investigate repeated generated machine code before adding more compression. Count external files too.
2. [Reusing validation and previews](PERFORMANCE.md#first-and-recurring-visits) won the warm Node comparison. A stream of new inputs still runs both grammars. A [previous bypass](HOST-TRIALS.md#grammar-authority) accepted invalid inputs and changed diagnostics. A shared representation needs equivalent error spans and complete per-input comparisons. A source that first took a structural shortcut can still require repeated full parses after custom options are added.
3. [Graph-local scratch](../evaluation/rank-storage/README.md) reduced copying. Native throughput barely passed. Four of eight processes missed the time target and median native peak RSS remains over budget.
4. The [PNG trace](PNG.md) isolates SVG work from Chromium conversion. Keep timing the whole export. Avoid trading output quality, dimensions or completed calls for a better time.

## What the seven Blood lessons cover

The [Blood Mermaid review](BLOOD-MERMAID.md#what-to-adopt) suggested seven changes. Their scope varies by interface.

* [Flowchart fitting](../src/diagrams/flow_fit.blood) can compare positioned scenes before writing SVG. Inline formulas and icons retain eager drawing to preserve [callback behavior](../tests/flow-callbacks.mjs). Measure constrained and unconstrained inputs separately.
* [Shared work budgets and typed failures](../src/limits.blood) are opt-in. The layout and routing counts cover instrumented paths. They cannot bound every operation or replace process limits. A header location may identify the diagram without pinpointing the offending token.
* [Scene inspection, bounded text and static SVG](../src/scene) start with flowcharts in the [native command](../main.blood). The terminal view lists connections. Static SVG simplifies shapes. Keep these modes distinct from the npm CLI and the Pele-compatible painter. Test visible captions, clipping and unsupported families before extending coverage.
* The [capability-free library](../tools/pure.mjs) is a local Blood workspace dependency. Preserve the [consumer test](../tests/pure.blood.in) and verify its notices and installation instructions in a fresh workspace.

## Decision for 0.0.1

Follow the [preview checklist](PREVIEW.md). Confirm the npm scope and version history first. Version 0.0.1 sorts below both development manifests. Align both manifests, lockfile, CLI, examples and changelog. Decide which platforms and differences the preview supports. In clean checkouts run `npm run plan -- --complete` and separately `npm run verify`. Explain the precise strict failures. Install and test the exact packed bytes in fresh Node and Bun projects and review licensing, checksums and the registry dry run.

After explicit publication approval, the proposed destinations are **@adewale/siren@0.0.1** on public npm under the `next` tag and a matching **v0.0.1 GitHub Release** with tested binaries, assets, notices and checksums. Verify a clean install by version and a direct binary download. Until then, direct users to the [archive instructions](ACCESS.md).
