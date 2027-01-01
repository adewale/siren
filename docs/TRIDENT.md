# What Trident found

We ran [Trident 48e9604](https://github.com/adewale/trident/tree/48e9604f91ea99b296dce11acb1d8a0a6d36d927) locally with Chromium 154 and a packed [Siren 7446825](https://github.com/adewale/siren/tree/7446825). Trident measures what survives in a drawing independently of Pele's byte stream. The [reproduction guide](../evaluation/ports/README.md) gives the entry points. The [local performance tests](BENCHMARKS.md) use a different workload and warm-up.

## Drawing Correctness

All four engines drew 126 of 127 cases. The remaining input uses ZenUML. None of these versions supports it. Each correct verdict means the observer found the expected visible labels and no disqualifying syntax leakage. Unknown is a separate outcome.

| Engine | Correct | Incorrect | Unknown | Render failed |
| --- | ---: | ---: | ---: | ---: |
| Siren | 126 | 0 | 0 | 1 |
| Pele 1.13.0 | 125 | 0 | 1 | 1 |
| Bezel 0.2.26 | 125 | 0 | 1 | 1 |
| Ondine 0.0.3 | 124 | 0 | 2 | 1 |

All three peers returned an unknown verdict on the [eight retry labels](PORTS.md#visual-review). Siren separated them. Ondine's other unknown was `drawing:2295dae5ca33addf`. The [twelve-engine SVG study](PORTS.md) uses headless measurement. These scores use Trident's browser adapters.

## DaveBench

Each engine completed **1,306 of 1,342** occurrences in all three runs for both SVG and PNG. The 36 failures were the same in all 24 runs. Four are malformed or unsupported inputs rejected by the reference. The other 32 come from `docs/syntax/zenuml.md`. The reference accepted 1,338 examples. Every completed SVG passed strict XML validation.

| Engine | SVG median (range), ms | Rank | PNG median (range), s | Rank |
| --- | ---: | ---: | ---: | ---: |
| Ondine | 402.2 (393.0–416.9) | 1 | 10.22 (9.65–12.25) | 1 |
| Bezel | 508.5 (505.8–547.2) | 2 | 10.06 (9.89–10.10) | 1 |
| Siren | 799.2 (728.5–840.9) | 3 | 10.85 (10.41–11.77) | 1 |
| Pele | 873.1 (860.9–910.9) | 4 | 11.05 (10.81–11.82) | 1 |

Trident ranks by minimum completion count, then by median time when the three-run ranges separate. Overlapping adjacent ranges share a rank. The [comparison](../evaluation/trident-ports.mjs) checks identical sources, environments and observer versions, retains failures by case and uses [Trident's own ranking function](https://github.com/adewale/trident/blob/48e9604f91ea99b296dce11acb1d8a0a6d36d927/unified/davebench-model.ts#L98) on the four local runs. These are local ranks among these four builds only.

Siren took 8.5% less time than Pele on SVG. It took 1.99 times as long as Ondine and 1.57 times as long as Bezel. All four PNG results share first rank under the overlap rule. Bezel had the lowest PNG median. Siren’s SVG median fell from [984.8 ms in the previous campaign](https://github.com/adewale/siren/blob/26cbe31/docs/TRIDENT.md#davebench) to 799.2 ms, a drop of 18.8%. This is a comparison across campaigns. The [controlled browser experiment](BENCHMARKS.md) measures both builds together.

All engines used persistent browser APIs and the same Trident PNG conversion. Timings include failed calls and exclude initialization, 30 warm-up calls and output checks. The input order and shorter warm-up help explain why the result differs from the 522 repeated examples. Completion measures whether an output was returned and met the format checks. Drawing Correctness and structural observations supply separate evidence about content.

[Four-engine data and ranks](data/performance/trident-ports.json) · [Pele and Siren paired times](data/performance/trident-time.json) · [Port revisions and checksums](data/performance/port-provenance.json)

## Structure and geometry

The [paired report](data/performance/drawing.json) verifies all 252 retained SVG files and matches sources by case ID and digest. Of 126 pairs, 122 were byte-identical. Both engines retain their native browser text measurement.

| Check | Pass | Fail | Unassessed | Inapplicable |
| --- | ---: | ---: | ---: | ---: |
| Siren topology | 75 | 1 | 39 | 12 |
| Pele topology | 72 | 2 | 41 | 12 |
| Siren layout | 91 | 1 | 34 | 1 |
| Pele layout | 89 | 1 | 36 | 1 |

Three drawings explain the different verdicts. One is a timeout in the benchmark itself.

* The retry drawing changed from unassessed to passed for both topology and layout. The dedicated [loop test](../tests/loop-clearance.mjs) checks label ownership, markers and clearance against path segments.
* Both renderers received full label credit on `drawing:e54c4b6195e240be`. The source needs three arrowheads. Pele missed the return arrow on the dotted edge. Siren drew it and passed topology.
* On `drawing:cd771fca2659a460` the same SVG passed for Siren and timed out for Pele after eight seconds. A [separate 60-second replay](data/performance/observer-replay.json) passed for both on the original files. We kept the default scores above. This difference gives no evidence of better drawing quality.

Trident’s [separate geometry measurements](data/performance/trident-layout.json) agree on every jointly assessed value for 13 metrics. Their coverage varies from five drawings for label–marker overlap to 67 for node overlap. The retry diagram falls outside the paired label-overlap sample. A zero count in that sample cannot establish that every diagram is legible.

## Mermaid Fidelity

The stock Trident registry knows the earlier Siren archive. It marked **all 7,344 qualified callbacks unassessed** for this new build. We preserved the [original verdict and archive identity](data/performance/trident-archive.json). The following table comes from a **separate local review**. It is not a published Trident score.

Both candidates ran all 352 original test files again using the same verified Mermaid 12.3.0 control. We checked the packaged module against [7,915 public parser outcomes](../tests/models.mjs) and confirmed the readers still apply to all 33 model families. The [local entry](../evaluation/ports/trident-model-review.patch) adds only this exact archive and source revision. Trident’s own offline scorer ran on a copy. [Evidence checks](../evaluation/trident-archive.mjs) required identical candidate receipts, Vitest results, calls, rejections, control, scoring definition and all Pele outcomes. The original checkout was restored.

| Scored subset | Passed | Failed | Unsupported | Trident blocked | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| Pele 1.13 | 3,392 | 94 | 243 | 1,115 | 4,844 |
| Siren 7446825, local review | 3,392 | 94 | 243 | 1,115 | 4,844 |

Across [7,364 paired callback rows](data/performance/trident-fidelity.json), there were zero differences in status, calls, rejections or failure text before stack frames. Full traces differed in 17 rows. The population includes 18 upstream skips, two unqualified controls and 2,500 inventory rows outside the scored subset. Agreement includes shared failures. This suite exercises model behavior and differs from the separate Mermaid 13 drawing fixtures.

## Three improvements for Trident

1. The structure observer exceeded its eight-second budget for both renderers on `drawing:dbc553f665d05c10`, a 100-node graph with 195 edges. The two SVGs were identical. Even the 60-second replay timed out for both. A report should separate timeouts from unsupported checks and identify the slow stage. The [Siren summary](../evaluation/trident-drawing.mjs) now carries the case, stage, budget and elapsed time.
2. Include the retry and dotted-arrow fixtures in clearance and marker checks even when label extraction is uncertain. Keep the source-based obligations independent of whether a renderer emitted a label or marker. A missing mark should still be counted.
3. Record the original Trident source root with the run and use its verified identity for offline error attribution. [The classifier](https://github.com/adewale/trident/blob/48e9604f91ea99b296dce11acb1d8a0a6d36d927/unified/mermaid-fidelity.ts#L78-L87) checks the first stack frame against the **current** checkout path. Rescoring exactly the same files from another path changed a missing `style` adapter field to a renderer failure on a collapsed-subgraph test, taking both failure counts from 94 to 95. Our Pele control caught this. [Reproduction](../evaluation/README.md#local-review-of-the-siren-archive)

The existing [Siren integration](https://github.com/adewale/trident/pull/109) was used throughout. No scoring or adapter changes were submitted to Trident.
