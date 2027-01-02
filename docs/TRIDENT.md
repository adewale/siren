# What Trident found on 0711abf

See [the latest Trident results](OPTIMISATIONS.md#correctness-and-trident) for the post-preview build and [the earlier comparison](PERFORMANCE.md#trident) for other implementations.

We ran [Siren 0711abf](https://github.com/adewale/siren/tree/0711abfa2145df35a96c5cb02c936ec080789085) locally in Chromium 154. [Trident PR 109](https://github.com/adewale/trident/pull/109) supplied the adapters and observers. The [drawing and timing commands](../evaluation/README.md#independent-trident-observations) used the same packed Siren module. Its SHA-256 is `3daa1fc7d0d327b1a44ac404a43763d8f323eda2a9e3e654573ffa1d6bdce7a8`. We used the [reviewed archive binding](https://github.com/adewale/trident/blob/2e0df3ef766f06a89a5445261f6981f31126c92a/unified/mermaid-fidelity/views/reviewed-versions.mjs#L24-L39) for Mermaid Fidelity.

We retained the other engines’ [previous local observations](https://github.com/adewale/siren/blob/0711abf/docs/TRIDENT.md). The pairing scripts check the input cases, policies and environments. The sessions ran at different times. Treat differences in timing or observer deadlines cautiously. These are local results. They do not change a Trident leaderboard.

## Drawing Correctness

All four engines drew 126 of 127 cases. The remaining input uses ZenUML. None of these versions supports it. Each correct verdict means the observer found the expected visible labels and no disqualifying syntax leakage. Unknown is a separate outcome.

| Engine | Correct | Incorrect | Unknown | Render failed |
| --- | ---: | ---: | ---: | ---: |
| Siren | 125 | 0 | 1 | 1 |
| Pele 1.13.0 | 125 | 0 | 1 | 1 |
| Bezel 0.2.26 | 125 | 0 | 1 | 1 |
| Ondine 0.0.3 | 124 | 0 | 2 | 1 |

Siren separated the [eight retry labels](PORTS.md#visual-review). All three peers received an unknown verdict there. Ondine's other unknown was `drawing:2295dae5ca33addf`. The [twelve-engine SVG study](PORTS.md) uses headless measurement. These scores use Trident's browser adapters.

Siren’s first run shared the machine with other checks. The label observer reached its 8,000 ms deadline on `drawing:dbc553f665d05c10` after 8,076 ms. All 126 retained SVGs matched the previous Siren run byte for byte. The previous run assessed this exact SVG as correct. A separate [60-second replay](data/performance/trident-label-replay.json) found all 100 labels. The original verdict stays unknown.

We repeated Drawing Correctness and structure sequentially on a quiet host, with the same package and the original eight-second observer deadlines. The [second capture](data/performance/trident-quiet-drawing.json) had **126 correct, zero unknown and one render failure**. The 126 SVGs were byte-identical across both captures. Drawing collection took 268.0 s on the shared host and 46.7 s on the quiet host. Structure observation took 402.3 s and 90.8 s respectively. Those windows include the observers' own work. Use DaveBench for rendering times.

## DaveBench

Each engine completed **1,306 of 1,342** occurrences in all three runs for both SVG and PNG. The 36 failures were the same in all 24 runs. Four are malformed or unsupported inputs rejected by the reference. The other 32 come from `docs/syntax/zenuml.md`. The reference accepted 1,338 examples. Every completed SVG passed strict XML validation.

| Engine | SVG median (range), ms | Rank | PNG median (range), s | Rank |
| --- | ---: | ---: | ---: | ---: |
| Ondine | 402.2 (393.0–416.9) | 1 | 10.22 (9.65–12.25) | 1 |
| Bezel | 508.5 (505.8–547.2) | 2 | 10.06 (9.89–10.10) | 1 |
| Siren | 765.2 (709.6–783.7) | 3 | 11.06 (10.94–11.43) | 1 |
| Pele | 873.1 (860.9–910.9) | 4 | 11.05 (10.81–11.82) | 1 |

Trident ranks by minimum completion count, then by median time when the three-run ranges separate. Overlapping adjacent ranges share a rank. The [comparison](../evaluation/trident-ports.mjs) checks identical sources, environments and observer versions, retains failures by case and uses [Trident's own ranking function](https://github.com/adewale/trident/blob/48e9604f91ea99b296dce11acb1d8a0a6d36d927/unified/davebench-model.ts#L98) on the four local runs. These are local ranks among these four builds only.

We ran DaveBench after the quiet capture. Siren's median SVG time was 12.4% lower than Pele's recorded median, 1.90 times Ondine's and 1.50 times Bezel's. The previous Siren median was 799.2 ms. The two Siren ranges overlap. These separate campaigns cannot establish the effect of a particular code change. The four PNG results tie under Trident’s overlap rule. Bezel had the lowest median.

All engines used persistent browser APIs and the same Trident PNG conversion. Timings include failed calls and exclude initialization, 30 warm-up calls and output checks. The input order and shorter warm-up help explain why the result differs from the [522 repeated examples](BENCHMARKS.md). Completion measures whether an output was returned and met the format checks. Drawing Correctness and structural observations supply separate evidence about content.

[Four-engine data and ranks](data/performance/trident-ports.json) · [Pele and Siren paired times](data/performance/trident-time.json) · [Prior peer revisions and checksums](data/performance/port-provenance.json)

## Structure and geometry

The [paired report](data/performance/drawing.json) verifies all 252 retained SVG files and matches sources by case ID and digest. Of 126 pairs, 122 were byte-identical. Both engines retain their native browser text measurement.

| Check | Pass | Fail | Unassessed | Inapplicable |
| --- | ---: | ---: | ---: | ---: |
| Siren topology, first run | 72 | 1 | 42 | 12 |
| Siren topology, quiet run | 75 | 1 | 39 | 12 |
| Pele topology | 72 | 2 | 41 | 12 |
| Siren layout, first run | 88 | 1 | 37 | 1 |
| Siren layout, quiet run | 91 | 1 | 34 | 1 |
| Pele layout | 89 | 1 | 36 | 1 |

The all-case failures include the missing ZenUML drawing. Two differences remained visible in the artwork.

* Siren passed topology and layout on the retry drawing. Pele was unassessed. The [loop test](../tests/loop-clearance.mjs) checks label ownership, markers and clearance against path segments.
* Both renderers received full label credit on `drawing:e54c4b6195e240be`. The source needs three arrowheads. Pele missed the return arrow on the dotted edge. Siren drew it and passed topology.

The first run had four structural observation deadlines and one quantitative geometry deadline. Only `drawing:dbc553f665d05c10` still timed out on the quiet run, after 8,004 ms. We [replayed two previously identified cases](data/performance/observer-replay.json) with a 60-second structure budget. Both renderers passed `drawing:cd771fca2659a460`. Neither finished the structure check on `drawing:dbc553f665d05c10`. Its successful label replay answers a different question.

Trident’s [separate geometry measurements](data/performance/trident-layout.json) agree on every jointly assessed value for 13 metrics. Their coverage varies from five drawings for label–marker overlap to 67 for node overlap. The retry diagram falls outside the paired label-overlap sample. A zero count in that sample cannot establish that every diagram is legible.

## Visible routes and markers

Trident’s [supplemental observer](https://github.com/adewale/trident/blob/2c2e84e/fidelity/drawing/visible-ink.ts) compares a rasterized SVG with copies where one route or arrowhead is hidden. It checks for changed pixels and intersections with unrelated node boxes. An intact drawing and three controls with obscured, clipped and reversed arrows qualified the observer. These checks carry no ranking weight.

| Initial capture | Fully observed | Missing content | Unassessed | Observer timeout | No drawing |
| --- | ---: | ---: | ---: | ---: | ---: |
| Siren | 64 | 0 | 58 | 4 | 1 |
| Pele | 63 | 1 | 59 | 3 | 1 |

The [paired visibility report](data/performance/trident-visibility.json) has 62 fully observed pairs. It flags the missing Pele arrow independently of label credit. The additional Siren timeout was on `drawing:4e4550d086c4e288`. We did not repeat visibility on the quiet host.

The observer found visible pixels for 195 Siren strokes and 195 arrowheads, including partial observations. It could not qualify 23 other arrowheads. It reported no marker pixels recovered by removing clipping and no unrelated-node intersections in the measured sample. Large drawings, unresolved endpoints and ambiguous marker shapes limit coverage.

## Mermaid Fidelity

The [archive review](https://github.com/adewale/trident/blob/2e0df3ef766f06a89a5445261f6981f31126c92a/unified/mermaid-fidelity/views/reviewed-versions.mjs#L24-L39) pairs the exact source revision with tarball SHA-256 `ad3ac55594df2f34fb828465f27a8a461e5c170aa1832e9d7fbbd6e460f3485d`. The archived entry point matched the tested file. [Model tests](../tests/models.mjs) matched all 7,915 public parser outcomes against Pele 1.13.0 across 33 families. This checks field names, values, ordered maps and sets, shared references and parser errors. The [previous local review](data/performance/trident-archive.json) applies only to Siren 7446825.

We ran the 352 original test files on this archive using the same verified Mermaid 12.3.0 control and compared them with the retained Pele outcomes. The [paired report](data/performance/trident-fidelity.json) records both module digests, raw result hashes and per-package job receipts. The scored subset includes shared failures.

| Scored subset | Passed | Failed | Unsupported | Trident blocked | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| Pele 1.13 | 3,392 | 94 | 243 | 1,115 | 4,844 |
| Siren 0711abf | 3,392 | 94 | 243 | 1,115 | 4,844 |

Across all 7,364 paired callback rows, there were zero differences in status, calls, rejections or failure text before stack frames. Full traces differed in 17 rows. The population includes 18 upstream skips, two unqualified controls and 2,500 inventory rows outside the scored subset. This suite exercises model behavior separately from the Mermaid 13 drawing fixtures.

## Reproducing the checks

Use a fresh Siren build at the measured revision, with the pinned Pele checkout. Run `node tests/models.mjs`, pack with `npm pack --ignore-scripts` and compare the archived `package/dist/index.js` with the tested file. Follow the [Trident setup](../evaluation/ports/README.md) using the Trident revision linked above. A new archive needs its own model review, even when the version string is unchanged. [Trident's selection script](https://github.com/adewale/trident/blob/2e0df3ef766f06a89a5445261f6981f31126c92a/scripts/prepare-siren.ts) records the tarball and source revision separately.

Set `P` and `S` to the absolute Pele and Siren output directories, and `T` to the Trident checkout. After the [drawing, structure, geometry and timing runs](../evaluation/README.md#independent-trident-observations), collect the supplemental observations and pair the results in Siren. Use a fresh output directory for each observer.

```sh
for run in "$P" "$S"; do
  (cd "$T" && bun commands.ts drawing:visibility --run "$run/draw" --out "$run/visibility")
done
node evaluation/trident-drawing.mjs "$P/draw" "$P/structure" "$S/draw" "$S/structure"
node evaluation/trident-visibility.mjs "$P/draw" "$P/visibility" "$S/draw" "$S/visibility"
node evaluation/trident-pairs.mjs layout "$P/layout" "$S/layout"
node evaluation/trident-pairs.mjs time "$P/time" "$S/time"
```

To compare consecutive Siren captures, append the previous draw and structure directories to the `trident-drawing.mjs` arguments. Use a clean output directory for each report. We compared the first run with 7446825 and the quiet run with the first.

For a label timeout, run `bun evaluation/trident-label-replay.mjs "$T" "$S/draw"`. For structure deadlines, [replay the affected IDs](../evaluation/README.md#structure-timeouts). The two selected cases here used `node evaluation/observer-replay.mjs "$P" "$S" drawing:cd771fca2659a460 drawing:dbc553f665d05c10`. Other timeouts appear under `unreplayed`.

Use Trident’s `mermaid:fidelity` command with the two prepared packages and one verified control. While the original prepared paths remain available, run `node evaluation/trident-fidelity.mjs "$P/fidelity" "$S/fidelity" --receipts` to check both entry points, the Siren archive, control identity and per-callback results.
