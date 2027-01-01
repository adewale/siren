# Reviewing Siren with lessons from Agentic Mermaid

**Siren now preserves all 21 model and paint observations and corrects the four shared drawing problems tested here.** The [current measurements](data/agentic-release.json) come from [Siren 0711abf](https://github.com/adewale/siren/tree/0711abfa2145df35a96c5cb02c936ec080789085) and [Pele 1.13.0](../upstream.lock). The [original measurements](data/agentic-review.json) and [original analysis](https://github.com/adewale/siren/blob/b00c499/docs/AGENTIC-MERMAID.md) describe [Siren 66c2d14](https://github.com/adewale/siren/tree/66c2d1438873a37dc5e2183e28578c13793dbb6a). The two reports use the same input hash and fixed clock.

## Edits, colors and font changes

| Probe | Earlier Siren | Current Siren |
| --- | --- | --- |
| Set a pie section to `1e-7` or `1e21` after parsing. | Re-parsing a generated token failed. | The [field transfer](../js/model-source.mjs) carries the value separately. All 11 number probes match Pele, including `A [0.000001]` at width 388. |
| Edit a title or section while retaining `accDescr: {state}`. | Rewriting the description introduced nested braces. | The `info` and `pie` descriptions both remain `{state}`. |
| Give a flowchart node a black fill with an alpha channel. | Some short and long hex colors lost the white foreground. | All eight paint results match Pele. The foreground switches between `#0007` and `#0008`, and between `#0000007f` and `#00000080`. |

In Chromium 154 a loaded DejaVu Sans Mono face was renamed in place. Its count stayed at one and the status remained `loaded`. The measured text width fell from 134.86 to 49.77. Previously the diagram stayed at width 283 until explicit invalidation. It now changes immediately to 211, the same width as a fresh measurement. The [host](../js/siren.mjs) checks descriptors as well as identities. Call `forgetTextWidths()` for external changes the host cannot observe.

The [model capabilities](data/model-capabilities.json) describe the supported edits for each built-in family. Changing graph topology or reordering edges requires parsing revised source. See [the edit identity check](../verification/ModelEdits.md) for a collision between two generated edge IDs.

## Drawing geometry

The original Siren and Pele returned **byte-identical SVGs** for these cases. The [geometry probes](../evaluation/agentic-review.mjs) inspect the rendered elements. The changed output still counts as different in a strict SVG comparison.

| Drawing | Earlier result shared with Pele | Current Siren |
| --- | --- | --- |
| `A --> B@{ shape: bolt }` followed by `B --> C` | The vertical probes stopped 7.50 units outside the polygon. Horizontal probes went 5.77 units inside. | Across the four cardinal directions, all eight start or tip distances have absolute value below 0.005. |
| `A --> B@{ shape: tri }` and `C --o B` | The circle centre at (76, 100) lay inside the arrowhead. | The centre at (80, 104.44) is outside the arrowhead. |
| The fan-out below | The first cubic of B→E passed through (83.84, 181.248), inside the loop caption at parameter 0.6. | The label now begins at (112, 182), clear of that point. |
| Sankey weights 1,000,000, 1 and 1 from A to B, C and D | The source was 346 units high. Its ribbons totalled 348. | The three ribbons use 344, 1 and 1 units and tile the source from 0.23 to 346.23. |

```text
flowchart RL
A-->B
B-->C
B-->D
B-->E
B-->|temporarily skipped|B
```

The bolt scan covered the 522 documentation, 127 drawing, 1,342 Trident and 3,799 Mermaid 13 inputs. Nine of these 5,790 sources contained literal `bolt` or `com-link`. Five had 18 terminals exceeding a 0.02-unit tolerance in Pele. Siren has zero above that threshold. The live check also requires the same terminal identities, so dropping an edge cannot count as a fix. Polygon distances are measured before stroke widths. A circle centre or single curve sample outside a shape rules out the original witness only. Other intersections remain possible.

This review follows the [earlier Basalt study](BASALT.md). We inventoried 491 remote branch heads, grouped them into 486 distinct Git trees and examined the [main source](https://github.com/adewale/agentic-mermaid/blob/78dc5748747a2edad6675e96896144525a37ed7a/README.md), history and selected experiments. The review covered parsing and editing, diagram families, layout, text and paint, browser delivery, editor scheduling, CLI and agent interfaces, testing and performance. It was a targeted review across the repository. We did not read every line of every historical branch or run Agentic Mermaid’s full test suite.

## Architecture and testing

| Adopt | Mistake to avoid |
| --- | --- |
| Validate a batch of edits together. [Read the result back](https://github.com/adewale/agentic-mermaid/blob/78dc5748747a2edad6675e96896144525a37ed7a/src/agent/mutate.ts#L363-L404) and compare the resulting graph with an independently updated model. Describe supported edits separately from [family recognition](https://github.com/adewale/agentic-mermaid/blob/78dc5748747a2edad6675e96896144525a37ed7a/src/cli/index.ts#L1111-L1127). | Another successful parse can silently trim a label, drop a field or attach an edit to the wrong edge. Keep unsupported edits explicit. Preserve source slices where possible. |
| Separate hard constraints such as hidden arrowheads from softer preferences such as bends. Give candidate layouts a [shared retry budget](https://github.com/adewale/agentic-mermaid/blob/78dc5748747a2edad6675e96896144525a37ed7a/src/layout/optimization-budget.ts#L22-L42) and score the [complete drawing](https://github.com/adewale/agentic-mermaid/blob/78dc5748747a2edad6675e96896144525a37ed7a/src/layout/non-regressing-alternative.ts#L8-L33). | A zero-crossing intermediate route can still obscure a caption. A strict ban on every dimension increasing would reject [Siren’s retry fix](PORTS.md#visual-review), which trades 37 units of height for 605 units of width and removes 25 overlaps. |
| Give previews one active request and one replaceable pending request. [Check the revision after asynchronous work](https://github.com/adewale/agentic-mermaid/blob/78dc5748747a2edad6675e96896144525a37ed7a/editor/js/rendering.js#L510-L545). Keep explicit exports separate. | A worker can finish stale work even after cancellation. The last good drawing might still be on screen after a failed edit. An export must say which revision it contains. |
| Boot family subsets and lazy builds alone. Require an actual successful layout from each claimed family. Measure the first usable drawing with real module requests. | A [lazy import regression](https://github.com/adewale/agentic-mermaid/blob/78dc5748747a2edad6675e96896144525a37ed7a/docs/contributing/lessons-learned.md#L352-L365) hid behind test order. Importing the full registry earlier made the suite pass. An isolated run attempted 2,800 cases and performed zero layouts. |
| [Separate placement from routing](https://github.com/adewale/agentic-mermaid/blob/5f4fde96e76e454bf5f6428ba7ed36694352511b/src/__tests__/architecture-placement-only.test.ts) when a family immediately discards generic routes. | First count discarded work. Preserve cycle handling and arrow margins. Measure any benefit in Siren independently. |

## A benchmark result that depends on order

The original review replayed all 1,342 Trident entries in fresh offline Chromium pages with the same 30 warm-up inputs and clock. The alternate order visits even indices, then odd indices. This keeps every occurrence, including the 36 rejections. Restoring original positions produced the same digest for the full results and diagnostics in all three runs.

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

[Build the module from source](../README.md#build-from-source) and keep the pinned Pele checkout available to the [fixture reader](../tests/edits.mjs). The browser probe needs local Chromium and DejaVu Sans Mono. Set `CHROMIUM` to override the executable. From Siren’s root, run the following commands.

```sh
TZ=UTC node evaluation/agentic-review.mjs --browser --check > dist/agentic-review.json
node tests/agentic-assertions.mjs dist/agentic-review.json dist/index.js
```

The first command fails on a lost witness, stale font measurement, unexpected model result or geometry regression. The second checks the report against the module hash and exercises six deliberately corrupted reports. Omitting both flags from the first command produces a Node-only diagnostic. These checks leave the strict compatibility baseline unchanged.
