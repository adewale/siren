# Siren port plan

The table tracks work against the [specification](SPEC.md). The first milestones record the implementation already present at `f9b739b`. New work starts from 522 valid documents and 279 exact SVGs. The three diagram work packages run independently. Use `node tools/plan.mjs` to check dependencies. Completion additionally requires a fresh successful run of `npm run verify`. Evidence links are relative to the repository unless a commit is named.

| ID | Depends on | State | Deliverable | Evidence |
| --- | --- | --- | --- | --- |
| REF | - | done | Pin compiler, upstream release and tools. Provide generated detection, text widths and version. | upstream.lock |
| CORE | REF | done | Implement the native pipeline, graph, text and SVG libraries and family dispatch. | src/core.blood |
| ABI | CORE | done | Provide the native CLI, WASI and typed browser/Node package. | src/exports.blood |
| PBT | ABI | done | Exercise native properties, shrinking, oracle comparisons and mutation recovery. | tests/mutations.mjs |
| AUDIT | CORE | done | Run independent state-machine audits, fix lost updates and check positive and broken Everystate models. | verification/Sequence.md |
| SYNC | PBT | done | Verify candidate isolation and detect six changed outputs between 1.12.0 and 1.13.0. | tools/upstream.sh |
| WP-G | CORE,PBT | done | Improve class and ER readability and fidelity, then exercise generated relationships. | src/diagrams/schema_tests.blood |
| WP-H | CORE,PBT | done | Improve hierarchy layout, especially mindmaps and Kanban, and test structural invariants. | src/diagrams/mindmap_tests.blood |
| WP-B | CORE,PBT | done | Improve block placement, shapes, and routing with generated layouts. | src/diagrams/block_tests.blood |
| MEASURE | ABI,PBT | done | Implement reproducible paired timing, size and visual comparison tools. | evaluation/visual.mjs |
| WP-C | MEASURE | done | Recover C4 group metadata and reduce crowding in nested deployments identified by the visual review. | verification/C4.md |
| VERIFY | WP-G,WP-H,WP-B,WP-C,AUDIT,SYNC,MEASURE | done | Check the integrated port, protect exact cases and validate the public clone and packaged API. | docs/verification.md |
| TRIDENT | VERIFY | done | Compare the full external documentation corpus and run the opt-in candidate in Chromium. | docs/data/browser.json |
| REPORT | MEASURE,TRIDENT | done | Publish comparison data, a visual review, known differences and a release recommendation. | docs/COMPARISON.md |
| GATE | REPORT | done | Reproduce the false pass, require independent comparison and enforce a one-way baseline. | tests/contract.test.mjs |
| EXPAND | GATE | done | Pin the Trident and Mermaid 13 sources. Compare generated edits, options, rejection details and the exports of both packages. | tests/compatibility.mjs |
| SVG | EXPAND | done | Resolve documented renderer differences and protect each improvement. | COMPATIBILITY.md |
| BROWSER | SVG | done | Compare all documentation and external inputs inside Chromium with host font measurement and model cache invalidation. | verification/FontCache.md |
| DRAWING | BROWSER,TRIDENT | done | Run Trident label, topology and layout observers on retained browser SVGs. Keep observer gaps explicit. | docs/data/audit/drawing.json |
| FOOTPRINT | BROWSER,MEASURE | done | Profile equivalent draws, browser end-to-end times, module size and fresh-process memory. | docs/data/audit/memory.json |
| MODELS | EXPAND | done | Implement public models and provider registration. Compare model data across all pinned corpora and exercise reentrant overrides. | tests/models.mjs |
| PORTS | MEASURE | done | Compare other ports on equivalent inputs and assess build-time and module delivery options. | docs/PORTS.md |
| OBSERVERS | DRAWING | done | Submit the Trident integration and observer improvements for review with local regression tests. | evaluation/README.md |
| BEHAVIOR | EXPAND,MODELS | done | Match external diagrams, generated edits, errors, options and public API behavior. | tests/differential.mjs |
| UPSTREAM | BEHAVIOR | done | Freeze 2,125 more Pele inputs and independently check the extraction. | tools/check-upstream-inputs.mjs |
| REPLAY | UPSTREAM | done | Run the next 6,000 seeded edits through six interfaces, retaining exact code units. | tests/compatibility.mjs |
| REPAIRS | REPLAY | done | Protect issue fixes with geometry and text measurement controls. | tests/measure-control.mjs |
| OPTIONS | UPSTREAM | done | Probe all public option names and report effects across documentation examples. | evaluation/feature-matrix.mjs |
| SVG-WRITER | REPAIRS,FOOTPRINT | done | Append coordinates, shapes and labels directly and avoid copying route interiors. | docs/data/performance/serialization.json |
| LARGE-OUTPUT | REPLAY,FOOTPRINT | done | Transfer oversized SVG without replaying layout or user callbacks. | verification/WebOutput.md |
| PREVIEW | MODELS,LARGE-OUTPUT | done | Reuse one eligible preview with font invalidation and separate mutable results. | tests/repeat.mjs |
| PARSE-COST | MODELS,OPTIONS | done | Skip duplicate model construction on proven simple input and index token starts. | tests/public-source.mjs |
| DELIVERY | BROWSER,FOOTPRINT | done | Reduce full transfer size and support a separate streaming entry. | tests/browser-delivery.mjs |
| PERF-CHECK | SVG-WRITER,LARGE-OUTPUT,PREVIEW,PARSE-COST,DELIVERY,OBSERVERS,PORTS | done | Check all previous observations and measure Siren against Ondine and the other ports. | docs/BENCHMARKS.md |
| FAMILIES | OPTIONS | active | Align non-default sizes, padding, width behavior and editable models across families. | docs/verification.md |
| PARITY | SVG,BEHAVIOR,DRAWING,FOOTPRINT,PORTS,OBSERVERS,REPAIRS,FAMILIES,PERF-CHECK | pending | Verify all suites from a clean checkout and review the API, visual differences and remaining coverage limits. | docs/verification.md |

