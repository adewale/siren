# Siren implementation plan

The [specification](SPEC.md) governs this work. This plan supersedes the [earlier milestones](https://github.com/adewale/siren/blob/b00c499/PLAN.md). Verification, parity, upstream sync, model editing and performance are open again. Historical passes apply to their recorded builds only. Step 150 is out of scope by request.

Run `npm run plan` to check dependencies and evidence. Prerequisites gate completion. Parallel implementation can start earlier. A trial needs measured results and a decision. Reject changes that lose correctness or fail to improve the measured workload. The final task depends on all 178 other in-scope tasks. Local checks only. Keep the package private.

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
| 7 | 4 | active | Keep reviewed tests green and strict verification independent | - |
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
| 20 | 5,19 | active | Check each intended deviation with an independent property | - |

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
| 30 | 3 | active | Align Gantt local dates across DST and timezone boundaries | - |
| 31 | 3 | done | Enforce raised input limits consistently in parse and render | tests/raised-limits.mjs |
| 32 | 31 | done | Check output and edge limits across interfaces | tests/raised-limits.mjs |
| 33 | 25,27,28,30,32 | active | Review every difference in the 4,698 option sweep | - |

## Inherited defects

| Step | Requires | State | Deliverable | Evidence |
| --- | --- | --- | --- | --- |
| 34 | 3 | done | Use the painted lightning outline for clipping | src/diagrams/flow_outline_tests.blood |
| 35 | 3 | done | Separate overlapping dissimilar markers | src/diagrams/flow_ports_tests.blood |
| 36 | 3 | done | Keep fan-out paths clear of self-loop captions | src/diagrams/flow_loop_bands.blood |
| 37 | 3 | done | Respect Sankey capacity with minimum thickness | src/diagrams/sankey_tests.blood |
| 38 | 37 | done | Separate small ribbons after rounding | src/diagrams/sankey_tests.blood |
| 39 | 3 | active | Generalize obstacle avoidance in architecture routes | - |
| 40 | 3 | done | Compute ink contrast over actual painted backgrounds | src/diagrams/flow_ink_tests.blood |
| 41 | 3 | active | Protect reverse arrows, clipping retries and detours | - |
| 42 | 3 | done | Review current issues for Pele and its ports | docs/UPSTREAM-ISSUES.md |
| 43 | 34,35,36,38,39,40,41,42 | active | Keep independent reproductions of shared bugs | - |

## Architecture

| Step | Requires | State | Deliverable | Evidence |
| --- | --- | --- | --- | --- |
| 44 | 21,23,24 | active | Replace lossy edited model reconstruction | - |
| 45 | 44 | active | Transfer model edits with typed JS and Blood fields | - |
| 46 | 3 | pending | Give expanded edges stable identities | - |
| 47 | 44 | pending | Preserve authored spans, text and unknown fields | - |
| 48 | 3 | active | Describe editable fields by family | - |
| 49 | 48 | pending | Reject unsupported structural edits explicitly | - |
| 50 | 45,46,47,49 | pending | Check edits against independently updated models | - |
| 51 | 3 | pending | Reduce duplicate parsing between JS and Blood | - |
| 52 | 51 | pending | Evaluate moving the remaining shared grammar to Blood | - |
| 53 | 52 | pending | Keep the authoritative parser available throughout trials | - |
| 54 | 34 | done | Share authoritative shape outlines | src/diagrams/flow_polygon.blood |
| 55 | 3 | active | Replace path serialization round trips with typed commands | - |
| 56 | 55 | active | Separate placement, routing, paint and emission | - |
| 57 | 56 | active | Replace post-render regex rewrites with structured SVG | - |
| 58 | 3 | active | Assign ownership of configuration, IDs, measurement and colors | - |
| 59 | 56 | pending | Compare intermediate geometry with final output | - |
| 60 | 37 | done | Detect infeasible port fitting explicitly | src/diagrams/sankey_tests.blood |
| 61 | 60 | done | Assign ports before routing | src/diagrams/sankey_tests.blood |
| 62 | 3 | pending | Publish complete render results atomically | - |
| 63 | 62 | pending | Isolate nested render caches | - |
| 64 | 48 | pending | Derive capabilities from authoritative descriptors | - |

## Properties and state verification

| Step | Requires | State | Deliverable | Evidence |
| --- | --- | --- | --- | --- |
| 65 | 3 | active | Generate connected graphs | - |
| 66 | 65 | pending | Exercise cycles, parallel edges, loops, nesting and high degree | - |
| 67 | 65 | pending | Shrink failures while preserving graph structure | - |
| 68 | 66,67 | pending | Test combinations of routing constraints | - |
| 69 | 3 | active | Generate absent, default, explicit and conflicting options | - |
| 70 | 3 | done | Generate sequences of parsed model edits | tests/edited-models.mjs |
| 71 | 3 | active | Exercise graphemes, emoji, combining marks, entities and international text | - |
| 72 | 3 | pending | Test DST, leap dates and calendar rollover | - |
| 73 | 3 | done | Cover rounding and extreme value ratios | tests/bands.mjs |
| 74 | 3 | done | Exercise failed renders and successful retries | tests/raised-limits.mjs |
| 75 | 74 | active | Test callback reentry | - |
| 76 | 68,69,70,71,72,73,75 | active | Keep minimized failures as deterministic regressions | - |
| 77 | 3 | active | Run independent implicit state machine audits | - |
| 78 | 3 | done | Check all existing Everystate models | tools/models.mjs |
| 79 | 77 | active | Model changed transitions | - |
| 80 | 78,79 | active | Require failing negative controls | - |
| 81 | 80 | active | Connect model invariants with runtime tests | - |
| 82 | 81 | active | Document model bounds and limitations | - |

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
| 94 | 3 | active | Trial stable flat adjacency from Mermaid 13 | - |
| 95 | 94 | active | Construct adjacency by degree, prefix and fill | - |
| 96 | 95 | active | Reuse bounded scratch space | - |
| 97 | 3 | active | Benchmark stable wide merges inspired by Limu | - |
| 98 | 3 | active | Index group crossings by rounded ordinate | - |
| 99 | 3 | active | Index label collisions spatially | - |
| 100 | 3 | active | Index routing obstacles | - |
| 101 | 55 | active | Measure typed path emission | - |
| 102 | 3 | active | Trial bounded writer storage and arenas | - |
| 103 | 3 | active | Avoid unused generic routes | - |
| 104 | 3 | active | Retry only titles with conflicts | - |
| 105 | 3 | active | Bound alternative layout searches | - |
| 106 | 105 | active | Score completed layouts | - |
| 107 | 3 | active | Profile first visits in Chromium | - |
| 108 | 107 | pending | Reduce JS and WASM crossings | - |
| 109 | 107 | pending | Cache measurements per request by style and font | - |
| 110 | 107 | pending | Avoid redundant validation and model work | - |
| 111 | 107 | pending | Reduce JS and WASM copies | - |
| 112 | 107 | pending | Evaluate deferred family loading and asynchronous preparation | - |
| 113 | 107 | pending | Compare the browser gap with Ondine fairly | - |
| 114 | 107 | pending | Measure first visible diagram latency | - |
| 115 | 3 | active | Attribute bundle size to components | - |
| 116 | 115 | pending | Remove duplicate implementation and data | - |
| 117 | 115 | pending | Evaluate compact immutable tables | - |
| 118 | 115 | pending | Compare tree shaking and family subsets | - |
| 119 | 115 | pending | Avoid duplicate WebAssembly payloads | - |
| 120 | 115 | active | Measure raw, gzip, Brotli and network bytes | - |
| 121 | 120 | pending | Enforce explicit size budgets | - |
| 122 | 3 | active | Profile allocations and temporary storage | - |
| 123 | 122 | active | Separate peak and retained memory | - |
| 124 | 123 | active | Exercise cache eviction and unique-input churn | - |
| 125 | 123 | active | Measure heap, external, linear memory and RSS | - |
| 126 | 123 | active | Verify recovery after oversized input | - |
| 127 | 123 | active | Detect deliberate retention with a positive control | - |

## Performance, Trident and independent validation

| Step | Requires | State | Deliverable | Evidence |
| --- | --- | --- | --- | --- |
| 128 | 8 | active | Preserve official fixture order | - |
| 129 | 128 | active | Add shuffled, distinct and separated-repeat workloads | - |
| 130 | 128 | active | Measure cold start, first draw, warm and sustained work | - |
| 131 | 128 | active | Replay editor changes including invalid input and recovery | - |
| 132 | 128 | active | Consume SVG, metadata and mounted DOM | - |
| 133 | 128 | active | Randomize paired runs against predecessor | - |
| 134 | 133 | active | Run same-build A/A controls | - |
| 135 | 133,134 | active | Report confidence intervals, paired wins and p95 | - |
| 136 | 132 | pending | Verify equivalent work and complete results | - |
| 137 | 136 | pending | Keep host comparisons separate | - |
| 138 | 120 | pending | Measure startup over a real network connection | - |
| 139 | 136 | pending | Retain failures in benchmark totals | - |
| 140 | 129,130,135,137,139 | pending | Repeat comparison across 25 renderers | - |
| 141 | 8 | pending | Check Swift and Business Central availability | - |
| 142 | 3 | done | Review Trident PR 109 feedback | docs/UPSTREAM-ISSUES.md |
| 143 | 142 | active | Extend Trident visible topology checks | - |
| 144 | 143 | active | Check marker visibility, clipping and overlap | - |
| 145 | 143 | active | Classify missing content and observation errors | - |
| 146 | 129 | pending | Report sensitivity to duplicates | - |
| 147 | 129 | pending | Separate fresh and preview rendering | - |
| 148 | 142 | active | Preserve existing Trident rankings | - |
| 149 | 137,144,145,148 | pending | Run Trident against the final packed build | - |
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
| 160 | 3 | active | Resolve Blood lint diagnostics | - |
| 161 | 3 | pending | Remove obsolete tooling and dead code | - |
| 162 | 157 | active | Write a release candidate changelog | - |
| 163 | 2 | done | Keep publication manual and disabled | package.json |
| 164 | 6 | active | Keep the README concise | - |
| 165 | 164 | active | Include verified diagrams | - |
| 166 | 140,141,149 | pending | Publish comparative results and coverage | - |
| 167 | 164 | active | Credit borrowed ideas in a table | - |
| 168 | 158 | done | Explain dependency provenance | docs/PORTS.md |
| 169 | 64 | pending | Publish machine-readable capabilities | - |
| 170 | 93 | pending | Capture transferable lessons in Porting_lessons.md | - |
| 171 | 4 | done | Separate historical reports from current results | docs/ACCEPTANCE.md |
| 172 | 19 | pending | Compare aesthetics visually | - |
| 173 | 113,135,146 | pending | Explain performance with controlled experiments | - |
| 174 | 157,166 | pending | Run an independent final swarm review | - |
| 175 | 174 | pending | Challenge compatibility claims | - |
| 176 | 174 | pending | Reproduce performance measurements | - |
| 177 | 174 | pending | Verify clean onboarding | - |
| 178 | 175,176,177 | pending | Address findings from the final review | - |
| 179 | 178 | pending | Run integrated verification from a clean checkout | - |
| 180 | * | pending | Report evidence against every specification requirement | - |
