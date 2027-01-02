# Siren implementation plan

The [specification](SPEC.md) governs this work. This plan supersedes the [earlier milestones](https://github.com/adewale/siren/blob/b00c499/PLAN.md). All 179 in-scope tasks are complete. Step 150 is excluded by request. The [final report](docs/RELEASE.md) records the strict SVG differences and eight missed performance targets. The [follow-up measurements](docs/PERFORMANCE.md) report the results on Blood 0.0.30. Historical results apply to their recorded builds only.

Run `npm run plan` to check dependencies and evidence, or `npm run plan -- --list` to see the IDs. Use `npm run plan -- --complete` to reject unfinished tasks. The plan is a project record. Run `npm test` for current behavior, `npm run test:preview` for a local npm candidate and `npm run test:reports` for saved research in a built checkout. Prerequisites gate completion. Parallel implementation can start earlier. A trial needs measured results and a decision. Reject changes that lose correctness or fail to improve the measured workload. The final task depends on all 178 other in-scope tasks. Local checks only. Keep the package private.

Run `node evaluation/status.mjs --require-targets` to check the performance outcome separately. This command currently fails.

The historical comparison targets are under 49.3 ms for portable first draw, 48.3 ms for 522 Node renders, 402 ms for Trident SVG and 10.06 s for PNG. Target at most 267 KiB compressed and under 82.2 MiB Node peak. The native target is under 8.94 ms and 2.5 MiB on the 247 shared cases. Compare equivalent work on the same host. Report misses.


## Baseline and release policy

| Step | Requires | State | Deliverable | Evidence |
| --- | --- | --- | --- | --- |
| 1 | - | done | Track every task and prerequisite in one plan | tools/plan.mjs |
| 2 | 1 | done | Reopen old milestones with incomplete evidence | PLAN.md |
| 3 | 2 | done | Freeze compiler, dependencies, builds, fixtures and timing baseline | docs/data/baseline.json |
| 4 | 2 | done | Separate acceptance, API, semantics, geometry and bytes | docs/ACCEPTANCE.md |
| 5 | 4 | done | Document minimal examples and reasons for intentional differences | docs/UPSTREAM-ISSUES.md |
| 6 | 3 | done | Report repeated and distinct sources | docs/data/baseline-agreement.json |
| 7 | 4 | done | Keep reviewed tests green and strict verification independent | docs/RELEASE.md |
| 8 | 3 | done | Freeze competitor builds and benchmark revisions | docs/data/baseline.json |

## Verification

| Step | Requires | State | Deliverable | Evidence |
| --- | --- | --- | --- | --- |
| 9 | 4 | done | Pin reported dimensions in layout digests | tests/contract.mjs |
| 10 | 4 | done | Retain every successful and rejected outcome | tests/contract.mjs |
| 11 | 10 | done | Capture metadata, accessibility, locations, snippets and messages | tests/contract.mjs |
| 12 | 10 | done | Reject missing, duplicate, reordered, stale or substituted rows | tests/contract.mjs |
| 13 | 9,11,12 | done | Corrupt observations to test the verifier | tests/contract.test.mjs |
| 14 | 13 | done | Prevent an unreviewed refresh masking regressions | tests/issue-regression.mjs |
| 15 | 10 | done | Bind each replay to the final artifact hashes | tests/artifacts.mjs |
| 16 | 4 | done | Independently inspect rendered SVG structure and semantics | tests/painted-flow.mjs |
| 17 | 16 | done | Verify identities, relationships, arrows, labels, groups and accessibility | tests/painted-flow.mjs |
| 18 | 16 | done | Measure painted geometry with transforms, clipping, strokes, markers and backgrounds | tests/painted-flow.mjs |
| 19 | 17,18 | done | Separate hard failures from aesthetic warnings | tests/painted-flow.mjs |
| 20 | 5,19 | done | Check each intended deviation with an independent property | docs/data/review-summary.json |

## Public behavior

| Step | Requires | State | Deliverable | Evidence |
| --- | --- | --- | --- | --- |
| 21 | 3 | done | Preserve tiny and large edited pie numbers | tests/edited-models.mjs |
| 22 | 21 | done | Use JavaScript numeric formatting in legends | tests/edited-models.mjs |
| 23 | 3 | done | Retain literal entity-like section labels | tests/edited-models.mjs |
| 24 | 3 | done | Preserve brace-bearing accessibility descriptions across edits | tests/edited-models.mjs |
| 25 | 3 | done | Make empty configuration neutral | tests/host-parity.mjs |
| 26 | 25 | done | Keep significant event-modeling comments | tests/host-parity.mjs |
| 27 | 3 | done | Accept quoted CSS font stacks | tests/host-parity.mjs |
| 28 | 3 | done | Handle short and long alpha colors and contrast | src/diagrams/flow_ink_tests.blood |
| 29 | 27 | done | Invalidate stale mutable font descriptors | tests/host-parity.mjs |
| 30 | 3 | done | Align Gantt local dates across DST and timezone boundaries | tests/local-dates.mjs |
| 31 | 3 | done | Enforce raised input limits consistently in parse and render | tests/raised-limits.mjs |
| 32 | 31 | done | Check output and edge limits across interfaces | tests/raised-limits.mjs |
| 33 | 25,27,28,30,32 | done | Review every difference in the 4,698 option sweep | tests/option-controls.mjs |

## Inherited defects

| Step | Requires | State | Deliverable | Evidence |
| --- | --- | --- | --- | --- |
| 34 | 3 | done | Use the painted lightning outline for clipping | src/diagrams/flow_outline_tests.blood |
| 35 | 3 | done | Separate overlapping dissimilar markers | src/diagrams/flow_ports_tests.blood |
| 36 | 3 | done | Keep fan-out paths clear of self-loop captions | src/diagrams/flow_loop_bands.blood |
| 37 | 3 | done | Respect Sankey capacity with minimum thickness | src/diagrams/sankey_tests.blood |
| 38 | 37 | done | Separate small ribbons after rounding | src/diagrams/sankey_tests.blood |
| 39 | 3 | done | Generalize obstacle avoidance in architecture routes | tests/route-clearance.mjs |
| 40 | 3 | done | Compute ink contrast over actual painted backgrounds | src/diagrams/flow_ink_tests.blood |
| 41 | 3 | done | Protect reverse arrows, clipping retries and detours | tests/loop-clearance.mjs |
| 42 | 3 | done | Review current issues for Pele and its ports | docs/UPSTREAM-ISSUES.md |
| 43 | 34,35,36,38,39,40,41,42 | done | Keep independent reproductions of shared bugs | tests/layout-geometry.mjs |

## Architecture

| Step | Requires | State | Deliverable | Evidence |
| --- | --- | --- | --- | --- |
| 44 | 21,23,24 | done | Replace lossy edited model reconstruction | js/model-source.mjs |
| 45 | 44 | done | Transfer model edits with typed JS and Blood fields | js/model-source.mjs |
| 46 | 3 | done | Give expanded edges stable identities | tests/model-capabilities.mjs |
| 47 | 44 | done | Preserve authored spans, text and unknown fields | js/model-source.mjs |
| 48 | 3 | done | Describe editable fields by family | tests/model-capabilities.mjs |
| 49 | 48 | done | Reject unsupported structural edits explicitly | tests/model-capabilities.mjs |
| 50 | 45,46,47,49 | done | Check edits against independently updated models | tests/model-capabilities.mjs |
| 51 | 3 | done | Reduce duplicate parsing between JS and Blood | docs/HOST-TRIALS.md |
| 52 | 51 | done | Evaluate moving the remaining shared grammar to Blood | docs/HOST-TRIALS.md |
| 53 | 52 | done | Keep the authoritative parser available throughout trials | docs/HOST-TRIALS.md |
| 54 | 34 | done | Share authoritative shape outlines | src/diagrams/flow_polygon.blood |
| 55 | 3 | done | Replace path serialization round trips with typed commands | src/diagrams/flow_commands.blood |
| 56 | 55 | done | Separate placement, routing, paint and emission | src/diagrams/flow_graph_edges.blood |
| 57 | 56 | done | Replace post-render regex rewrites with structured SVG | js/siren.mjs |
| 58 | 3 | done | Assign ownership of configuration, IDs, measurement and colors | js/siren.mjs |
| 59 | 56 | done | Compare intermediate geometry with final output | src/diagrams/flow_serialization_tests.blood |
| 60 | 37 | done | Detect infeasible port fitting explicitly | src/diagrams/flow_ports.blood |
| 61 | 60 | done | Assign ports before routing | src/diagrams/flow_ports_tests.blood |
| 62 | 3 | done | Publish complete render results atomically | tests/preview-commit.mjs |
| 63 | 62 | done | Isolate nested render caches | tests/preview-commit.mjs |
| 64 | 48 | done | Derive capabilities from authoritative descriptors | tests/model-capabilities.mjs |

## Properties and state verification

| Step | Requires | State | Deliverable | Evidence |
| --- | --- | --- | --- | --- |
| 65 | 3 | done | Generate connected graphs | tests/layout-geometry.mjs |
| 66 | 65 | done | Exercise cycles, parallel edges, loops, nesting and high degree | tests/layout-geometry.mjs |
| 67 | 65 | done | Shrink failures while preserving graph structure | tests/layout-geometry.mjs |
| 68 | 66,67 | done | Test combinations of routing constraints | tests/layout-geometry.mjs |
| 69 | 3 | done | Generate absent, default, explicit and conflicting options | tests/property-boundaries.mjs |
| 70 | 3 | done | Generate sequences of parsed model edits | tests/edited-models.mjs |
| 71 | 3 | done | Exercise graphemes, emoji, combining marks, entities and international text | tests/property-boundaries.mjs |
| 72 | 3 | done | Test DST, leap dates and calendar rollover | tests/local-dates.mjs |
| 73 | 3 | done | Cover rounding and extreme value ratios | tests/bands.mjs |
| 74 | 3 | done | Exercise failed renders and successful retries | tests/raised-limits.mjs |
| 75 | 74 | done | Test callback reentry | tests/preview-commit.mjs |
| 76 | 68,69,70,71,72,73,75 | done | Keep minimized failures as deterministic regressions | tests/edited-models.mjs |
| 77 | 3 | done | Run independent implicit state machine audits | verification/PreviewCommit.md |
| 78 | 3 | done | Check all existing Everystate models | tools/models.mjs |
| 79 | 77 | done | Model changed transitions | verification/PreviewCommit.md |
| 80 | 78,79 | done | Require failing negative controls | verification/PreviewCommit.md |
| 81 | 80 | done | Connect model invariants with runtime tests | verification/PreviewCommit.md |
| 82 | 81 | done | Document model bounds and limitations | verification/PreviewCommit.md |

## Upstream synchronization

| Step | Requires | State | Deliverable | Evidence |
| --- | --- | --- | --- | --- |
| 83 | 3 | done | Map changed upstream paths to existing Blood targets | tests/upstream.mjs |
| 84 | 83 | done | Cover all 33 families and shared layout, text and SVG paths | tests/upstream.mjs |
| 85 | 84 | done | Test real upstream path changes | tests/upstream.mjs |
| 86 | 84 | done | Reject missing and orphaned targets | tests/upstream.mjs |
| 87 | 3 | done | Compare old and new releases from clean clones in both directions | tools/upstream.sh |
| 88 | 87 | done | Compare the union of documents and regressions | tools/release.mjs |
| 89 | 87 | done | Compare exports, options, defaults and diagnostics | tools/release.mjs |
| 90 | 85,86,88,89 | done | Produce a concise upgrade report | tools/release.mjs |
| 91 | 87 | done | Protect the immutable pin | tools/upstream.sh |
| 92 | 91 | done | Check the latest upstream release | tools/upstream.sh |
| 93 | 90,91,92 | done | Document the upgrade rehearsal | docs/USAGE.md |

## Measured optimization trials

| Step | Requires | State | Deliverable | Evidence |
| --- | --- | --- | --- | --- |
| 94 | 3 | done | Trial stable flat adjacency from Mermaid 13 | docs/data/performance/adjacency.json |
| 95 | 94 | done | Construct adjacency by degree, prefix and fill | docs/data/performance/adjacency.json |
| 96 | 95 | done | Reuse bounded scratch space | docs/data/performance/adjacency.json |
| 97 | 3 | done | Benchmark stable wide merges inspired by Limu | docs/data/performance/adjacency.json |
| 98 | 3 | done | Index group crossings by rounded ordinate | docs/LAYOUT-TRIALS.md |
| 99 | 3 | done | Index label collisions spatially | docs/LAYOUT-TRIALS.md |
| 100 | 3 | done | Index routing obstacles | docs/LAYOUT-TRIALS.md |
| 101 | 55 | done | Measure typed path emission | docs/LAYOUT-TRIALS.md |
| 102 | 3 | done | Trial bounded writer storage and arenas | docs/data/layout-trials/arena.json |
| 103 | 3 | done | Avoid unused generic routes | docs/LAYOUT-TRIALS.md |
| 104 | 3 | done | Retry only titles with conflicts | docs/LAYOUT-TRIALS.md |
| 105 | 3 | done | Bound alternative layout searches | docs/LAYOUT-TRIALS.md |
| 106 | 105 | done | Score completed layouts | docs/LAYOUT-TRIALS.md |
| 107 | 3 | done | Profile first visits in Chromium | docs/HOST-TRIALS.md |
| 108 | 107 | done | Reduce JS and WASM crossings | docs/HOST-TRIALS.md |
| 109 | 107 | done | Cache measurements per request by style and font | docs/HOST-TRIALS.md |
| 110 | 107 | done | Avoid redundant validation and model work | docs/HOST-TRIALS.md |
| 111 | 107 | done | Reduce JS and WASM copies | docs/HOST-TRIALS.md |
| 112 | 107 | done | Evaluate deferred family loading and asynchronous preparation | docs/HOST-TRIALS.md |
| 113 | 107 | done | Compare the browser gap with Ondine fairly | docs/data/performance/first-visit.json |
| 114 | 107 | done | Measure first visible diagram latency | docs/data/performance/first-visit.json |
| 115 | 3 | done | Attribute bundle size to components | docs/HOST-TRIALS.md |
| 116 | 115 | done | Remove duplicate implementation and data | docs/HOST-TRIALS.md |
| 117 | 115 | done | Evaluate compact immutable tables | docs/HOST-TRIALS.md |
| 118 | 115 | done | Compare tree shaking and family subsets | docs/HOST-TRIALS.md |
| 119 | 115 | done | Avoid duplicate WebAssembly payloads | docs/HOST-TRIALS.md |
| 120 | 115 | done | Measure raw, gzip, Brotli and network bytes | docs/data/performance/first-visit.json |
| 121 | 120 | done | Enforce explicit size budgets | tests/payload.mjs |
| 122 | 3 | done | Profile allocations and temporary storage | docs/data/performance/adjacency.json |
| 123 | 122 | done | Separate peak and retained memory | docs/data/performance/churn.json |
| 124 | 123 | done | Exercise cache eviction and unique-input churn | docs/data/performance/churn.json |
| 125 | 123 | done | Measure heap, external, linear memory and RSS | docs/data/performance/churn.json |
| 126 | 123 | done | Verify recovery after oversized input | docs/data/performance/churn.json |
| 127 | 123 | done | Detect deliberate retention with a positive control | docs/data/performance/churn.json |

## Performance, Trident and independent validation

| Step | Requires | State | Deliverable | Evidence |
| --- | --- | --- | --- | --- |
| 128 | 8 | done | Preserve official fixture order | evaluation/first-visit.mjs |
| 129 | 128 | done | Add shuffled, distinct and separated-repeat workloads | docs/data/performance/first-visit.json |
| 130 | 128 | done | Measure cold start, first draw, warm and sustained work | docs/data/performance/first-visit.json |
| 131 | 128 | done | Replay editor changes including invalid input and recovery | docs/data/performance/first-visit.json |
| 132 | 128 | done | Consume SVG, metadata and mounted DOM | docs/data/performance/first-visit.json |
| 133 | 128 | done | Randomize paired runs against predecessor | docs/data/performance/paired-layout.json |
| 134 | 133 | done | Run same-build A/A controls | docs/data/performance/paired-layout.json |
| 135 | 133,134 | done | Report confidence intervals, paired wins and p95 | docs/data/performance/paired-layout.json |
| 136 | 132 | done | Verify equivalent work and complete results | evaluation/network-report.mjs |
| 137 | 136 | done | Keep host comparisons separate | docs/BENCHMARKS.md |
| 138 | 120 | done | Measure startup over a real network connection | docs/data/performance/first-visit.json |
| 139 | 136 | done | Retain failures in benchmark totals | evaluation/network-report.mjs |
| 140 | 129,130,135,137,139 | done | Repeat comparison across 25 renderers | docs/data/performance/resources-all.json |
| 141 | 8 | done | Check Swift and Business Central availability | docs/PORTS.md |
| 142 | 3 | done | Review Trident PR 109 feedback | docs/UPSTREAM-ISSUES.md |
| 143 | 142 | done | Extend Trident visible topology checks | docs/ACCEPTANCE.md |
| 144 | 143 | done | Check marker visibility, clipping and overlap | docs/ACCEPTANCE.md |
| 145 | 143 | done | Classify missing content and observation errors | docs/ACCEPTANCE.md |
| 146 | 129 | done | Report sensitivity to duplicates | docs/data/performance/draw-order.json |
| 147 | 129 | done | Separate fresh and preview rendering | docs/data/performance/draw-order.json |
| 148 | 142 | done | Preserve existing Trident rankings | docs/ACCEPTANCE.md |
| 149 | 137,144,145,148 | done | Run Trident against the final packed build | docs/TRIDENT.md |
| 150 | - | excluded | Excluded by request | - |

## Packaging and release review

| Step | Requires | State | Deliverable | Evidence |
| --- | --- | --- | --- | --- |
| 151 | 3 | done | Provide Node-only declarations | js/node.d.ts |
| 152 | 151 | done | Compile consumers with and without DOM types | tests/package.mjs |
| 153 | 3 | done | Repair installed README links | tests/package.mjs |
| 154 | 153 | done | Verify installed quick start | docs/USAGE.md |
| 155 | 152 | done | Exercise entry points in isolated processes | tests/package.mjs |
| 156 | 3 | done | Explain CLI, WASI, addon and browser distribution | docs/USAGE.md |
| 157 | 154,155,156 | done | Install and test the packed artifact in isolation | tests/package.mjs |
| 158 | 3 | done | Audit runtime and development dependencies | tests/package.mjs |
| 159 | 158 | done | Verify licenses and notices | docs/USAGE.md |
| 160 | 3 | done | Resolve Blood lint diagnostics | tools/check.sh |
| 161 | 3 | done | Remove obsolete tooling and dead code | tools/report.mjs |
| 162 | 157 | done | Write a release candidate changelog | CHANGELOG.md |
| 163 | 2 | done | Keep publication manual and disabled | package.json |
| 164 | 6 | done | Keep the README concise | README.md |
| 165 | 164 | done | Include verified diagrams | evaluation/readme.mjs |
| 166 | 140,141,149 | done | Publish comparative results and coverage | README.md |
| 167 | 164 | done | Credit borrowed ideas in a table | README.md |
| 168 | 158 | done | Explain dependency provenance | docs/PORTS.md |
| 169 | 64 | done | Publish machine-readable capabilities | docs/data/model-capabilities.json |
| 170 | 93 | done | Capture transferable lessons in Porting_lessons.md | Porting_lessons.md |
| 171 | 4 | done | Separate historical reports from current results | docs/ACCEPTANCE.md |
| 172 | 19 | done | Compare aesthetics visually | docs/examples/comparison.png |
| 173 | 113,135,146 | done | Explain performance with controlled experiments | docs/BENCHMARKS.md |
| 174 | 157,166 | done | Run an independent final swarm review | docs/FINAL-REVIEW.md |
| 175 | 174 | done | Challenge compatibility claims | docs/FINAL-REVIEW.md |
| 176 | 174 | done | Reproduce performance measurements | docs/FINAL-REVIEW.md |
| 177 | 174 | done | Verify clean onboarding | docs/FINAL-REVIEW.md |
| 178 | 175,176,177 | done | Address findings from the final review | docs/FINAL-REVIEW.md |
| 179 | 178 | done | Run integrated verification from a clean checkout | docs/data/replay-check.json |
| 180 | * | done | Report evidence against every specification requirement | docs/RELEASE.md |

## Follow-up after ca30294

The original checklist records the experiments. The eight numerical goals are separate acceptance criteria. These follow-up work items track what ships and how to verify it. Step 150 stays excluded.

| ID | Requires | Status | Evidence |
| --- | --- | --- | --- |
| F1 | 180 | Complete | [MIT terms](LICENSE), [package and notices](tests/package.mjs) |
| F2 | F1 | Complete | One [installed command](js/compile.mjs), [offline Node and Bun tests](tests/package-cli.mjs), [writer model](verification/CliOutput.md) |
| F3 | 180 | Complete | [Duplicate scan](tools/duplicates.mjs), shared adjacency sort, direction handling and semantic failure checks |
| F4 | F3 | Complete | [Allocation counts](evaluation/blood-allocations.json), [width trial](evaluation/flow-width/README.md), [compiler controls](docs/data/performance/current/flags.json), [native peers](docs/BLOOD-MERMAID.md) |
| F5 | F2, F4 | Complete | [Reviewed and strict replays](docs/verification.md), [observation hashes](docs/data/replay-check.json), [Node and Bun](tests/package-cli.mjs) |
| F6 | F5 | Complete | [Paired results](docs/PERFORMANCE-16bd565.md) and [four-engine Trident measurements](docs/data/performance/current/trident-ports.json). All eight original thresholds were missed at 16bd565. |
| F7 | F6 | Complete | [README chart](docs/examples/performance.svg), [porting lessons](Porting_lessons.md) and [0.0.1 release decision](docs/PREVIEW.md) |

## Blood Mermaid follow-up to 29dea36

Keep step 150 excluded. Use the original eight budgets, including the portable all-family payload. Track measurements separately from implementation.

| ID | Requires | Status | Evidence |
| --- | --- | --- | --- |
| F8 | F7 | Complete | Capability-free [Blood library](tools/pure.mjs) and [consumer](tests/pure.blood.in) |
| F9 | F7 | Complete | Select [placed layouts](src/diagrams/flow_fit.blood) before SVG and [reserve writer space](src/diagrams/sequence_render.blood) |
| F10 | F9 | Complete | [Cumulative work limits and structured failures](src/limits.blood), [bounded model](verification/RenderWork.md) |
| F11 | F8, F9 | Complete | [Positioned flowchart scene](src/scene/scene.blood), [terminal and static SVG tests](tests/scene.mjs) |
| F12 | F10, F11 | Complete | [Peer tests](docs/data/performance/seven/blood-peer.json), [generated properties](src/scene/scene_tests.blood) and [complete replay](docs/data/performance/seven/replay-check.json) |
| F13 | F12 | Complete | [Native and portable measurements](docs/PERFORMANCE-cdfb11e.md), [Trident](docs/data/performance/seven/trident-ports.json) and [release decision](docs/PREVIEW.md). Two numerical goals passed and six remain unmet. |
| F14 | F13 | Complete | Tested the former offline page. The [web workbench](docs/ACCESS.md#edit-a-diagram) now handles interactive previews and downloads (F31). |

## Four optimisation trials after f052659

Keep the [original thresholds](docs/PERFORMANCE.md#eight-original-budgets) and the [current observation hashes](docs/data/performance/seven/replay-check.json). Measure the complete portable entry. Report fresh and repeated workloads separately. Keep identical attempts and completion counts in Trident. Collect diagnostic traces separately from the official timer.

| ID | Requires | Status | Evidence |
| --- | --- | --- | --- |
| F15 | F14 | Complete | [Share validated parse work](js/registry.mjs), [bound recurring previews](js/siren.mjs) and [test invalidation and options](tests/repeat.mjs). |
| F16 | F14 | Complete | [Package the portable renderer](tools/payload.mjs) and [check decoder equivalence](tests/payload.mjs). Reverted full LTO after a memory regression. |
| F17 | F14 | Complete | [Reuse rank storage](src/layout/layer_order.blood) and [measure allocation counts](evaluation/rank-storage/README.md). |
| F18 | F14 | Complete | [Separate SVG and canvas timing](docs/PNG.md), [verify paired PNGs](evaluation/png-test.mjs) and retain the original Trident clock. |
| F19 | F15, F16, F17, F18 | Complete | [Independent clean replays](docs/verification.md#pinned-replay) reproduced all [43 suite digests](docs/data/performance/four/replay-check.json). The reviewed gate passed. Strict comparison still flags the same 1,256 drawings. |
| F20 | F19 | Complete | [Paired comparisons](docs/PERFORMANCE.md#node-and-native), [first visits](docs/PERFORMANCE.md#first-and-recurring-visits) and [Trident](docs/PERFORMANCE.md#trident). The experiment finished with four of eight targets met. Ondine still won on first visits and both browser formats. |

### Performance objectives still open

The four trials improved warm Node throughput and the Trident PNG median enough to meet those thresholds. They preserved two previous passes. Four objectives still fail the [unchanged gate](evaluation/status.mjs). F20 records the measurements. Closing a numerical objective requires a passing measurement.

| Objective | Measured | Required | What still costs time or space |
| --- | ---: | ---: | --- |
| Node first draw | 61.26 ms | < 49.3 ms | [Import, validation, decoding, compilation and drawing](docs/PERFORMANCE.md#where-first-draw-time-goes) |
| Trident SVG | 643.70 ms | < 402 ms | [First encounters with distinct sources](docs/PNG.md) |
| Portable gzip-9 | 924.29 KiB | ≤ 267 KiB | [Generated code across all families](docs/PERFORMANCE.md#what-the-size-target-would-require) |
| Native peak RSS | 3.72 MiB | < 2.5 MiB | [Resident code and data beyond reusable layout buffers](docs/PERFORMANCE.md#compiler-and-allocation-trials) |

## Shared flowchart model after 42fc132

Keep step 150 excluded. Retain the pinned grammar for diagnostics and the unfiltered comparison. Test each memory experiment independently. Preserve fallback paths for information absent from the public model.

| ID | Requires | Status | Evidence |
| --- | --- | --- | --- |
| F21 | F20 | Complete | [Share ordered flowcharts](src/diagrams/flow_model.blood) and [check source, parsed, edited, rejected and repeated calls](tests/flow-model.mjs). |
| F22 | F20 | Complete | [Compare scoped arenas with packed and heap storage](evaluation/arena-trial/README.md). |
| F23 | F20 | Complete | [Write SVG layers into a pre-sized document](evaluation/writer-trial/README.md). |
| F24 | F21, F22, F23 | Complete | [Verify all 43 suites and rerun Trident](docs/SHARED-MODEL.md) with [reproducible comparisons](evaluation/shared-model.mjs). |
| F25 | F20 | Complete | Compared offline editing with the [Blood By Example workbench](docs/ACCESS.md#edit-a-diagram). |

## Compact flowcharts and package access after 479b40c

Keep the 43-suite observation digests fixed. Report the previous two implementations separately, including any slower paths. No release or automated publishing.

| ID | Requires | Status | Evidence |
| --- | --- | --- | --- |
| F26 | F25 | Complete | Packaged the original standalone page and tested the [agent contract](docs/AGENTS.md) in [installed packages](tests/package-cli.mjs). See F31 for its removal. |
| F27 | F21 | Complete | Encode [offsets and ordinal endpoints](js/model-source.mjs), validate them in [Blood](src/diagrams/flow_model.blood) and [compare both paths](tests/flow-model.mjs). |
| F28 | F27 | Complete | Keep [immutable Blood graphs](verification/FlowHandles.md) for repeat draws and [test edits, callbacks, eviction and traps](tests/flow-reuse.mjs). |
| F29 | F27, F28 | Complete | [Measure all three renderers](docs/data/performance/path/compact.json), remove redundant work on [simple paths](src/diagrams/flow_path.blood) and [compare fresh draws and edits](docs/COMPACT.md#node). |
| F30 | F26, F29 | Complete | [Verify compatibility and rerun Trident](docs/COMPACT.md#final-comparison), including the [unscored Fidelity run](docs/data/performance/path/fidelity-raw.json) and [package checks](docs/data/performance/path/access.json). |
| F31 | F30 | Complete | Retire the standalone editor and direct users to [Blood By Example](docs/ACCESS.md#edit-a-diagram). Check that the [installed CLI](tests/package-cli.mjs) rejects the removed flag without writing files. |

## 0.0.1 npm preview

| ID | Requires | Status | Evidence |
| --- | --- | --- | --- |
| F32 | F31 | Complete | Use [one render per command](tests/package-cli.mjs), opt in to diagnostics alone, and exercise [installed consumers](tests/package.mjs) on older Node. |
| F33 | F32 | Complete | Separate [plan status](tools/plan.mjs), [historical research](evaluation/check-reports.mjs) and [archive tests](tools/test-archive.sh). |
| F34 | F32 | Complete | Check [filtered SVG](tests/project-svg.mjs), [hidden updates](verification/MountLimits.md), [mount limits and configuration](tests/dom.mjs) and [reentrant sanitization](tests/mount-sanitize.mjs). |
| F35 | F33, F34 | Complete | [Replayed 43 suites](docs/data/performance/preview/replay.json), checked the exact [private archive](docs/data/performance/preview/access-compatibility.json) and compared [Trident drawings](docs/data/performance/preview/drawing.json). Recorded the [release decision](docs/PREVIEW.md). |

## Performance after the npm preview

Compare the exact builds measured in the two Trident campaigns. Keep the renderer’s synchronous API, full diagram set, diagnostics and all existing replay fingerprints. Check improvements on the affected workloads separately from the official browser timing run.

| ID | Requires | Status | Evidence |
| --- | --- | --- | --- |
| F36 | F35 | Complete | [Measured the SVG branch](docs/data/performance/boost/projection.json) and [compared the original, policy-only and preview builds](docs/data/performance/boost/incident.json). |
| F37 | F35 | Complete | [Delayed provider setup](tools/model-binding.mjs) and [measured import and first draw](docs/data/performance/boost/startup.json). End-to-end startup remains open. |
| F38 | F35 | Complete | [Linked for size](tools/web-target.mjs) and [measured portable and external bytes](docs/OPTIMISATIONS.md#portable-bytes). |
| F39 | F35 | Complete | [Checked additional grammars](tests/public-source.mjs) against [19,915 source occurrences](docs/data/performance/boost/coverage.json). |
| F40 | F35 | Complete | [Measured native allocations, peak memory and throughput](docs/data/performance/boost/native.json) and provided a smaller release build. |
| F41 | F35 | Complete | [Reduced cached text measurement work](docs/data/performance/boost/width-replay.json) with [font and callback controls](tests/width-run.mjs). |
| F42 | F36, F37, F38, F39, F40, F41 | Complete | [Verified all 43 suites](docs/data/performance/boost/default/replay.json), [the installed package](docs/data/performance/boost/default/access-compatibility.json), [Trident verdicts](docs/data/performance/boost/default/drawing.json) and [six timing trials](docs/data/performance/boost/default/trident-time.json). See [tradeoffs and missed targets](docs/OPTIMISATIONS.md). |

### Cache controls and comparable measurements

| ID | Requires | Status | Evidence |
| --- | --- | --- | --- |
| F43 | F42 | Complete | [Public cache controls](docs/USAGE.md#cache-controls), [policy and reentrancy checks](tests/cache.mjs) and [bounded reset model](verification/CacheBudget.md). |
| F44 | F42 | Complete | [Classified 101 distinct Node SVG differences](docs/SVG-DIFFERENCES.md) and [checked all source hashes, controls and Chromium results](docs/data/svg-differences.json). |
| F45 | F43 | Complete | [Measured native, embedded and external WebAssembly delivery without reuse](docs/data/performance/cache/delivery.json) and [Zebra’s native result cache](docs/data/performance/cache/zebra.json). |
| F46 | F43, F45 | Complete | [Compared rendering, built-in caches and matched application caches](docs/CACHE-BENCHMARK.md), [tested budget sensitivity](evaluation/cache-limits.mjs) and [redrew the README chart](docs/examples/cache-comparison.svg). |

### Uncached rendering

| ID | Requires | Status | Evidence |
| --- | --- | --- | --- |
| F47 | F46 | Complete | [Flat layout and differential properties](src/diagrams/flow_path.blood), [glyph metrics](src/text/measurer.blood) and [entity handling](src/text/entities.blood). |
| F48 | F46 | Complete | [Grammar dispatch](tests/grammar-dispatch.mjs), [Git branch state](verification/GitHeads.md), [ER cardinalities](tests/simple-er.mjs) and [shape names](tests/public-source.mjs). |
| F49 | F47, F48 | Complete | Replayed all 113,532 comparisons, [audited the new grammar checks](docs/data/performance/cache/source-checks.json) and [reran the benchmarks](docs/CACHE-BENCHMARK.md). The public API improved, but Pele still led on the 522 uncached examples. |
