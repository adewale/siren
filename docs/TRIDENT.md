# What Trident found

We ran [Trident 48e9604](https://github.com/adewale/trident/tree/48e9604f91ea99b296dce11acb1d8a0a6d36d927) locally with Chromium 154 and a packed [Siren 00594e2](https://github.com/adewale/siren/tree/00594e2). Trident measures what survives in a drawing independently of Pele's byte stream. The [reproduction guide](../evaluation/ports/README.md) gives the entry points. [Benchmarks](BENCHMARKS.md) covers the separate export timings.

## Drawing Correctness

All four engines drew 126 of 127 cases. The remaining input uses ZenUML. None of these versions supports it. Each correct verdict means the observer found the expected visible labels and no disqualifying syntax leakage. Unknown is a separate outcome.

| Engine | Correct | Incorrect | Unknown | Render failed |
| --- | ---: | ---: | ---: | ---: |
| Siren | 126 | 0 | 0 | 1 |
| Pele 1.13.0 | 125 | 0 | 1 | 1 |
| Bezel 0.2.26 | 125 | 0 | 1 | 1 |
| Ondine 0.0.3 | 124 | 0 | 2 | 1 |

All three peers returned an unknown verdict on the [eight retry labels](PORTS.md#visual-review). Siren separated them. Ondine's other unknown was `drawing:2295dae5ca33addf`. The [seven-engine SVG study](PORTS.md) uses headless measurement. These scores use Trident's browser adapters.

## Structure and geometry

The [paired report](data/performance/drawing.json) verifies all 252 retained SVG files and matches sources by case ID and digest. Of 126 pairs, 122 were byte-identical. Both engines retain their native browser text measurement.

| Check | Pass | Fail | Unassessed | Inapplicable |
| --- | ---: | ---: | ---: | ---: |
| Siren topology | 75 | 1 | 39 | 12 |
| Pele topology | 73 | 2 | 40 | 12 |
| Siren layout | 91 | 1 | 34 | 1 |
| Pele layout | 90 | 1 | 35 | 1 |

Two drawings explain all three differences in verdicts.

* The retry drawing changed from unassessed to passed for both topology and layout. The dedicated [loop test](../tests/loop-clearance.mjs) checks label ownership, markers and clearance against path segments.
* Both renderers received full label credit on `drawing:e54c4b6195e240be`. The source needs three arrowheads. Pele missed the return arrow on the dotted edge. Siren drew it and passed topology.

Trident’s [separate geometry measurements](data/performance/trident-layout.json) agree on every jointly assessed value for 13 metrics. Their coverage varies from five drawings for label–marker overlap to 67 for node overlap. The retry diagram falls outside the paired label-overlap sample. A zero count in that sample cannot establish that every diagram is legible.

### Two improvements for Trident

1. The structure observer exceeded its eight-second budget for both renderers on `drawing:dbc553f665d05c10`, a 100-node graph with 195 edges. They produced the same SVG hash. A report should separate timeouts from unsupported checks and identify the slow stage. The [Siren summary](../evaluation/trident-drawing.mjs) now carries the case, stage, budget and elapsed time.
2. Include the retry and dotted-arrow fixtures in clearance and marker checks even when label extraction is uncertain. Keep the source-based obligations independent of whether a renderer emitted a label or marker. A missing mark should still be counted.

These are observations about the benchmark. No new Trident changes were needed to run this study. The existing [Siren integration](https://github.com/adewale/trident/pull/109) was used throughout.
