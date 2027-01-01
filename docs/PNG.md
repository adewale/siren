# What Trident spends on PNG

The [35b6d48 recording](data/performance/four/png-profile.json.gz) reproduced every previous SVG and PNG digest, byte count, dimension and failure across the control, profile, replay and forced-readback passes. Every pass completed 1,306 of 1,342 exports. The [official Trident run](PERFORMANCE.md#trident) took a median 9.95 s, beating 10.06 s. Ondine took 9.07 s.

In this single instrumented cycle, Siren took **7.49%** of PNG time to return the successful SVGs. Of those 1,146.5 ms, first encounters after warm-up cost 1,034.7 ms, adjacent repeats 81.1 ms and later revisits 30.7 ms. The total including browser conversion and failures was 15,304.9 ms. The large difference from official timings illustrates the effects of observation and host variation. This trace cannot establish how much of the improvement in official PNG time came from Siren.

Check the [recording and negative controls](../evaluation/png-test.mjs) with `node evaluation/png-test.mjs docs/data/performance/four/png-profile.json.gz`. The [summary tool](../evaluation/png-report.mjs) accepts the same path.

## Earlier three-cycle study

**Siren generated the SVG in 7.60% of the measured PNG time.** Halving that work would save about 3.8% overall if everything else stayed constant. Even eliminating all successful SVG generation would yield roughly 1.08× throughput on that assumption. Chromium performs conversion after Siren returns.

These are diagnostics for [cdfb11e](https://github.com/adewale/siren/tree/cdfb11e5b2aaabc35da705dbbe1b5d18e54b91fc). The [official local campaign](PERFORMANCE-cdfb11e.md#trident) measured 10.68 s for PNG against a target below 10.06 s. Its clock, adapter, results and rankings are unchanged. Avoid subtracting a separately timed SVG batch from the PNG median. The browser does different work between calls.

## Where the time went

Each column sums one fresh pass over the 1,342 [DaveBench occurrences](../tests/corpora/README.md), in milliseconds. Each page first warmed the first 30 in order. We timed successful stages inside the [actual browser call](https://github.com/adewale/trident/blob/2e0df3ef766f06a89a5445261f6981f31126c92a/unified/davebench.ts#L61-L89). The separate failure row includes the full elapsed time of the 36 rejected calls.

| Stage | Pass 1 | Pass 2 | Pass 3 |
| --- | ---: | ---: | ---: |
| Siren through returned SVG | 929.0 | 760.1 | 748.2 |
| XML parse, dimensions and normalization | 670.0 | 584.3 | 579.5 |
| XML serialization, URI encoding and image assignment | 339.3 | 292.9 | 282.7 |
| Await image decode, create and size canvas | 1,828.6 | 1,561.4 | 1,504.7 |
| Request 2D context | 149.7 | 88.5 | 92.4 |
| Submit image with `drawImage` | 1,126.8 | 1,063.5 | 971.3 |
| Dispatch to encoder | 8.8 | 6.2 | 6.0 |
| Await `toBlob`, release canvas and remaining overhead | 7,164.1 | 5,602.7 | 5,786.0 |
| Rejected calls | 5.2 | 3.0 | 5.3 |
| **Total** | **12,221.5** | **9,962.6** | **9,976.1** |
| **SVG share** | **7.60%** | **7.63%** | **7.50%** |

`drawImage` can defer rasterization. The final wait includes scheduling and potentially unfinished painting, so attributing it entirely to PNG compression would overstate codec cost. A second diagnostic forced a full RGBA read with `getImageData` before encoding. The read including dispatch cost a median 1,387.5 ms, and the subsequent wait was 4,980.4 ms. That extra allocation and copy changed the pipeline. It cannot isolate pure raster time.

A third diagnostic supplied the exact previously returned SVGs before each pass and still ran the real failures. The replay totals were 9,763.7, 8,380.1 and 16,035.5 ms. This shared machine varied enough to overwhelm a direct before-and-after subtraction. The estimate above instead takes each normal pass, holds conversion and failures fixed, and uses the median share of successful SVG time.

## Where to work next

After the 30 warmups, 627 first encounters used a median **690.2 ms** of successful SVG work. The 650 adjacent repeated sources used 56.7 ms. The remaining 29 nonadjacent repeats used 15.2 ms. These categories describe the input order. A repeated source need not hit the cache.

For this workload prioritize first-draw parsing, layout and writing. Test recurring previews separately with revisited documents. Skipping even the entire nonadjacent SVG segment here saves about 0.15% overall. Changing the raster size, skipping duplicate exports or replacing the browser encoder would change what Trident measures. No such change ships in Siren.

## Replay and check

The [recording](data/png-profile.json.gz) contains one control and three rotations of the normal, SVG replay and forced-readback passes. The control captured the completed blobs without stage instrumentation and took 18,604.1 ms. Each of the ten passes returned exactly the same 1,306 SVG and PNG hash pairs, dimensions and PNG byte counts, and 36 failure messages. One pass produced 30,837,653 PNG bytes across 207,435,485 pixels. This checks that the observer preserved output on the deck. It cannot establish diagram correctness. DaveBench does not retain reference PNGs.

The [collector](../evaluation/png-profile.mjs) uses Trident's offline browser host, prepared bundle, external-image placeholder, case admission rules and per-call timer. It fixes `Date.now()` for reproducible date labels, leaving Chromium's `performance.now()` untouched. Hashing, inspecting PNG headers and fetching SVG strings for verification happen after each clock stops. Extra work between calls and shared host load can influence scheduling. We kept both warmups and failed requests in their original positions.

From a Siren checkout, inspect the stored report and try the twelve deliberately damaged controls without launching Chromium.

```sh
node evaluation/png-test.mjs
node evaluation/png-report.mjs docs/data/png-profile.json.gz
```

For a fresh local diagnostic, use Bun 1.4.2, Chromium 154.0.8037.57 and a clean [Trident checkout at 2e0df3e](https://github.com/adewale/trident/tree/2e0df3ef766f06a89a5445261f6981f31126c92a) with its locked dependencies. Follow the [independent comparison](../evaluation/README.md#independent-trident-observations). Keep Siren's prepared `selection/` and completed `time/` directories under one run directory and retain the referenced archive, module and browser bundle on disk. Finish official timings first. Choose a new output filename.

```sh
export TZ=UTC CHROMIUM=/usr/bin/chromium
T=/path/to/trident
S=/path/to/siren-run
bun evaluation/png-profile.mjs "$T" "$S" dist/png-candidate.json 1 --candidate --check
bun evaluation/png-profile.mjs "$T" "$S" dist/png-candidate.json 1 --candidate
node evaluation/png-report.mjs dist/png-candidate.json
```

`--check` only verifies prerequisites. Use three cycles in place of one to rotate all three diagnostic positions. Omitting `--candidate` requires the original recorded campaign and operand. A candidate must match the original input order, failure positions and every output tuple. A mismatch stops the run before a report is written. The [report reader](../evaluation/png-report.mjs) validates all stage counts, durations, identities and aggregate digests against the recorded deck.
