> Historical benchmark of the earlier development build. Read the [current audit](COMPATIBILITY-AUDIT.md) for current results.

# Siren and Pele compared

This study compares [Siren 45e5527](https://github.com/adewale/siren/tree/45e5527eacb23b91d01f0da7181608640b9d73a9) with [Pele 1.13.0](https://github.com/obsidianmd/pele/tree/3a2f075ee0c3d914f0fad3545fc0f193693975ac). It covers default rendering in this development build.

## Rendering agreement

| Check | Matched | Share |
| --- | ---: | ---: |
| Detection and nonempty SVG documents | 522 / 522 | 100% |
| Native versus WebAssembly SVG | 522 / 522 | 100% |
| Width and height versus Pele | 390 / 522 | 74.7% |
| Byte-identical SVG versus Pele | 377 / 522 | 72.2% |
| Identical Chromium raster | 382 / 522 | 73.2% |
| All reference text tokens present | 499 / 522 | 95.6% |
| Reference text tokens retained | 7,220 / 7,331 | 98.5% |

The first tracked baseline at [f9b739b](https://github.com/adewale/siren/tree/f9b739b) had 279 byte matches. The review added 98 and lost none. Gains came from block (30), class (29), ER (16), mindmap (13), architecture (6), Kanban (2), flowchart (1) and Ishikawa (1). All documented examples in 21 of 33 families now match. See the [full family table](../COMPATIBILITY.md).

Across the separate [Mermaid documentation revision](https://github.com/mermaid-js/mermaid/tree/370c4af57f43cb0bda05f4a9fe2d99c912ba16dd/docs), each renderer accepted 1,306 of 1,342 examples. They agreed on acceptance and type for every case. Of the accepted inputs, 895 (68.5%) returned identical SVG. Both rejected 32 ZenUML occurrences, two incomplete graph occurrences and two directive placeholders. These collections overlap and were used during development. They are not independent holdouts.

The local Trident candidate completed 1,306 of 1,342 renders in each of three SVG runs and three browser PNG conversions. Trident checks completion here. It awards no credit for resemblance to Pele. The [candidate receipt and run summaries](data/browser.json) identify the archive bytes.

## Performance and size

| Warm Node API or shipped file | Pele | Siren |
| --- | ---: | ---: |
| Median time per diagram | 161.95 µs | 62.40 µs |
| 95th percentile | 691.92 µs | 237.17 µs |
| Median on equal SVG outputs | 129.41 µs | 61.90 µs |
| 95th percentile on equal SVG outputs | 489.58 µs | 220.84 µs |
| Median time for 522 diagrams | 119.48 ms | 44.09 ms |
| Diagrams per second | 4,369 | 11,839 |
| Public ES module | 729,332 B | 2,733,995 B |
| Gzip level 9 | 276,067 B | 952,541 B |
| Total returned SVG size | 1,764,643 B | 1,613,518 B |

Siren delivered 2.71× Pele’s warm throughput in this run. Its compressed ES module was 3.45× as large because it embeds the compiled WebAssembly. Load time, WASM compilation, CLI process startup, memory use and browser painting are outside the timings. A renderer can finish faster by doing less work, so the equal-output subset is especially useful.

Node v24.19.0, Linux x64, INTEL(R) XEON(R) PLATINUM 8573C, Blood 0.0.29. Ten rounds of 522 inputs per renderer followed a correctness pass and two warm-ups. Every round shuffled the inputs deterministically, reused that order in both engines and alternated which engine ran first. These are single-host results. Repeat on the deployment target using the [measurement guide](../evaluation/README.md). [Timing samples](data/timing.json) include batch times and file sizes.

## Visual review

The pairs below use the same source and scale. Chromium 154.0.8037.57 compared each pair on a white 960 × 640 canvas. Across all examples, 12.7% of foreground pixels differed by more than 16 in any channel. This statistic weights larger drawings more heavily. A one-pixel translation can change many foreground pixels. One empty Gantt example produced the same 17 × 17 blank drawing in both engines. [Raw visual measurements](data/visual.json) include each case.

**Line weight and typography.** [Architecture example 1](images/architecture-0.png) has the same 224 × 264 grid, stroke weights and centered device icons in both engines. [Flowchart example 4](images/flowchart-3.png) shows identical emphasis, row spacing and alignment for a three-line label. The earlier Siren build printed the backticks and emphasis markers. The revised renderer measures each formatted run before sizing its node.

![The architecture diagram has the same hierarchy, icons and spacing in both engines.](images/architecture-0.png)

**Density and hierarchy.** [Class example 1](images/class-0.png) preserves the title, folded notes and inheritance markers. Siren puts Animal farther to the left and shortens the drawing from 597 to 524 pixels wide at the same height. Its second and third arrow shafts travel close together. Pele’s more generous arrangement separates the three branches sooner. The narrower version fits a smaller column.

![Animal, three subclasses, and two notes demonstrate the difference in branch placement.](images/class-0.png)

**Routes and whitespace.** In [state example 1](images/state-0.png) the revised Siren layout separates the direct exit on the left from the return transition on the right. Both routes are easy to follow. Pele uses curves and fits the same graph into 129 × 392 pixels, compared with 199 × 492 for Siren. In [requirement example 5](images/requirement-4.png) moving the long connections outside the cards restores the previously covered verifies caption. The trade-off is width, 906 pixels against Pele’s 524. All 133 reference tokens are present.

![Both routes around Still and Moving are visible. The Siren layout uses additional clearance.](images/state-0.png)

**Where Pele still reads better.** In [use case example 1](images/usecase-0.png), Siren’s heavier actor and the gap before the association make the arrow feel detached. Its larger margins also reduce the size of the drawing at a fixed page width. In [C4 example 6](images/c4-5.png) the deployment boxes convey nesting, but call labels collide near the top of the data-centre boundary. Pele gives them separate space. That collision is a readability problem even though both renderers return well-formed SVG.

![Deployment boundaries show how connector captions compete for space.](images/c4-5.png)

**A pixel match can hide a functional difference.** The third Kanban example draws ticket labels in the same place. Pele emits links around the labels. Siren keeps them inert. Five examples have identical pixels with different SVG markup. Review the markup and application behavior for interactive use.

## Decision

Use Siren as a development renderer with case-level regression checks. It is a good fit for testing the Blood implementation or for inputs already checked against Pele. Keep Pele for deployments requiring its full grammar, DOM lifecycle, customization or exact diagrams. The remaining priorities are label placement in dense C4 drawings, use case spacing, graph routing, incomplete text and styling coverage, and the remaining non-rendering API work.

See the [specification](../SPEC.md), [dependency plan](../PLAN.md), [verification record](verification.md), [model assumptions](../verification/), and [local reproduction commands](../evaluation/README.md). Download the [offline gallery](comparison-historical.html) or run `npm run visual` to inspect any of the 522 pairs. Example numbers in the gallery start at 1. Raw file indices start at 0.
