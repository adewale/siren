# Rendering after the npm preview

[Default build](https://github.com/adewale/siren/tree/5490ed08b4678e5d988b6ef606e0f1c7b76eeb08) · [Full-link trial](https://github.com/adewale/siren/tree/b3a34a2b0db3c8b074b71f1ea8b527725a7decf9) · [Previous preview](PREVIEW.md) · [Measurements](data/performance/boost) · [Original budgets](PERFORMANCE.md#eight-original-budgets)

**First draws improved. Overall SVG throughput was inconclusive.** The [final default](#correctness-and-trident) preserves every reviewed outcome. Smaller builds trade speed for space. The original 4.3% slowdown changed direction between controlled runs. We isolated a separate slowdown from full linking and removed it from the default build.

## Investigating 4.3% slower SVG

The two original Trident runs used the same generated parser and the same Blood binary. The JavaScript changes touched CLI behavior, mounting and SVG filtering. Trident calls the public render function with default options. It does not run the CLI or mount a diagram.

| Browser SVG | Three trials in milliseconds | Median |
| --- | --- | ---: |
| Before preview | 973.4, 583.8, 641.3 | 641.3 |
| Preview | 703.2, 640.1, 668.8 | 668.8 |

The change in medians was 27.5 ms. [Counting the actual calls](data/performance/boost/projection.json) showed that only 12 drawings entered SVG filtering. All 12 had anchors and took the general branch. The shortcut ran zero times. A positive control with links disabled took it once. The [earlier filter benchmark](data/performance/preview/project-svg.json) measures a different workload.

A [three-way comparison](data/performance/boost/incident.json) used the older module, that module with only the SVG policy change and the preview. Across 12 rounds, their medians were 837.2, 850.8 and 851.3 ms. All 1,342 SVG or error records matched. The two newer builds won five and three pairs respectively against the older build. The observed variation warranted a separate comparison with a duplicate control.

In the [follow-up](data/performance/boost/browser.json), the older module ran in two positions as a control. It had medians of 757.2 and 726.5 ms. Its duplicate won eight of 16 pairs and the preview won nine. The earlier 4.3% change is within the variation we observed, and its direction reversed between campaigns. We cannot attribute the historical change to the shortcut.

The first integrated build with full link-time optimization had a median of 839.3 ms. Against the preview it won only three of 16 pairs and took 11.6% longer at the median of the paired ratios. This diagnostic renders in fresh pages and retains SVGs for verification. It reveals a performance risk even though the official Trident SVG medians below are close. Every arm returned the same digest on all trials.

To isolate that risk, a [link-only comparison](data/performance/boost/linking.json) used identical JavaScript and changed just Blood’s link mode. With thin linking the median was 762.3 ms. With full linking it was 876.1 ms and the paired ratio was 1.156. Full linking lost ten of twelve pairs. **The default uses thin linking.** The smaller all-family build is available separately. This later regression has a reproducible cause. Both original builds predate it.

In the [final direct comparison](data/performance/boost/default/browser.json), the preview and default each won six of twelve pairs. Their medians were 765.85 and 757.20 ms respectively. The paired median ratio was 0.995. We saw no clear difference in overall SVG throughput. The same inputs, warmups, clock and browser version produced the identical combined SVG and diagnostic digest in every study.

## Five changes and their tradeoffs

### Loading the parser

[Generate the registry](../tools/model-binding.mjs) with eager provider metadata and a synchronous initializer for each grammar. Detecting a type no longer initializes every parser. The build reads type, configuration section, math and comment behavior from the pinned TypeScript and fails on unknown fields. The build bundles all providers locally. No extra request or runtime dependency is needed.

For each link mode, [32 fresh-process pairs](data/performance/boost/default/startup.json) alternate which build goes first and verify the first agentflow drawing against a pinned digest. Times exclude process creation. Import and first drawing have independent medians, so they need not sum to the median total. Each campaign remeasures the preview. Compare within a row.

| Entry | Import before → after | First render after import | Total before → after | Faster totals |
| --- | ---: | ---: | ---: | ---: |
| Embedded, default | 35.00 → 25.26 ms | 43.51 → 44.53 ms | 79.63 → 68.59 ms | 27/32 |
| Node, default | 22.53 → 18.08 ms | 37.74 → 40.31 ms | 60.07 → 58.95 ms | 23/32 |
| Embedded, full link | 30.42 → 23.13 ms | 39.85 → 46.22 ms | 71.53 → 69.89 ms | 15/32 |
| Node, full link | 22.30 → 16.95 ms | 37.06 → 42.78 ms | 58.07 → 61.03 ms | 10/32 |

**The default** cut the paired median time through first draw by 10.1% for the embedded entry and 8.4% for Node. Its import was faster in 31 and 28 pairs respectively. It still missed the 49.3 ms portable first-draw target.

The [full-link trial](data/performance/boost/startup.json) improved imports in 30 and 29 pairs, but deferred work and the binary change consumed that gain. Its paired median total ratios were 1.010 and 1.041. Import time alone overstates the benefit for a CLI.

### Portable bytes

Full link-time optimization reduces WebAssembly code and data. Local variable minification also covers the registry. Delaying the parsers costs some JavaScript. The separate browser and Node entry points need the accompanying binary. The single-file index includes the compressed binary.

| Artifact | Preview bytes | Default bytes | Preview gzip-9 | Default gzip-9 |
| --- | ---: | ---: | ---: | ---: |
| Embedded index | 1,467,856 | 1,478,197 | 953,583 | 957,329 |
| Node entry | 377,449 | 388,370 | 132,979 | 137,185 |
| WebAssembly | 2,409,404 | 2,408,604 | 954,215 | 954,301 |

The [default portable transfer](data/performance/boost/default/startup.json) grew by 3,746 bytes, or 0.39%. The local npm archive went from 2,219,926 to 2,231,769 bytes. Use `npm run build:web:small` to produce `dist/small/index.js` with all 33 families. It is 1,467,785 bytes raw and 949,311 bytes gzip, saving 8,018 compressed bytes against the default or 4,272 against the preview. Both are well above 267 KiB. The small and speed variants each matched the default for all 7,915 pinned outcomes and all 522 customized draws in [the variant comparison](../tests/speed.mjs).

### Avoiding a second model

Simple timelines, journeys, contiguous packet fields and more flat sequences can skip JavaScript model construction on a source draw. Blood still parses and validates the source. Full models, plugins, adjusted limits and ambiguous statements keep the public parser. Flowcharts and pies retain their earlier paths.

The [coverage scan](data/performance/boost/default/coverage.json) inspected 19,915 source occurrences including 12,000 seeded edits. Of 382 eligible occurrences in the four families, 378 were new, covering 312 distinct strings. Both versions parsed these examples and returned equal render results or diagnostics. These counts describe eligibility. Repeated draws can already hit the cache. The [property tests](../tests/public-source.mjs) also cover command boundaries, reserved actors, packet gaps and clock callbacks.

### Native working set

Sequence, state, class and ER diagrams write layers directly into the root SVG buffer. On the [247-document workload](data/performance/boost/native.json) cumulative heap allocation fell from 7,974,369 to 7,663,921 bytes. On all 522 documents it fell from 24,156,751 to 23,838,919. Every output matched.

| Native worker, 247 documents | Median ms | Peak KiB |
| --- | ---: | ---: |
| Preview release | 8.38 | 3,680 |
| Current release | 8.41 | 3,812 |
| Preview, optimized for size | 8.95 | 3,582 |
| Current, optimized for size | 9.23 | 3,304 |

Fewer bytes allocated over a batch did not lower the default peak. Much of the working set is executable code. The size build cut the current measured peak by 13.3% and took 9.7% longer. Use `npm run build:small` to apply the same compiler settings to the native CLI. The benchmarks use the persistent worker. Both builds still exceed 2.5 MiB.

### Browser text measurement

[Canvas width replay](data/performance/boost/width-replay.json) isolates the change to the host binding. It replays 15,171 width requests from Trident, including 14,588 short ASCII labels. Siren reuses the active font lookup and reads short ASCII directly from the current memory view. [Controls](../tests/width-run.mjs) cover fonts, eviction, UTF-8, buffer replacement, callbacks and reentry.

With cached widths, the median fell from 9.90 to 5.67 ms and the candidate won all 12 pairs. With an empty cache, it won six pairs with a median ratio of 0.993. Only the warm result is convincing. Both builds produced identical public results and widths. This component accounts for a small part of the full browser run.

## Correctness and Trident

The [43-suite replay](data/performance/boost/default/replay.json) matched all prior observation digests. All 113,532 acceptance decisions agreed with Pele, with 46,728 joint rejections. Of the 66,804 drawings, 65,548 were exact and 1,256 differed across 232 distinct inputs. [Strict compatibility](verification.md#what-makes-strict-comparison-fail) is still below 100%. The separate option comparison kept its 50 known differences. All 641 native tests passed. The 50 bounded state models explored 43,036 states and reproduced every negative control.

The [installed archive](data/performance/boost/default/access-compatibility.json) passed on Linux with Node 22.23.4, Node 24.19.0 and Bun 1.4.2. The Node 24 and Bun checks compared 7,915 inputs through both public entries. All 7,146 accepted outputs matched, as did all 769 rejection decisions. One invalid JSON message differed between runtimes, including in the original Pele implementation.

[Trident Drawing Correctness](data/performance/boost/default/drawing.json) assessed 127 drawings, with 126 correct. ZenUML remains unsupported. The complete outputs array and ordered case verdicts matched the prior preview, including every successful SVG hash. This is a separate test from exact compatibility with Pele.

Trident DaveBench measured [the default](data/performance/boost/default/trident-time.json) and [the full-link trial](data/performance/boost/trident-time.json) with the same Chromium settings, persistent public API and 1,342 inputs. Each of the twelve runs finished 1,306. All 36 failures matched the prior run with no timeouts or invalid XML. PNG includes Trident’s browser conversion.

| Operation | Previous median | New trials | New median | Change |
| --- | ---: | --- | ---: | ---: |
| Default SVG | 668.8 ms | 772.7, 664.7, 771.1 ms | 771.1 ms | +15.3% |
| Default PNG | 10.130 s | 11.427, 11.979, 10.809 s | 11.427 s | +12.8% |
| Full link SVG | 668.8 ms | 789.2, 660.4, 664.3 ms | 664.3 ms | −0.7% |
| Full link PNG | 10.130 s | 10.260, 10.083, 11.024 s | 10.260 s | +1.3% |

Both versions miss the original budgets of 402 ms for SVG and 10.06 s for PNG. The standalone Trident runs took place at different times. The table records the differences observed and cannot by itself isolate their cause.

As a control, [rerunning the unchanged preview](data/performance/boost/default/preview-rerun.json) immediately after the final package yielded 839.5, 737.2 and 714.4 ms for SVG, and 12.002, 10.886 and 13.466 s for PNG. All inputs, decisions and failures matched. The default was **4.6% slower for SVG and 4.8% faster for PNG** against those fresh medians. Even the unchanged preview shifted by 10.2% for SVG and 18.5% for PNG relative to its own archive. The ranges overlap for both formats and the paired browser check was evenly split. A repeatable overall speedup remains unproven.

## Reproduce

Build the [previous preview](https://github.com/adewale/siren/tree/83dadf9edf4058dcd8a0338658d0fb6674742ff9) and the [earlier browser version](https://github.com/adewale/siren/tree/c6e16ac411917cc78f51a5e135014ab6ee1c5b56) separately with the same toolchain. Set `OLD` and `EARLY` to the respective absolute paths of their `dist` directories. The controlled browser run deliberately supplies the older version twice.

```sh
npm test
bash tools/test-archive.sh
node evaluation/guard-coverage.mjs "$OLD/index.js"
node evaluation/projection-coverage.mjs "$OLD/index.js"
node evaluation/paired-startup.mjs dist/startup.json "$OLD"
npm run build:web:small
node tests/speed.mjs --small
node evaluation/paired-svg.mjs dist/paired.json "$EARLY/index.js" "$OLD/index.js" "$EARLY/index.js" dist/small/index.js
node evaluation/paired-svg.mjs dist/linking.json dist/index.js dist/small/index.js
node evaluation/paired-svg.mjs dist/default.json "$OLD/index.js" dist/index.js
python3 -B evaluation/native-boost.py --check
npm run test:reports
```

Run each timing study alone. The [width replay](../evaluation/width-replay.mjs) compares the preview with that same build containing only the browser binding change from `bfd3555`. Use [the Trident adapter](TRIDENT.md) with the verified tarball for independent timing. The [saved report checks](../evaluation/check-boost.mjs) verify artifact identities, matched verdicts, sample counts and medians.
