# Reviewing Siren with lessons from Agentic Mermaid

**Compare the meaning of an edit and the geometry of the final drawing.** Siren and Pele can produce identical SVGs that hide an edge, and an unrelated title edit can invalidate a previously valid diagram. Neither problem shows up in a count of successful source renders.

This review follows the [earlier Basalt study](BASALT.md). We inventoried 491 remote branch heads, grouped them into 486 distinct Git trees and examined the [main source](https://github.com/adewale/agentic-mermaid/blob/78dc5748747a2edad6675e96896144525a37ed7a/README.md), history and selected experiments. The review covered parsing and editing, diagram families, layout, text and paint, browser delivery, editor scheduling, CLI and agent interfaces, testing and performance. It was a targeted review across the repository. We did not read every line of every historical branch or run Agentic Mermaid’s full test suite.

We tested [Siren 66c2d14](https://github.com/adewale/siren/tree/66c2d1438873a37dc5e2183e28578c13793dbb6a) against [Pele 1.13.0](../upstream.lock). The [new observations](data/agentic-review.json) are open findings, separate from the [pinned replay](verification.md). None of the proposed renderer changes below is included in this review.

## Fix these Siren differences first

| Reproduction | Result | Change to test |
| --- | --- | --- |
| Parse a pie, then set section A to `1e-7` or `1e21`. | Siren throws a syntax error. Pele renders both. At `1e-6` Siren renders the legend as `A [1e-6]` at diagram width 358. Pele prints `A [0.000001]` at width 388. | [Write a decimal token](https://github.com/adewale/agentic-mermaid/blob/78dc5748747a2edad6675e96896144525a37ed7a/src/shared/mermaid-number.ts#L1-L16) that the grammar can read without rounding. Treat the legend’s JS number formatting as a separate requirement. Keep direct source acceptance unchanged. |
| Parse `info` or `pie` with `accDescr: {state}`. Change only the title or section value. | Both engines render the original. [Siren’s writer](../js/model-source.mjs#L27-L40) wraps the single-line value in another pair of braces. The closing brace inside the description ends the block early. | Preserve the original line or [use the single-line form](https://github.com/adewale/agentic-mermaid/blob/78dc5748747a2edad6675e96896144525a37ed7a/src/agent/accessibility-envelope.ts#L61-L81). Verify that untouched accessibility metadata survives the edit. |
| Give a flowchart node the fill `#000f` or `#000000ff` instead of `#000`. | The same opaque black background loses its white text override in Siren. Pele keeps it. The `7f`/`80` alpha boundary also differs. | Expand four- and eight-digit hex in [flowchart paint](../src/diagrams/flow_style.blood#L79-L96), combine the alpha factors and respect explicit text colors. Test the [actual surface behind text](https://github.com/adewale/agentic-mermaid/blob/78dc5748747a2edad6675e96896144525a37ed7a/src/theme.ts#L521-L568). An unknown CSS background has unknown contrast. |

### A font can change without a loading event

In Chromium 154 we renamed a loaded DejaVu Sans Mono `FontFace` in place. The face count stayed at one and the status remained `loaded`. A fresh canvas measurement of fourteen lowercase i characters fell from 134.86 to 49.77 pixels. Siren’s diagram remained 283 pixels wide. Calling `forgetTextWidths()` brought it down to 211.

Use the [existing invalidation hook](USAGE.md) when a host changes a font. [Agentic Mermaid’s host measurements](https://github.com/adewale/agentic-mermaid/blob/78dc5748747a2edad6675e96896144525a37ed7a/src/text-measurement-profile.ts#L78-L107) associate metrics with a versioned profile, cache by text and style within an execution and isolate nested callbacks. For Siren, test invalidating the width cache on descriptor changes or limiting reuse to the current render for mutable fonts. Disabling whole-preview reuse alone leaves cached widths in place.

## Four mistakes shared with Pele

The two engines returned **byte-identical SVGs** for these probes. The [diagnostic](../evaluation/agentic-review.mjs) checks the emitted elements independently. Only the first row has a corpus prevalence measurement. The other three are small constructed examples.

| Drawing | What the final SVG shows | What to borrow |
| --- | --- | --- |
| `A --> B@{ shape: bolt }` followed by `B --> C` | Among 5,790 inputs, nine contained a literal `bolt` or `com-link`. Five Mermaid 13 examples had 18 misplaced endpoints. Cardinal controls showed a 7.50-unit vertical gap or 5.77-unit horizontal intrusion before stroke expansion. | Derive painting and clipping from [one outline](https://github.com/adewale/agentic-mermaid/blob/78dc5748747a2edad6675e96896144525a37ed7a/src/shape-outline.ts#L450-L478). Use Siren’s vertices. Check contact again after the last route repair. |
| `A --> B@{ shape: tri }` and `C --o B` | The circle centre (76, 100) lies inside the arrowhead. Both markers exist, yet one obscures the other. | [Assign arrivals](https://github.com/adewale/agentic-mermaid/blob/78dc5748747a2edad6675e96896144525a37ed7a/src/layout/terminal-assignment.ts#L29-L50) by marker, style, label and relationship identity. Reserve distinct approaches for incompatible ends. |
| The fan-out below | At 60% of the first cubic’s parameter range, the B→E path passes through (83.84, 181.248), inside the later-painted loop caption. | Generate [connected graphs with extra edges](https://github.com/adewale/agentic-mermaid/blob/78dc5748747a2edad6675e96896144525a37ed7a/src/__tests__/property-route-contracts-fuzz.test.ts#L7-L85) and shrink by topology. Add self-loops, parallel edges and fan-outs together. [Siren’s loop properties](../tests/loop-clearance.mjs#L115-L124) emphasize multiple loops on a chain. |
| Sankey flows from A to B, C and D with weights 1,000,000, 1 and 1 | The source is 346 units high. The three painted ribbons total 348. Both small bands occupy exactly 345.5–346.5 at the source. | Check [side capacity and endpoint attachment](https://github.com/adewale/agentic-mermaid/blob/78dc5748747a2edad6675e96896144525a37ed7a/src/family-rubric.ts#L560-L609) after minimum thickness and rounding. Sort emitted intervals per face. Make the choice between proportional widths and minimum visibility explicit. |

```text
flowchart RL
A-->B
B-->C
B-->D
B-->E
B-->|temporarily skipped|B
```

To inspect Siren’s output use the [local render command](../README.md#try-it). The witness is specific to the measured SVG. A single point outside the label would not prove that the rest of the route is clear.

## Architecture and testing

| Adopt | Mistake to avoid |
| --- | --- |
| Validate a batch of edits together. [Read the result back](https://github.com/adewale/agentic-mermaid/blob/78dc5748747a2edad6675e96896144525a37ed7a/src/agent/mutate.ts#L363-L404) and compare the resulting graph with an independently updated model. Describe supported edits separately from [family recognition](https://github.com/adewale/agentic-mermaid/blob/78dc5748747a2edad6675e96896144525a37ed7a/src/cli/index.ts#L1111-L1127). | Another successful parse can silently trim a label, drop a field or attach an edit to the wrong edge. Keep unsupported edits explicit. Preserve source slices where possible. |
| Separate hard constraints such as hidden arrowheads from softer preferences such as bends. Give candidate layouts a [shared retry budget](https://github.com/adewale/agentic-mermaid/blob/78dc5748747a2edad6675e96896144525a37ed7a/src/layout/optimization-budget.ts#L22-L42) and score the [complete drawing](https://github.com/adewale/agentic-mermaid/blob/78dc5748747a2edad6675e96896144525a37ed7a/src/layout/non-regressing-alternative.ts#L8-L33). | A zero-crossing intermediate route can still obscure a caption. A strict ban on every dimension increasing would reject [Siren’s retry fix](PORTS.md#visual-review), which trades 37 units of height for 605 units of width and removes 25 overlaps. |
| Give previews one active request and one replaceable pending request. [Check the revision after asynchronous work](https://github.com/adewale/agentic-mermaid/blob/78dc5748747a2edad6675e96896144525a37ed7a/editor/js/rendering.js#L510-L545). Keep explicit exports separate. | A worker can finish stale work even after cancellation. The last good drawing might still be on screen after a failed edit. An export must say which revision it contains. |
| Boot family subsets and lazy builds alone. Require an actual successful layout from each claimed family. Measure the first usable drawing with real module requests. | A [lazy import regression](https://github.com/adewale/agentic-mermaid/blob/78dc5748747a2edad6675e96896144525a37ed7a/docs/contributing/lessons-learned.md#L352-L365) hid behind test order. Importing the full registry earlier made the suite pass. An isolated run attempted 2,800 cases and performed zero layouts. |
| [Separate placement from routing](https://github.com/adewale/agentic-mermaid/blob/5f4fde96e76e454bf5f6428ba7ed36694352511b/src/__tests__/architecture-placement-only.test.ts) when a family immediately discards generic routes. | First count discarded work. Preserve cycle handling and arrow margins. Measure any benefit in Siren independently. |

## A benchmark result that depends on order

We replayed all 1,342 Trident entries in fresh offline Chromium pages with the same 30 warm-up inputs and clock. The alternate order visits even indices, then odd indices. This keeps every occurrence, including the 36 rejections. Restoring original positions produced the same digest for the full results and diagnostics in all three runs.

| First pass | Adjacent repeats | Successful preview hits | Blood draws | Width requests | Canvas measurements |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original order | 668 | 634 | 672 | 14,740 | 3,716 |
| Separated repeats | 0 | 0 | 1,306 | 28,753 | 3,716 |
| Original order with forced redraw | 668 | 0 | 1,306 | 28,753 | 3,716 |

The saved preview avoided 48.5% of successful draws in the original order. The text cache still did useful work in both orders. These are [counts](data/performance/draw-order.json), with no inference about elapsed time. Keep Trident’s official order for comparison. Report the reordered run as a separate diagnostic.

Three lessons for the next performance campaign follow from the branch history.

1. **Measure the caller’s actual work.** A [single-layout prototype](https://github.com/adewale/agentic-mermaid/blob/4d9298b4c395d851d683e78a3260ef896d8d4d22/docs/project/basalt-single-layout-experiment.md#L5-L19) saved 40.7% process CPU when the caller read both verification records and cost 10.0% more when it read neither. In a [different comparison](https://github.com/adewale/agentic-mermaid/blob/44324fb33cff988055b60ee281f614565f26a71d/2026-12-29-node-usage-receipts-preview-code-mode-ceb80ef4b/report.txt#L1-L10), serializing both records reversed which build won. Measure fresh source, edited models, preview reuse, invalid edits, recovery and DOM insertion separately. Keep diagnostics optional on the fast path.
2. **Measure the noise floor.** [Run each build against itself](https://github.com/adewale/agentic-mermaid/blob/b7ae54c8ffa4b9181f1b5806011d07361726cc3a/eval/basalt/probe/cold.mjs#L23-L35) and balance which engine runs immediately before each sample. In [Siren’s existing study](data/performance/resources-all.json), limu-rs and Fermaid split the eight paired rounds four apiece despite headline medians of 15.93 and 16.12 ms. Treat close rankings cautiously.
3. **Test memory after eviction.** [Vary labels and prefixes](https://github.com/adewale/agentic-mermaid/blob/b7ae54c8ffa4b9181f1b5806011d07361726cc3a/eval/basalt/probe/cold.mjs#L55-L72) beyond several full cache turnovers. Record post-collection JS heap, WASM memory and process RSS separately. Repeat while deliberately retaining outputs to confirm the experiment can detect growth.

## Reproduce

Use the [pinned build](../README.md#try-it) with the Pele checkout available to [the fixture reader](../tests/edits.mjs). Run from Siren’s root. Omit `--browser` for the Node-only checks. Browser checks use local Chromium and DejaVu Sans Mono. Override `CHROMIUM` and `PROBE_FONT` for other paths.

```sh
TZ=UTC node evaluation/agentic-review.mjs --browser > dist/agentic-review.json
TZ=UTC node evaluation/draw-work.mjs --order
```

The first command records witnesses. Its exit status indicates whether measurement completed. It does not require the defects to remain. The second verifies output equality and writes `dist/draw-order.json`. Neither command changes the compatibility baseline.