Commit and push the plan, tooling, independent implementation milestones, regression baseline and final evidence separately. Keep benchmarks local. Advance only after prerequisites are met. A completed development plan is distinct from the compatibility release criteria in the specification.

## Status

The five performance changes preserved the [previous replay](docs/data/replay-check.json). The optional native binding beat Ondine on repeated Node batches. The [browser target](docs/TRIDENT.md#davebench) remains open. Siren still took 1.99 times as long as Ondine for SVG. The next comparison should isolate first visits on unique inputs, since preview reuse explains much of the gain on the original order.

The [original comparison](docs/COMPARISON.md) measures 45e5527. Its development milestones did not require parity. The [investigation](docs/ROOT-CAUSE.md) explains why. [Trident PR 109](https://github.com/adewale/trident/pull/109) carries the candidate integration and observer changes. All checks run locally.

The [expanded check](docs/verification.md) follows the earlier strict match. Correcting upstream bugs deliberately changed drawings, so current releases cannot claim byte identity with that reference. `npm run verify:fixes` checks the reviewed corrections locally. The `PARITY` milestone continues to require strict identity. The broader option sweep now reproduces 4,657 of 4,698 results exactly. Independent measurements explain all 41 differences. The [edit audit](docs/verification.md#edits-and-alternate-builds) covers 51 more effective edits. `FAMILIES` remains open for broader model editing. See the [Trident comparison](docs/TRIDENT.md) for the corrections that changed the strict count.

## Closing the compatibility work

The [historical audit](docs/COMPATIBILITY-AUDIT.md) documented the failures that led to the final two tasks. The [verification record](docs/verification.md) explains what counts as a match and which checks still require independent review.

1. Align compound routing, label ownership, layer direction, lane spacing and parsing in flowcharts, states, classes and ER diagrams. Keep unequal widths, malformed declarations, quoted boundaries and callbacks under property tests.
2. Reuse the pinned public grammar for JavaScript model data, parser diagnostics and locations. Compare those values and plugin lifetimes directly. Blood still handles built-in layout and rendering. Standalone errors have their own narrower protocol.
3. Require the same ordered inputs across Node, Chromium, native, WASI and the raw factory. Recheck the 12,000 seeded edits through every source path. Compare parsed models separately. Reject incomplete traces, missing exports, traps and partial output.
4. Rerun the visual and Trident checks on the packaged candidate. Preserve shared rejections, unknown observations and shared drawing defects in the results.

Completion means the pinned suites agree with Pele. It does not assert full Mermaid language support, unrestricted built-in model mutation, arbitrary configuration, or equivalent diagnostics on interfaces without source spans. The private build is available for evaluation. Rerun the final check after every upstream change.
