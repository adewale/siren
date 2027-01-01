# Siren 16bd565 on Blood 0.0.30

This is the archived campaign. See the [latest results](PERFORMANCE.md).

[Measured renderer, 16bd565](https://github.com/adewale/siren/tree/16bd565343064c7f134cd69a70dd234103a292dd) · [Measured samples](data/performance/current) · [Original 25-renderer comparison](../README.md#headless-rendering) · [Blood’s Mermaid package](BLOOD-MERMAID.md) · [Release assessment](PREVIEW.md)

**None of the eight original targets passed.** On this host, Siren beat Pele on repeated Node rendering and browser SVG export. Ondine won the browser SVG test and beat portable Siren across all 33 families in Node. Siren’s Linux binding won that Node comparison. All four shared Trident’s PNG rank. Use the [entry-point guide](ACCESS.md) to choose a build.

## Why eight goals were missed

The plan tracked whether we ran each experiment and recorded a decision. It never required the numbers to pass. Even the completion check ignored the later follow-up rows. We optimized individual components, then treated a finished checklist as progress against eight different end-to-end budgets. For example, a smaller parse-only import saves nothing on an application that imports the renderer. The [plan checker](../tools/plan.mjs) now follows the dependencies of the additional tasks and checks the [measured outcomes](../evaluation/status.mjs) separately. A completed experiment can still miss its goal. Run `node evaluation/status.mjs --require-targets` to require every published threshold. It exits 1 on this campaign.

These are the [original thresholds](../PLAN.md), tested without relaxing them or substituting the addon for portable Siren. The historical column is from the [original campaign](RELEASE.md#measured-goals). The paired reruns below control for host variation. A before-and-after difference across dates alone cannot isolate the effect of a change.

<!-- outcome -->
| Operation | Goal | 0711abf then | 16bd565 now | Result |
| --- | ---: | ---: | ---: | ---: |
| Node first draw, ms | < 49.3 | 76.57 | 77.64 | Missed |
| Node portable, 522, ms | < 48.3 | 79.95 | 82.04 | Missed |
| Trident SVG, ms | < 402 | 765.20 | 754.10 | Missed |
| Trident PNG, s | < 10.06 | 11.06 | 10.78 | Missed |
| Portable gzip-9, KiB | ≤ 267 | 931.28 | 931.66 | Missed |
| Node peak RSS, 247, MiB | < 82.2 | 83.08 | 83.56 | Missed |
| Native, 247, ms | < 8.94 | 9.96 | 9.60 | Missed |
| Native peak RSS, MiB | < 2.5 | 3.62 | 3.70 | Missed |
<!-- /outcome -->

| Cost | Evidence and response |
| --- | --- |
| First draw and transfer | The embedded module loads the public model grammar, decoder and all-family renderer. The compiled renderer alone exceeds the target after compression. Compact shared bindings and direct decoding reduce overhead. The external Node entry avoids unpacking the embedded payload. Count the external WASM file as well. |
| Repeated rendering | Much of the warm sample ran inside WASM. We removed repeated lowercasing and metadata copies, shared packed edge indices, selected layout medians in linear time and streamed palette styles. See [allocation counts](../evaluation/blood-allocations.json). |
| Trident SVG | A new input usually goes through a public JS grammar as well as Blood. [Bypassing the grammar](HOST-TRIALS.md#grammar-authority) changed 2,853 diagnostics and accepted two invalid diagrams. Ondine’s Rust path reuses an arena. Even the earlier raw Blood experiment lagged. Preview reuse only helps adjacent repeats. |
| Trident PNG | The timer includes browser conversion of the returned SVG. Layout speedups affect only one part. Check the three ranges and Trident’s overlap rule before claiming a lead. |
| Peak memory | RSS includes loaded code, the host, linear memory and buffers that stay resident after a call. The peak during process startup can dominate. Bytes allocated during a batch measure a different cost. |
| Native throughput | The comparison mixes short chart renderings with substantial flowchart work. Reducing the number of allocations helps a targeted chain more than it helps every diagram. The compiler trials below compare the same workload, including an identical executable as a noise control. |

## Node and native

For 247 drawings Siren had the fastest portable median in this panel. Its 37.95 ms beat Ondine’s 39.18 ms in the aggregate, but **each won four of eight rounds**. Siren beat Pele in seven rounds. The old and new Siren builds also split the rounds four apiece. These samples support a lower median and a memory advantage over the three peers. They do not establish a repeatable speed lead over Ondine. Compared with the prior Siren build, peak RSS rose 1.12 MiB and gzip size increased by 391 bytes.

The [shared panel](data/performance/current/current.json) uses the same 247 inputs as the historical table. It contains 112 flowcharts and covers eight families. The [driver](../evaluation/ports/resources/current.py) verifies the SVG digests of every engine first. Each fresh process takes three warm-up passes and seven timed passes over one shuffle, counting UTF-8 bytes. Four permutations and their reversals give eight processes per engine. We report the median process median and median peak RSS. Python gzip level 9 compresses each asset separately. The Ondine payload here is its **fast Node compiler**, distinct from the smaller browser module.

<!-- paired -->
| Build | 247 ms | Peak MiB | Raw KiB | gzip KiB |
| --- | ---: | ---: | ---: | ---: |
| Siren | 37.95 | 83.56 | 1458.70 | 931.66 |
| Siren 0711abf | 40.81 | 82.44 | 1466.89 | 931.28 |
| Pele | 49.27 | 103.45 | 712.24 | 267.08 |
| Ondine | 39.18 | 124.89 | 3600.47 | 1239.04 |
| Bezel | 39.29 | 390.77 | 6190.84 | 2000.62 |
| Siren native | 9.60 | 3.70 | 4018.73 | 1955.77 |
<!-- /paired -->

The [522-document study](data/performance/current/node-current.json) covers all 33 families. It uses 12 balanced runs per build. First draw starts at import in a fresh Node process, with files already read for verification. It ends when the first agentflow SVG returns. It excludes process startup. Next comes a full output check and four warm-up passes, then seven timed, separately shuffled passes counting JavaScript string lengths. All times below are milliseconds. Do not subtract the 247-input and 522-input times to estimate per-document cost.

<!-- node-passes -->
| Node build | First draw | Pass 1 | Median | Pass 7 |
| --- | ---: | ---: | ---: | ---: |
| Siren embedded | 77.64 | 93.06 | 82.04 | 75.33 |
| Siren external WASM | 57.87 | 92.01 | 82.26 | 79.60 |
| Siren Linux addon | 30.93 | 42.23 | 43.21 | 42.79 |
| Siren 0711abf | 74.96 | 102.02 | 95.92 | 84.46 |
| Pele | 54.36 | 140.11 | 130.27 | 132.36 |
| Ondine fast | 52.57 | 97.33 | 49.79 | 44.06 |
<!-- /node-passes -->

The Linux addon beat Ondine in 11 of 12 process medians and retained a small lead on the seventh pass. The portable module lost to Ondine in all 12. It beat the preceding portable build in 11 and Pele in all 12. Changing from embedded to external WASM saved nearly 20 ms at import plus first draw and little on repeated draws. These comparisons keep the same successful output digests within each implementation.

## Bun and Node

[Installed package checks](data/performance/current/access.json) ran 7,915 inputs through both entries in each runtime. Every decision and all 7,146 successful result objects matched. One of 769 rejections varied in JSON error wording. The pinned Pele module reproduced it on the same runtimes. The error code, line and column agreed. The [access guide](ACCESS.md) includes commands and the exact input.

The CLI column covers ten full process launches with one small input, stdin, result collection and teardown. The other columns are milliseconds per 522 examples, with two warm processes and five samples apiece. They have a different warm-up schedule from the table above.

<!-- runtime -->
| Runtime | CLI launch + SVG | External WASM | Embedded | Pele |
| --- | ---: | ---: | ---: | ---: |
| node 24.19.0 | 115.47 | 77.00 | 60.47 | 111.26 |
| bun 1.4.2 | 91.72 | 79.48 | 69.93 | 151.23 |
<!-- /runtime -->

Bun launched this short-lived CLI more quickly. Node was quicker on these repeated embedded and external batches. Use the matching runtime and package entry when deciding how to deploy. The timed CLI was packed at 16bd565. Later argument checks reject empty paths and combining the capability query with help. The final package tests exercise those checks.

## Browser

[Fresh HTTP pages](data/performance/current/first-visit.json) downloaded Brotli bodies on loopback without HTTP caching. Five rotations balanced position. Import, first SVG and second frame are cumulative milliseconds. The five remaining columns are elapsed milliseconds per batch. Official and repeat use Trident order, distinct uses 662 unique sources, separated moves even occurrences ahead of odd ones, and shuffled uses a fixed seed. The original 1,342 occurrences include 668 adjacent repeats. This is a separate sensitivity check, outside the Trident rankings.

<!-- browser-network -->
| Module | Brotli KiB | Import | First SVG | Second frame | Official | Repeat | Distinct | Separated | Shuffled |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Siren | 896.6 | 65.6 | 136.8 | 155.8 | 864.6 | 229.1 | 155.9 | 254.1 | 241.2 |
| Siren streaming | 826.4 | 116.0 | 146.8 | 161.9 | 792.6 | 238.1 | 158.3 | 250.6 | 258.6 |
| Siren 0711abf | 895.9 | 68.8 | 156.2 | 166.7 | 802.2 | 239.3 | 181.8 | 306.7 | 287.0 |
| Pele | 217.7 | 70.5 | 94.8 | 106.2 | 876.4 | 333.1 | 122.7 | 263.1 | 321.8 |
| Ondine | 501.8 | 55.5 | 87.5 | 118.2 | 555.3 | 206.4 | 86.5 | 141.8 | 152.7 |
<!-- /browser-network -->

The new portable module reached its first SVG sooner than 0711abf and cut the distinct-input median from 181.8 to 155.9 ms. It also took longer on the first full ordered batch. Ondine kept a clear lead on the distinct-input sample. Siren’s streaming entry transferred less data than its embedded build and reached the second animation frame slightly later in this run. That frame is a proxy for display.

### Trident

The [local Trident comparison](data/performance/current/trident-ports.json) uses the [Siren adapter](https://github.com/adewale/trident/pull/109). We reran DaveBench for all four engines sequentially with the same input hashes, three attempts per format and persistent browser APIs. Each completed the same 1,306 of 1,342 exports. Four failures were also rejected by the reference. Trident ranks first by minimum completions and groups overlapping time ranges. [README](../README.md#how-siren-compares) gives the medians.

<!-- ranks -->
| Trident | Labels / 127 | SVG rank | SVG range, ms | PNG rank | PNG range, s |
| --- | ---: | ---: | ---: | ---: | ---: |
| Siren | 126 | 3 | 709.7–797.4 | 1 | 10.67–10.80 |
| Pele | 125 | 4 | 874.9–906.1 | 1 | 10.37–11.93 |
| Ondine | 124 | 1 | 385.2–436.0 | 1 | 9.71–11.27 |
| Bezel | 125 | 2 | 560.6–631.3 | 1 | 10.48–11.87 |
<!-- /ranks -->

Siren’s 754.1 ms median beat Pele’s 878.8 ms, behind Bezel’s 585.1 and Ondine’s 413.0. Matching Ondine’s SVG time would require removing about 45% of Siren’s elapsed time. Ondine also had the lowest PNG median, but the ranges overlapped. The same archive was used by the installed-package experiment and Trident (SHA-256 61d46226ef24a3cfae6fbb2a69c762828e12d19839b15592cb2a38cd8ac563d5).

The separate label observer inspects 127 drawings. Siren earned 126 correct verdicts. The remaining case used the excluded ZenUML family. All 126 retained SVGs matched the prior quiet capture byte for byte. We recaptured Siren and reused the pinned peer captures for labels. An unknown observation cannot establish a drawing defect. Label credit alone cannot show that a return arrow or a connector is present. See [the observer review](TRIDENT.md).

The [paired drawing check](data/performance/current/drawing.json) found 122 byte matches between Siren and Pele on 126 common SVGs. [All 13 layout metrics](data/performance/current/trident-layout.json) agreed on jointly assessed cases. The number assessed varies by metric. The [visible-ink observer](data/performance/current/trident-visibility.json) fully observed 67 Siren cases and 63 Pele cases, with 63 jointly observed. It classified another 58 Siren drawings as unassessed and encountered one observation error. No drawing was available for ZenUML. None of these partial checks proves visual equivalence.

One [structure observation](data/performance/current/observer-replay.json) for drawing dbc553f665d05c10 expired after eight seconds and again at 60 seconds. Pele and Siren returned identical SVGs. The retained Pele observation also exceeded both deadlines. Both topology and layout stay unassessed. A useful Trident change would record the time spent in individual observation stages and avoid repeating identical analysis when the source, output, observer, profile and environment digests all match. Timing runs must still execute every export.

### Mermaid Fidelity

The unmodified [Trident version policy](https://github.com/adewale/trident/blob/2e0df3ef766f06a89a5445261f6981f31126c92a/unified/mermaid-fidelity/views/reviewed-versions.mjs#L24-L39) has no review for the new archive and revision. The official result for this build is **blocked**, including all 4,844 scored callbacks. We kept that verdict. The prior reviewed score belongs to the [previous candidate](TRIDENT.md#mermaid-fidelity).

We ran the 352 selected files against the same Mermaid 12.3.0 control. The [raw comparison](data/performance/current/fidelity-raw.json) found no changes across files in test status, pre-stack failure messages, setup refusals, recorded operations, calls or rejections. Three files had different full stack traces. Both versions had 20 files marked missing by Trident and the same 6,364 audited callbacks. Vitest reported 3,407 passes, 2,957 failures, 73 skips and 2 todos in both. Those raw counts include unsupported surfaces and setup limitations. They do not constitute a passing fidelity score. With both local runs and their original files retained, [recheck the receipts](../evaluation/fidelity-observations.py) using the two output directories.

## Compiler and allocation trials

A controlled [native allocation experiment](../evaluation/blood-allocations.py) applied four patches to ca30294 under 0.0.29. The 522 drawings were byte-identical. Allocations fell from 166,855 to 142,496 (14.6%) and allocated bytes from 30,421,196 to 27,055,124 (11.1%). On 16 labelled chains, allocations fell from 41,366 to 22,718. These are cumulative Blood heap counters. They exclude host allocations.

The [compiler study](data/performance/current/flags.json) used the older ca30294 sources and Blood 0.0.29 to isolate build options from the code changes. Each control reproduced every SVG in the 522-document suite before timing the shared 247. We alternated five processes forward and backward for six rounds. Timing varied even between copies of the same binary. We kept the default release mode. Full link-time optimization (LTO) with the speed setting increased peak memory, and optimizing for the smallest binary missed both native thresholds.

<!-- flags -->
| Release flags | 247 ms | Peak MiB | Binary KiB |
| --- | ---: | ---: | ---: |
| Default | 11.23 | 3.80 | 4012.9 |
| --opt 3 | 10.52 | 3.67 | 4012.9 |
| --opt 3 --lto full | 10.10 | 3.91 | 4206.6 |
| --opt s --lto full | 10.80 | 3.30 | 3117.6 |
| --opt z --lto full | 12.50 | 2.84 | 2359.0 |
<!-- /flags -->

To repeat the [flag study](../evaluation/native-flags.py), install the [native worker](../evaluation/ports/resources/siren.blood.in) as main.blood in a temporary copy of the historical sources. Build the release default as siren and the four variants with --release and the flags shown. Name the variants s-3, s-3full, s-sfull and s-zfull, respectively. Strip all five workers. Supply the directory as --workers, the original documents-Siren.json as --documents, the Pele checkout as --pele, the Linux peak helper as --peak and an output path as --out.

We also tried Binaryen 130 on the old 2,389,180-byte WASM. The O3 and Oz variants produced 2,347,588 and 2,259,720 bytes and matched results for 7,915 factory inputs. Contended exploratory samples gave insufficient evidence of a speedup. We left the build dependency and the extra transform out. None of those byte counts is a compressed delivery measurement.

## Repeat the comparison

Use clean, separate checkouts of the measured revision and 0711abf. Build the older one with its original compiler. Use [the current toolchain](USAGE.md) for 16bd565. Run the reviewed and strict checks separately and keep their report directories. See the [port workers](../evaluation/ports/resources/README.md), [Trident driver](TRIDENT.md#reproducing-the-checks) and [evaluation instructions](../evaluation/README.md) for the native worker, peak helper, reference checkout and frozen browser operands.

```sh
npm run build:addon
python3 evaluation/ports/resources/current.py --pele "$PELE" --ondine "$PEERS/node_modules/ondine" --bezel "$BEZEL" --before "$BEFORE/dist/index.js" --peak "$PEAK" --native "$NATIVE"
node evaluation/isolated.mjs --addon --ondine "$PEERS" --previous "$BEFORE/dist/index.js"
node evaluation/access.mjs
node evaluation/first-visit.mjs "$ONDINE_BROWSER" "$BEFORE/dist/index.js"
node evaluation/trident-ports.mjs "$PELE_RUN" "$SIREN_RUN" "$ONDINE_RUN" "$BEZEL_RUN" "$TRIDENT"
```

The Node study expects the prior verified `dist/ports/documents-Ondine.json` from the [peer comparison](../evaluation/ports/README.md). Use a quiet machine. Files in `dist/` are new observations. Review the input identities, build hashes, completeness and individual failures before copying them into a new report. To check this publication from saved samples, run `node evaluation/status.mjs`, `node evaluation/network-report.mjs --current` and, after building the web module, `node evaluation/scorecard.mjs`.

## Archived README and native peer tables

On 522 diagrams across 33 families, Siren’s Linux addon took **43.21 ms**, Ondine 49.79 ms, portable Siren 82.04 ms and Pele 130.27 ms. The addon won 11 of 12 paired rounds against Ondine. Pele still has the smallest download.

<!-- current -->
| Renderer | Node ms | Peak MiB | gzip KiB | SVG ms | PNG s |
| --- | ---: | ---: | ---: | ---: | ---: |
| Siren | 37.95 | 83.6 | 932 | 754.1 | 10.78 |
| Pele | 49.27 | 103.5 | 267 | 878.8 | 10.40 |
| Ondine | 39.18 | 124.9 | 1239 | 413.0 | 9.91 |
| Bezel | 39.29 | 390.8 | 2001 | 585.1 | 10.51 |
<!-- /current -->

<!-- blood-times -->
| Native worker | 149 SVGs, ms | Peak MiB | Binary KiB | gzip KiB | SVG bytes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Siren | 6.07 | 3.60 | 4018.7 | 1955.8 | 417,301 |
| pkg/mermaid | 3.35 | 1.74 | 967.6 | 492.9 | 853,466 |
<!-- /blood-times -->
