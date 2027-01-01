# Where Siren can improve

The [comparison](../README.md#how-siren-compares) poses two different questions. How much work does a renderer do when it draws a diagram? Did it draw the right diagram? A fast rejection or a missing arrow can improve a timing result. We keep rejection counts, output hashes and independent drawing checks alongside the measurements.

The follow-up [Agentic Mermaid review](AGENTIC-MERMAID.md) adds four shared geometry defects and tests how input order affects preview reuse.

## Three bugs in Pele 1.13.0

These examples reproduce on the [pinned source](../upstream.lock). The corrections are in Siren. They say nothing about later Pele releases.

| Input | What went wrong | What to check |
| --- | --- | --- |
| [Reverse direction](PORTS.md#visual-review) · `drawing:e54c4b6195e240be` | `Top <--> Bot` followed by `Top <-.- Bot` produced two arrowheads. Both node labels were present. | Count three painted arrowheads and check which endpoints they face. A label-only oracle misses this defect. |
| [Eight retries](PORTS.md#visual-review) · `drawing:90e78c1ed707e7e4` | The loop captions overprinted one another. Across the drawing, 25 pairs overlapped. | Siren separates the captions, with zero overlapping pairs. [Geometry tests](../tests/loop-clearance.mjs) cover three pinned cases and 312 generated graphs. |
| [Previously reported routing issue #138](https://github.com/obsidianmd/pele/issues/138) · `combined-47ef2c5c4aee` | Three edges crossed five unrelated services in a nested architecture diagram. One service was crossed twice. | [Check the detour](../tests/route-clearance.mjs) against each obstacle. Preserve all 12 services, nine links, markers and port endpoints. The independent test includes a bent path and aligned opposing ports. |

The [issue review](UPSTREAM-ISSUES.md) also covers feature requests and tradeoffs. We keep these separate from demonstrated bugs. Siren has had its own failures. For example, the [swimlane regression](verification.md) required editing a parsed model and rendering it again. A comparison of unchanged source could never expose a lost edit.

## Does correctness by construction help?

Yes, where the representation or order of operations enforces a local rule.

* **Give a loop its space before routing.** [Loop bands](../src/diagrams/flow_loop_bands.blood#L38-L72) alternate faces and remember the outer end of the last caption on each face. The next reach starts at least 22 units beyond that end. The layout reserves the resulting footprint. Two successive captions on that face cannot reuse the same band. Other edges can still cross a caption.
* **Keep tied endpoints out of the crossing count.** [The crossing sweep](../src/layout/layer_order.blood#L3-L41) queries a whole group sharing one source position before adding any of its targets to the index. Two edges leaving that position cannot be counted against each other. This does not guarantee a globally minimal layout.
* **Separate evidence from guarantees.** [Everystate](verification.md) initially explored 41,720 distinct states across 40 bounded models and found a counterexample in each broken control. The [preview model](../verification/Preview.md) rules out reuse across font generations under its assumptions. [Runtime tests](../tests/repeat.mjs) still have to show that the browser actually advances the generation. There is no proof of the entire renderer or measured percentage speedup attributable to these safeguards.

Two opportunities remain. Replace [positional edge edits](../js/model-source.mjs#L45-L76) with stable identities assigned after expanding an edge product. Reject unsupported structural changes before replay so a reordered edge cannot inherit a sibling's caption. Have [port fitting](../src/layout/layer_ports.blood#L140-L154) return either a feasible arrangement or the extra span required. The midpoint fallback can distribute an impossible fit without telling the caller. Check the requested span against the layout budget before growing a node.

## What to try next

### Outcomes of the proposed trials

- The [adjacency trial](data/performance/adjacency.json) used degree counts, a prefix sum and a flat neighbor array with stable insertion order. The 522-document batch required 166,682 allocations, down from 168,851. The [15 paired measurements](data/performance/paired-layout.json) on documentation, flowcharts and wide ranks include a second run of the same binary as a control. All three 95% intervals for elapsed-time ratios include 1. Keep the reduced allocation count. A general speed gain is unproven.
- [Typed paths and spatial indices](LAYOUT-TRIALS.md) now cover label searches, frame boundaries and obstacle routing. Testing large inputs separately mattered. An index that paid off with hundreds of boxes added allocations on small cases.
- [Parser and host trials](HOST-TRIALS.md) ruled out discarding the public grammar. Passing the lazy renderer at draw time did remove it from parser-only clients.
- The next open problem is full renderer delivery and first-use cost. Optimize those against independent workloads with one unique diagram per page. Repeat-heavy batches answer a different question.

### Original proposals and sources

The following notes describe the starting implementation. Use the trial results above when deciding what remains useful.

These are proposals. Only the baseline numbers are measured. Start with the bottleneck for the intended host.

| Goal | Change | How to decide |
| --- | --- | --- |
| Faster browser exports | Follow [Ondine](BASALT.md) and try a single Blood compile on first visits to one family. Carry source spans through that pass. Invoke the full public diagnostic path on uncertainty or failure. | The [browser diagnostic](BENCHMARKS.md#why-ondine-still-wins-in-the-browser) took 254 ms for JS parse alone and 739 ms for the first full traversal. Those times are not additive. Recheck unique sources, repeated calls, diagnostics and custom limits. Fixed glyph advances would change layout. |
| Smaller page downloads | Share one loader and one copy of the common WASM code. Compare a small family build, a deferred full build and precompiled SVG on real pages. | Measure actual transferred bytes, first draw and total bytes after a second family loads. Count both modules if both are fetched. Keep synchronous rendering available. |
| Lower allocation and CPU on layered graphs | Replace the immutable part of [per-node predecessor and successor vectors](../src/layout/layer_graph.blood#L6-L11) with offsets into flat segment-ID arrays. Allocate scratch space once per render for [ordering sweeps](../src/layout/layer_order.blood#L162-L195). | Preserve endpoint order including ties. Keep mutable rows separate. Compare allocation count, peak RSS and time for wide, sparse and high-degree graphs. Cap retained storage and isolate nested calls. |
| Faster wide ranks | Keep insertion sort for short runs and merge longer runs using reusable buffers, as in [Limu](https://github.com/firede/limu/blob/29b75c0437623a97c59b88e839e18ecd214dd1e6/diagram/internal/graphs/order.go#L7-L50). | [Whole-row insertion sort](../src/layout/layer_graph.blood#L107-L121) has quadratic worst-case cost. Merging reduces it to O(n log n) with O(n) scratch. Preserve the skip sentinel and the sweep's forward or reverse tie order. Test already sorted, reversed and all-equal rows. |
| Fewer repeated scans | [Group headings](../src/diagrams/flow_graph.blood#L240-L254) currently scan every route knot for each group. Index x coordinates by rounded y once after translation, in insertion order. | With G headings and P knots, replace G × P visits with expected O(P + G + matches). Preserve the exact rounding rule and duplicate coordinates. A single heading may be cheaper to scan directly. |
| Bound peak memory on large outputs | Try [pele-zig’s bounded writer and per-call arena](https://github.com/DivyanshGolyan/pele-zig/blob/adf1f2b90af0e0fc616c0e01419bff219e7da648/src/root.zig#L79-L110). Charge bytes as they are appended and retain only the result and live metadata. | Keep incomplete SVG private. Check exact output limits, one byte over, multibyte text, nested calls and recovery after failure. Measure the high-water mark on large diagrams. Zig's smaller grammar also affects its footprint. |
| Less temporary text | Feed typed move, line and curve commands to both [clipping](../src/diagrams/flow_casing.blood) and [SVG emission](../src/diagrams/flow_graph_edges.blood#L169-L193). Today filled groups incur a path string round trip. | Preserve coordinate rounding before sampling and the existing number of samples. Compare clipped strokes, markers, bytes and peak allocations. Avoid retaining a second full drawing. |
| More legible dense charts | [imuxin](https://github.com/imuxin/pele-go/blob/9265974e0c16940d596befd7d8d68c60a0e65ec3/internal/graph/end_labels.go#L115-L144) indexes the union of candidate label boxes. Apply that to the six choices in [Sankey](../src/diagrams/sankey_render.blood#L10-L49). [elvis972602](https://github.com/elvis972602/pele-go/blob/e7dbd6e60672bf634677912f32ab7df7d349f450/diagrams/flowchart/enhanced.go#L10-L79) caps alternative sibling layouts at 125% of baseline area. | Test the current box after the spatial lookup, preserve candidate order and cap retries. Make changes beyond today's 300-label cutoff and optional extra layouts explicit. Check overlap, crossings, area and time together. |

A previous [graph handoff experiment](BASALT.md) introduced ID collisions and remained slower after the fix. Avoid building a complete intermediate graph twice merely to transfer it. The [Basalt review](BASALT.md) also explains when request-local reuse is safe. A cache hit that hides an incorrect font or clock is a lost update.

## What to borrow from Mermaid 13

The links pin the [13 source snapshot](https://github.com/mermaid-js/mermaid/tree/4a8460282dc6802e8c818d04d4be116b79d7d48a). Its implementation is a source of experiments. Pele remains the compatibility reference.

1. **Count, prefix-sum, fill.** The [layered layout](https://github.com/mermaid-js/mermaid/blob/4a8460282dc6802e8c818d04d4be116b79d7d48a/packages/core/src/layout/layered/layered.ts#L550-L575) builds flat adjacency in stable order. [Scratch storage](https://github.com/mermaid-js/mermaid/blob/4a8460282dc6802e8c818d04d4be116b79d7d48a/packages/core/src/layout/layered/scratch.ts#L5-L29) bounds what it retains. Start with immutable segments. Reentrant rendering needs a distinct lease for each live call.
2. **Check both sides of layout.** Validate [input identities and references](https://github.com/mermaid-js/mermaid/blob/4a8460282dc6802e8c818d04d4be116b79d7d48a/packages/core/src/layout/check.ts#L64-L100) separately from [output geometry](https://github.com/mermaid-js/mermaid/blob/4a8460282dc6802e8c818d04d4be116b79d7d48a/packages/core/src/layout/validate.ts#L263-L392). Use an independent checker with a bounded spatial index and a safe fallback for giant boxes. [Retry affected titles](https://github.com/mermaid-js/mermaid/blob/4a8460282dc6802e8c818d04d4be116b79d7d48a/packages/core/src/layout/title-ladder.ts#L46-L82) only when a conflict was observed.
3. **Keep the fast path small.** [Lean analysis](https://github.com/mermaid-js/mermaid/blob/4a8460282dc6802e8c818d04d4be116b79d7d48a/packages/mermaid-base/src/analysis-cache.ts#L52-L72) falls back to the authoritative parser for errors. [Preparation](https://github.com/mermaid-js/mermaid/blob/4a8460282dc6802e8c818d04d4be116b79d7d48a/packages/mermaid-base/src/prepare.ts#L49-L86) lets a [slim entry point](https://github.com/mermaid-js/mermaid/blob/4a8460282dc6802e8c818d04d4be116b79d7d48a/packages/mermaid/src/slim.ts#L1-L9) preload dependencies. A Siren version should key analysis on the effective configuration and preserve synchronous calls after preparation.

For a performance-only change, require identical [43-suite observations](verification.md), including diagnostics and every reviewed difference. For an intentional correction, first demonstrate the defect with an independent property. Update only the reviewed fixtures. Repeat the [headless comparison](../evaluation/ports/resources/README.md) and [Trident browser benchmark](TRIDENT.md) on the same builds.
