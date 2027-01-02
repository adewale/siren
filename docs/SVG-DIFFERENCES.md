# Why 101 Mermaid inputs produce different SVGs

Siren and Pele 1.13.0 drew the same **4,447 distinct sources** in the four [benchmark suites](PORTS.md). Of those, 4,346 SVGs matched byte for byte. The **101** counts distinct input texts. Several texts produce the same drawing, leaving 82 distinct pairs of SVGs, 68 distinct Pele outputs and 82 Siren outputs among the differences.

For **43 inputs** we reproduced a concrete drawing problem in Pele and checked the corresponding correction in Siren. The other **58** reflect differences in measurement, paint or layout. We found no new Siren defect in the properties checked here. All 101 remain differences under strict comparison.

[Inspect all 101 inputs](data/svg-differences.json) by source hash, fixture ID, affected fields, both SVG hashes and cause.

## Counting the same input once

| Node source suite | Inputs | Both rejected | Both drew | Exact SVG | Changed SVG |
| --- | ---: | ---: | ---: | ---: | ---: |
| Pele documentation | 522 | 0 | 522 | 519 | 3 |
| Trident documentation | 1,342 | 36 | 1,306 | 1,290 | 16 |
| Trident Drawing Correctness | 127 | 1 | 126 | 117 | 9 |
| Mermaid 13 | 3,799 | 119 | 3,680 | 3,596 | 84 |
| **All occurrences** | **5,790** | **156** | **5,634** | **5,522** | **112** |
| **Distinct sources** | **4,585** | **138** | **4,447** | **4,346** | **101** |

Repeated inputs account for 11 of the 112 mismatches. Of the 101 remaining, 27 change the outer dimensions. A size check alone misses the other 74. The [full replay](verification.md#pinned-replay) also includes other interfaces, additional inputs and generated edits, so its totals answer a different question.

## Where the differences come from

Four families account for **80** inputs. The Chromium column compares both engines using browser text measurement on the same sources.

| Family | Node differences | Also differ in Chromium | Explanation |
| --- | ---: | ---: | --- |
| Flowchart | 33 | 28 | 18 endpoint corrections, 3 label repairs, 1 arrow, 1 strikethrough, 5 spacing or routing changes and 5 emoji cases |
| Gantt | 27 | 27 | Theme colors and overrides |
| Architecture | 10 | 9 | 7 service detours, 2 junction detours and 1 emoji case |
| Sankey | 10 | 10 | Ribbon endpoints |
| Other families | 21 | 1 | 20 emoji cases and 1 Kanban strikethrough |
| **Total** | **101** | **75** | |

The 21 comprise ER (7), tree view (6), Kanban (2), mind map (2), class, Cynefin, pie and state (1 each).

### Corrections with a failing Pele control

| Inputs | Evidence from the emitted drawings | Representative ID |
| ---: | --- | --- |
| 13 | On 21 direct group/member links, at least one endpoint missed its rectangle boundary in Pele. Siren anchors both ends within 0.02 px. | `drawing:64788fe4b88b1f1f` |
| 5 | All 18 [lightning terminals](../tests/bolt-geometry.mjs) missed the painted polygon by over 5 px. Siren’s largest error is under 0.01 px. | `flowchart/baseline/shapes/bolt.mmd` |
| 3 | [Self-loop label boxes](../tests/loop-clearance.mjs) overlapped in 25, 7 and 3 pairs respectively on the eight-, six- and three-label examples. None overlap in Siren. | `drawing:90e78c1ed707e7e4` |
| 1 | The dotted `Top <-.- Bot` gains its upward arrowhead. Removing the reverse mark from the input recovers Pele’s SVG. | `drawing:e54c4b6195e240be` |
| 2 | Flowchart and Kanban draw requested strikethroughs. Removing the strike tags recovers Pele’s original bytes. | `kanban/nightly-check/plain-vs-markdown.mmd` |
| 9 | [Path samples](../tests/geometry-checks.mjs) cross unrelated service areas or junction circles in Pele. Siren’s detours clear the tested obstacles. | `architecture/nightly-check/layout-detour-neighbour-blocked.mmd` |
| 10 | [Cubic ends](../tests/bands.mjs) violate bar bounds, separation or minimum thickness. Siren passes all three checks and retains the bar and link identities. Some overshoots are only 0.01 px. | `docs/syntax/sankey.md:95` |

### Measurement, paint and layout choices

- **26 emoji cases.** These all match in Chromium. In Node, substituting Pele’s advances only on strings containing pictographs, flags or keycaps restores every full SVG. Siren [reserves 1.29 em](../src/text/measurer.blood) per emoji cluster for fallback fonts. Try `flowchart/nightly-check/emoji-sequences.mmd`.
- **27 Gantt cases.** Disabling only the theme and theme-variable keys restores the same SVG in both engines. The original outputs match after removing only paint differences. Siren [approximates named palettes](UPSTREAM-ISSUES.md). This test establishes the cause, without judging color fidelity. Try `gantt/baseline/config/theme-variables.mmd`.
- **4 nested flowcharts.** Crediting existing space inside frames cuts 20–60 px from total height at the same width. Every direct child still fits. See `flowchart/baseline/subgraphs/nested.mmd`.
- **1 retry loop.** In `grid/nightly-check/34-labelled-self-loop-near-neighbours.mmd` both drawings clear the caption. Siren reserves a taller loop lane. The [negative control](../tests/geometry-checks.mjs) detects a deliberately introduced crossing.

## Reproduce

From a [configured checkout](USAGE.md#verify), run the following in order. If the current build already has a complete replay, only the second command is needed.

```sh
npm test
TZ=UTC node evaluation/svg-differences.mjs > dist/svg-differences.json
```

The [verifier](../evaluation/svg-differences.mjs) checks the build, eight Node and Chromium trace fingerprints and input identities. It redraws each differing source in Node at a fixed clock, verifies both SVG hashes before applying controls and lists every occurrence ID in the output. The geometry checks target specific faults. They cannot establish that every path, label or theme is correct at every scale.
