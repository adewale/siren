# Siren cdfb11e on Blood 0.0.30

This is the archived campaign. See the [latest results](PERFORMANCE.md).

[Measured renderer cdfb11e](https://github.com/adewale/siren/tree/cdfb11e5b2aaabc35da705dbbe1b5d18e54b91fc) · [Raw samples](data/performance/seven) · [Previous campaign](PERFORMANCE-16bd565.md) · [All ports](../README.md#headless-rendering) · [Release review](PREVIEW.md)

**Two of eight original budgets passed.** Native throughput passed by 0.35 ms. Median Node peak RSS was about 21 KiB below its ceiling. The optional Linux addon won all 12 paired rounds against Ondine on 522 diagrams. Portable Siren won five of eight on the smaller 247-diagram panel and none on the full set. See the [Node and browser comparison](../README.md#how-siren-compares) and the separate [149-example native comparison with Blood Mermaid](BLOOD-MERMAID.md#matched-native-measurements).

## Eight original budgets

The original plan counted an experiment as finished when a decision was recorded. It had no gate requiring the measurement to pass. The [plan checker](../tools/plan.mjs) now separates completion of an experiment from its outcome. Run `node evaluation/status.mjs --require-targets` to enforce every threshold. Run with `--historical` for the previous campaign.

These are the [original thresholds](../PLAN.md), tested without relaxing them or substituting the addon for portable Siren. The historical column is from the [original campaign](RELEASE.md#measured-goals). The paired reruns below control for host variation. A before-and-after difference across dates alone cannot isolate the effect of a change.

<!-- outcome -->
| Operation | Goal | 0711abf then | cdfb11e now | Result |
| --- | ---: | ---: | ---: | ---: |
| Node first draw, ms | < 49.3 | 76.57 | 66.91 | Missed |
| Node portable, 522, ms | < 48.3 | 79.95 | 75.11 | Missed |
| Trident SVG, ms | < 402 | 765.20 | 706.80 | Missed |
| Trident PNG, s | < 10.06 | 11.06 | 10.68 | Missed |
| Portable gzip-9, KiB | ≤ 267 | 931.28 | 930.78 | Missed |
| Node peak RSS, 247, MiB | < 82.2 | 83.08 | 82.18 | Met |
| Native, 247, ms | < 8.94 | 9.96 | 8.59 | Met |
| Native peak RSS, MiB | < 2.5 | 3.62 | 3.60 | Missed |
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

Across the shared 247, portable Siren beat Ondine in five of eight rounds and Pele in all eight. Bezel had the lowest median. Siren won seven rounds against its paired 0711abf control. The native median passed 8.94 ms. The Node peak median passed by only 0.0203 MiB, about 21 KiB, and four of eight processes were over budget. The native process still peaked above its budget.

The 247-input panel and the 522-input workload have different family mixes and measurement protocols. The optional Linux addon is a separate distribution. Its times do not count toward the portable renderer’s budgets.

The [shared panel](data/performance/seven/current.json) uses the same 247 inputs as the historical table. It contains 112 flowcharts and covers eight families. The [driver](../evaluation/ports/resources/current.py) verifies the SVG digests of every engine first. Each fresh process takes three warm-up passes and seven timed passes over one shuffle, counting UTF-8 bytes. Four permutations and their reversals give eight processes per engine. We report the median process median and median peak RSS. Python gzip level 9 compresses each asset separately. The Ondine payload here is its **fast Node compiler**, distinct from the smaller browser module.

<!-- paired -->
| Build | 247 ms | Peak MiB | Raw KiB | gzip KiB |
| --- | ---: | ---: | ---: | ---: |
| Siren | 34.18 | 82.18 | 1457.41 | 930.78 |
| Siren 0711abf | 38.30 | 82.27 | 1466.89 | 931.28 |
| Pele | 51.94 | 99.80 | 712.24 | 267.08 |
| Ondine | 43.75 | 127.05 | 3600.47 | 1239.04 |
| Bezel | 32.65 | 314.88 | 6190.84 | 2000.62 |
| Siren native | 8.59 | 3.60 | 3995.59 | 1946.98 |
<!-- /paired -->

The [522-document study](data/performance/seven/node-current.json) covers all 33 families. It uses 12 balanced runs per build. First draw starts at import in a fresh Node process, with files already read for verification. It ends when the first agentflow SVG returns. It excludes process startup. Next comes a full output check and four warm-up passes, then seven timed, separately shuffled passes counting JavaScript string lengths. All times below are milliseconds. Do not subtract the 247-input and 522-input times to estimate per-document cost.

<!-- node-passes -->
| Node build | First draw | Pass 1 | Median | Pass 7 |
| --- | ---: | ---: | ---: | ---: |
| Siren embedded | 66.91 | 86.82 | 75.11 | 70.26 |
| Siren external WASM | 51.64 | 85.45 | 75.19 | 71.64 |
| Siren Linux addon | 27.90 | 37.37 | 38.11 | 37.74 |
| Siren 0711abf | 69.12 | 100.12 | 86.82 | 80.46 |
| Pele | 51.84 | 121.10 | 118.61 | 110.28 |
| Ondine fast | 50.32 | 73.48 | 45.91 | 42.16 |
<!-- /node-passes -->

The Linux addon beat Ondine in all 12 paired process medians. The portable build lost to Ondine in all 12, beat Pele in all 12 and beat 0711abf in 11. Loading the external WASM file cut first-draw time from 66.91 to 51.64 ms on this host. Both missed the portable 49.3 ms budget.

The 522-input comparison includes a byte check on each engine before timing. The old and new Siren builds use identical output fingerprints. Ondine has its own expected bytes. Similar timings do not imply equivalent output.

## Bun and Node

[Installed package checks](data/performance/seven/access.json) ran 7,915 inputs through both entries in each runtime. Every decision and all 7,146 successful result objects matched. One of 769 rejections varied in JSON error wording. The pinned Pele module reproduced it on the same runtimes. The error code, line and column agreed. The [access guide](ACCESS.md) includes commands and the exact input.

The CLI column covers ten full process launches with one small input, stdin, result collection and teardown. The other columns are milliseconds per 522 examples, with two warm processes and five samples apiece. They have a different warm-up schedule from the table above.

<!-- runtime -->
| Runtime | CLI launch + SVG | External WASM | Embedded | Pele |
| --- | ---: | ---: | ---: | ---: |
| node 24.19.0 | 107.14 | 70.82 | 73.56 | 99.84 |
| bun 1.4.2 | 93.73 | 85.89 | 77.70 | 136.03 |
<!-- /runtime -->

Bun launched the CLI in 93.73 ms against 107.14 ms for Node. Node finished the repeated batches faster with both entry points. CLI timing includes process startup. The [later development archive](PREVIEW.md#what-we-tested) passed [offline CLI, types and browser checks](../tests/package.mjs) using explicitly supplied bytes. Only documentation and the package manifest changed between the two archives.

## Browser

[Fresh HTTP pages](data/performance/seven/first-visit.json) downloaded Brotli bodies on loopback without HTTP caching. Five rotations balanced position. Import, first SVG and second frame are cumulative milliseconds. The five remaining columns are elapsed milliseconds per batch. Official and repeat use Trident order, distinct uses 662 unique sources, separated moves even occurrences ahead of odd ones, and shuffled uses a fixed seed. The original 1,342 occurrences include 668 adjacent repeats. This is a separate sensitivity check, outside the Trident rankings.

<!-- browser-network -->
| Module | Brotli KiB | Import | First SVG | Second frame | Official | Repeat | Distinct | Separated | Shuffled |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Siren | 895.8 | 70.9 | 155.5 | 172.3 | 761.5 | 176.0 | 136.1 | 233.8 | 270.9 |
| Siren streaming | 825.9 | 106.4 | 129.1 | 145.2 | 800.5 | 221.1 | 148.1 | 250.8 | 275.7 |
| Siren 0711abf | 895.9 | 64.0 | 156.9 | 171.2 | 795.6 | 265.9 | 164.0 | 286.2 | 274.6 |
| Pele | 217.7 | 79.4 | 102.7 | 111.1 | 808.9 | 318.4 | 182.3 | 338.1 | 478.2 |
| Ondine | 501.8 | 58.6 | 77.7 | 99.1 | 490.0 | 167.9 | 85.4 | 137.3 | 156.9 |
<!-- /browser-network -->

Siren took 176.0 ms on the repeated deck and 233.8 ms with repeats separated. Ondine took 167.9 and 137.3 ms respectively. On the 662 distinct sources Siren took 136.1 ms versus 85.4 ms. The same page ran these decks in a fixed order after the official workload. They measure sensitivity to order in a warm session. They cannot isolate cache effects from compilation and other warm-up effects. The portable entry holds the compressed all-family renderer and a synchronous browser decoder. The Node entry reads the external WASM binary directly. A smaller JS file still requires counting the external binary.

### Trident

The [local Trident comparison](data/performance/seven/trident-ports.json) uses the [Siren adapter](https://github.com/adewale/trident/pull/109). We reran DaveBench for all four engines sequentially with the same input hashes, three attempts per format and persistent browser APIs. Each completed the same 1,306 of 1,342 exports. Four failures were also rejected by the reference. Trident ranks first by minimum completions and groups overlapping time ranges. [Archived comparison](#archived-readme-and-native-peer-tables) gives the medians.

<!-- ranks -->
| Trident | Labels / 127 | SVG rank | SVG range, ms | PNG rank | PNG range, s |
| --- | ---: | ---: | ---: | ---: | ---: |
| Siren | 126 | 3 | 682.9–747.0 | 1 | 10.20–10.92 |
| Pele | 125 | 4 | 781.7–952.7 | 1 | 10.20–10.38 |
| Ondine | 124 | 1 | 416.8–454.2 | 1 | 10.08–10.74 |
| Bezel | 125 | 2 | 557.6–560.2 | 1 | 10.32–11.30 |
<!-- /ranks -->

The [timing samples](data/performance/seven/trident-time.json) and the installed-package comparison use the same npm archive. Its SHA-256 is `671901f8d16737b53ae26277e16569f6ba10e3aeebe3050a72ed6a80c69cc85e`. The later packaging and README updates are outside this timing capture.

The separate label observer inspects 127 drawings. Siren earned 126 correct verdicts. The remaining case used the excluded ZenUML family. All 126 retained SVGs matched the 0711abf capture byte for byte. We recaptured Siren and reused the pinned peer captures for labels. An unknown observation cannot establish a drawing defect. Label credit alone cannot show that a return arrow or a connector is present. See [the observer review](TRIDENT.md).

The [paired drawing check](data/performance/seven/drawing.json) found 122 byte matches between Siren and Pele on 126 common SVGs. [All 13 layout metrics](data/performance/seven/trident-layout.json) agreed on jointly assessed cases. Out of 72 selected flowcharts, coverage varied from 5 to 67 per metric. Only five had a joint label and marker overlap assessment. The [visible-ink observer](data/performance/seven/trident-visibility.json) fully observed 67 Siren cases and 63 Pele cases, with 63 jointly observed. It classified another 58 Siren drawings as unassessed and encountered one observation error. No drawing was available for ZenUML. None of these partial checks proves visual equivalence.

One [structure observation](data/performance/seven/observer-replay.json) for drawing dbc553f665d05c10 expired after eight seconds and again at 60 seconds. Pele and Siren returned identical SVGs. The retained Pele observation also exceeded both deadlines. Both topology and layout stay unassessed. A useful Trident change would record the time spent in individual observation stages and avoid repeating identical analysis when the source, output, observer, profile and environment digests all match. Timing runs must still execute every export.

### Mermaid Fidelity

The unmodified [Trident version policy](https://github.com/adewale/trident/blob/2e0df3ef766f06a89a5445261f6981f31126c92a/unified/mermaid-fidelity/views/reviewed-versions.mjs#L24-L39) has no review for the new archive and revision. The official result for this build is **blocked**, including all 4,844 scored callbacks. We kept that verdict. The prior reviewed score belongs to the [previous candidate](TRIDENT.md#mermaid-fidelity).

We ran the 352 selected files against the same Mermaid 12.3.0 control. The [raw comparison](data/performance/seven/fidelity-raw.json) found no changes across files in test status, pre-stack failure messages, setup refusals, recorded operations, calls or rejections. Three files had different full stack traces. Both versions had 20 files marked missing by Trident and the same 6,364 audited callbacks. Vitest reported 3,407 passes, 2,957 failures, 73 skips and 2 todos in both. Those raw counts include unsupported surfaces and setup limitations. They do not constitute a passing fidelity score. With both local runs and their original files retained, [recheck the receipts](../evaluation/fidelity-observations.py) using the two output directories.

## Compiler and allocation trials

The [three writer patches](../evaluation/output-allocations/README.md) reduced cumulative heap allocations from 141,930 to 130,875 across 522 examples and from 7,315 to 2,566 on the 38 sequences. The probe isolates those patches from unrelated changes. The whole candidate also includes resource checks and a new flowchart width selector. The latter saves work only on constrained layouts. The default throughput tests request natural width.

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

Use clean, separate checkouts of the measured revision and 0711abf. Build the older one with its original compiler. Use [the current toolchain](USAGE.md) for cdfb11e. Run the reviewed and strict checks separately and keep their report directories. See the [port workers](../evaluation/ports/resources/README.md), [Trident driver](TRIDENT.md#reproducing-the-checks) and [evaluation instructions](../evaluation/README.md) for the native worker, peak helper, reference checkout and frozen browser operands.

```sh
export TZ=UTC
npm run build:addon
python3 evaluation/ports/resources/current.py --pele "$PELE" --ondine "$PEERS/node_modules/ondine" --bezel "$BEZEL" --before "$BEFORE/dist/index.js" --peak "$PEAK" --native "$NATIVE"
node evaluation/isolated.mjs --addon --ondine "$PEERS" --previous "$BEFORE/dist/index.js"
node evaluation/access.mjs
node evaluation/first-visit.mjs "$ONDINE_BROWSER" "$BEFORE/dist/index.js"
node evaluation/trident-ports.mjs "$PELE_RUN" "$SIREN_RUN" "$ONDINE_RUN" "$BEZEL_RUN" "$TRIDENT"
```

The Node study expects the prior verified `dist/ports/documents-Ondine.json` from the [peer comparison](../evaluation/ports/README.md). Use a quiet machine. Files in `dist/` are new observations. Review the input identities, build hashes, completeness and individual failures before copying them into a new report. To check this publication from saved samples, run `node evaluation/status.mjs`, `node evaluation/network-report.mjs --current` and, after building the web module, `node evaluation/scorecard.mjs`.

## Archived README and native peer tables

On 522 diagrams across 33 families, portable Siren took **75.11 ms**, Pele 118.61 ms and Ondine 45.91 ms. Siren’s optional Linux addon took **38.11 ms** and beat Ondine in all 12 paired rounds. Pele had the smallest download.

<!-- current -->
| Renderer | Node ms | Peak MiB | gzip KiB | SVG ms | PNG s |
| --- | ---: | ---: | ---: | ---: | ---: |
| Siren | 34.18 | 82.2 | 931 | 706.8 | 10.68 |
| Pele | 51.94 | 99.8 | 267 | 864.2 | 10.29 |
| Ondine | 43.75 | 127.0 | 1239 | 453.8 | 10.57 |
| Bezel | 32.65 | 314.9 | 2001 | 559.7 | 11.15 |
<!-- /current -->

<!-- blood-times -->
| Native worker | 149 SVGs, ms | Peak MiB | Binary KiB | gzip KiB | SVG bytes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Siren | 5.69 | 3.53 | 3995.6 | 1947.0 | 417,301 |
| pkg/mermaid | 3.15 | 1.74 | 967.6 | 492.9 | 853,466 |
<!-- /blood-times -->
