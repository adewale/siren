# Siren development candidate at 0711abf

See the [Blood 0.0.30 replay](verification.md#pinned-replay), [new measurements](PERFORMANCE.md) and [0.0.1 release checklist](PREVIEW.md). The measurements below describe the earlier build.

[Plan and dependencies](../PLAN.md) · [Rendering specification](../SPEC.md) · [Measured source](https://github.com/adewale/siren/tree/0711abfa2145df35a96c5cb02c936ec080789085) · [Changelog](../CHANGELOG.md)

Siren is a private development build. Its accept and reject decisions match the pinned comparison. Its drawing bytes differ. A passing regression run does not authorize a compatibility release or a registry publication. The requested exclusion, step 150, remains outside this review.

## Contract and evidence

| Specification requirement | What was checked | Limits |
| --- | --- | --- |
| 1. Input, detection, syntax, limits and failures | [All 33 families](../COMPATIBILITY.md), [host boundary properties](../tests/property-boundaries.mjs), [raised budgets and recovery](../tests/raised-limits.mjs) | 522 examples establish coverage of examples. They cannot prove every diagram parses. |
| 2. Blood implementation | [Independent CLI, raw factory and WASI](../tests/standalone.mjs), [source and license provenance](PORTS.md#dependencies-and-provenance) | Zero runtime npm dependencies. Public JS models and validation retain generated Pele grammar. The portable module embeds a decoder. |
| 3. Semantics, geometry and styling | [Painted objects](../tests/painted-flow.mjs), [changed cases](data/review-summary.json), [shape, band and contrast probes](AGENTIC-MERMAID.md) | 1,256 SVG differences remain. Sampled geometry and word retention cannot certify an arbitrary diagram. |
| 4. Public interfaces and installation | [Model capabilities](data/model-capabilities.json), [consumer install tests](../tests/package.mjs), [build and delivery modes](USAGE.md) | Structural edits beyond the listed fields require reparsing. The local Linux addon is optional. |
| 5. Callbacks, content, preview state and browser behavior | [Lifecycle tests](../tests/dom.mjs), [host trials](HOST-TRIALS.md), [model and option verification](verification.md#feature-coverage) | 50 of 4,698 option observations differ. A missed callback or a one-sided failure cannot be approved by the rendering pin. |
| Drift and upgrade checks | [Upgrade rehearsal](USAGE.md#upgrade-rehearsal), [change impact map](../tools/impact.mjs), [source and version locks](data/baseline.json) | Pin changes are explicit. No job runs on push. |
| Differential tests and upstream fixes | [43 suites](verification.md#pinned-replay), [review protocol](ACCEPTANCE.md), [root cause](ROOT-CAUSE.md) | 113,532 interface observations include repeated inputs and shared rejections. CLI and WASI do not return JS diagnostics. |
| Properties and state | [Generated edits](../tests/edits.mjs), [Everystate bounds and broken controls](verification.md#stateful-behavior) | Finite models cover the documented transitions. Generated counterexamples are retained in focused tests. |
| Appearance and timing | [522-pair gallery](comparison.html), [paired review](examples/comparison.png), [benchmarks](BENCHMARKS.md), [peer builds](../README.md#headless-rendering) | Browser font and machine differences matter. The 247-document benchmark overrepresents flowcharts. |
| External evidence | [Trident PR 109](https://github.com/adewale/trident/pull/109), [default-budget and quiet captures](TRIDENT.md) | Both runs are recorded. One structure observation still exceeded its longer deadline. Existing rankings are unchanged. |

## Measured goals

These are the historical thresholds from the plan. A trial counts as completed when it has a reproducible result and a recorded decision. The comparison below keeps missed targets visible.

<!-- goals -->
| Measurement | Goal | Observed | Result |
| --- | ---: | ---: | --- |
| Node first draw incl. import | < 49.3 ms | 76.57 ms | Missed |
| Node portable, 522 drawings | < 48.3 ms | 79.95 ms | Missed |
| Trident SVG | < 402 ms | 765.20 ms | Missed |
| Trident PNG | < 10.06 s | 11.06 s | Missed |
| Portable gzip-9 | ≤ 267 KiB | 931.28 KiB | Missed |
| Node peak RSS, 247 drawings | < 82.2 MiB | 83.08 MiB | Missed |
| Native, 247 drawings | < 8.94 ms | 9.96 ms | Missed |
| Native peak RSS | < 2.5 MiB | 3.62 MiB | Missed |
<!-- /goals -->

The size goal uses the same Python gzip-9 measurement as the cross-language table. [Delivery measurements](BENCHMARKS.md#delivery-size) include the distinct Node gzip-9 result. The cold Node threshold uses the first fixed agentflow example. The 522-drawing target applies to portable Siren. Its optional Linux binding took 44.1 ms but requires a platform-specific binary.

The shared 247 inputs are byte-identical between Siren and Pele, but not across all engines. In the 25-renderer panel the amount of SVG emitted for those diagrams ranges from 542,066 to 893,368 bytes. The native Zig build completed that batch in 9.29 ms against Siren's 9.96 ms. The [full comparison](../README.md#headless-rendering) reports decisions and byte agreement on a larger corpus as well as throughput.

The [browser and Node experiments](BENCHMARKS.md) separate startup, fixed batches, warm-up and preview reuse. The [layout trials](LAYOUT-TRIALS.md) retained bounded scratch space and selected indices despite mixed timings for typed paths. The first-visit and full-bundle regressions deserve further work. The parser-only size improvement does not benefit a client that imports the renderer.

See [the independent review](FINAL-REVIEW.md) for the counterexamples, timing checks, installation findings and fixes.

## Artifact scope

The Trident archive identifies 0711abf. The benchmarked portable module has SHA-256 `3daa1fc7d0d327b1a44ac404a43763d8f323eda2a9e3e654573ffa1d6bdce7a8`. Subsequent changes include test coverage, documentation, CLI usage errors and richer constructor declarations. Those edits change archive contents. The tested renderer identity is tracked separately from the tarball. An explicit release would require packaging and reviewing the intended distribution.

## Independent verification

Two clean checkouts of [7763941](https://github.com/adewale/siren/tree/7763941) installed the locked dependencies separately. Both reproduced the ten [build and input hashes](data/replay.json) and all 43 [observation digests](https://github.com/adewale/siren/blob/ca30294/docs/data/replay-check.json) from 0711abf. Each passed all 590 native tests, installed the 74-file package offline and reproduced the [44 model checks and their counterexamples](https://github.com/adewale/siren/blob/ca30294/docs/data/model-checks.json).

| Local command | Exit | Finding |
| --- | ---: | --- |
| `npm test` | 0 | All 113,532 observations matched the reviewed record. The separate option sweep reproduced all 50 reviewed differences in 4,698 cases. |
| `npm run verify` | 1 | All accept and reject decisions agreed with Pele. Of 66,804 drawings, 65,548 matched exactly and 1,256 differed. |

Running the reviewed check against the second checkout’s unfiltered output also passed. It left the strict verdict unchanged. [Verification details](verification.md) explain the differences, including the 712 observations reproduced by restoring Pele’s headless font advances.

## Recheck

Use the [toolchain](USAGE.md), install the locked packages with `npm ci --ignore-scripts` and run `npm run plan -- --complete` from a fresh checkout. This executes the complete reviewed regression suite, compares independent observation digests and recomputes the published tables from saved samples. To obtain the independent unfiltered verdict, run `npm run verify`. Its nonzero exit is expected on these intentional differences. Keep both verdicts when changing the pin.
