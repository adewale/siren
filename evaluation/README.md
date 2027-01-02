# Reproducing the comparison

Build and verify a clean checkout with `npm ci --ignore-scripts` and `npm run verify:fixes`. Use `npm run verify` separately to list all byte differences. Keep Node 24 and a fixed timezone. Use Chromium from the local system. Set `CHROMIUM` if it is outside /usr/bin/chromium. No hosted services or renderer downloads are required during measurement.

For published numbers use the [isolated cache and delivery comparisons](../docs/CACHE-BENCHMARK.md). The shared-process command below is a quick local check.

1. Run `npm run bench` on an otherwise idle machine. It disables Siren caching before correctness and warm-up, checks for zero retained entries and reports drawing bypasses. Run `npm run bench -- --cached` separately for the repeat workload in `dist/timing-cached.json`. Both implementations see the same 522 texts in each shuffled order. The timed unit is a synchronous string-to-result call through the public ES module, with a fixed Gantt reference time for both engines. Neither engine is reimported between calls. Siren's result includes the cost of crossing the WebAssembly boundary, copying the string and identifying the family. The output object is consumed. We exclude module initialization, reading inputs, XML checking and display.
2. Run `npm run visual` and `node evaluation/gallery-test.mjs`. Open `dist/comparison.html` locally. No sources or SVGs leave the browser. The harness verifies the source and native and reference SVG hashes before measuring. Rebuild after source changes.
3. Inspect `dist/timing.json`, `dist/visual.json` and the per-case hashes in `dist/corpus.json`. Record the compiler, engine versions, revision and machine with the report. Compare measurements from the same host and collection. Two unmeasured timing rounds follow a full correctness pass. The measured rounds alternate implementation order to reduce bias. Medians and p95s use individual samples. Batch throughput uses the median of ten batch times. The separate equal-output subset uses just the samples where the entire SVG is identical in the correctness pass. Size covers the shipped JS module including embedded WASM, and gzip at level 9.
4. The visual comparison centers both drawings in a white 960 × 640 viewport with the same scale and no enlargement. Each side is rasterized independently, even when its SVG bytes match. An identical raster means no differing RGB pixels. An ink pixel has at least one channel below 247 in either drawing. The changed-ink count uses an absolute difference above 16 in at least one channel. Small shifts can change most visible pixels. Text retention counts a multiset intersection of NFKC-normalized, lowercased Unicode letter/number runs under SVG text elements. Tspan boundaries, repetition and line wrapping affect the measure. Neither metric establishes semantic equivalence or quality.
5. Use `npm run trident -- PATH_TO_TRIDENT PATH_TO_MERMAID` for an independent input collection. Trident's DaveBench browser runs use a packed candidate in a separate local checkout. They measure completion and time, with PNG conversion supplied by Trident.

## Historical independent process timing

These older scripts use the default caching policy. The custom-limit control below also changes validation behavior. For new comparisons use the public cache switch.

Run `TZ=UTC node evaluation/isolated.mjs` after verification on an otherwise idle machine. It includes all 522 documentation examples. Each child checks the module digest and every output against that renderer’s validated SVG hash, then performs four warm-ups followed by seven timed batches. The timed work consumes SVG lengths. The two engines see identical shuffled orders within each pair. Six pairs alternate which engine runs first. Report the median of the six process medians for each engine from `dist/isolated.json`. The two headless emoji layout changes remain in the workload.

On Linux, add the [optional native binding](../docs/USAGE.md) to the same Node experiments. The standard module remains the primary comparison. Six rounds cover all six process orders, alternating which public module runs first. The second isolated run supplies a non-default parser limit to all three engines to bypass the validation cache. Both runs verify every renderer’s SVG hashes against the same baseline.

```sh
npm run build:addon
node tests/addon.mjs
TZ=UTC node evaluation/isolated.mjs --addon
TZ=UTC node evaluation/isolated.mjs --addon --custom-limit
TZ=UTC node evaluation/memory.mjs --matched --node --addon
```

## Verify a performance change

Keep the complete output directory from the previous verified build. After `npm run verify:fixes`, run `node evaluation/compare-replays.mjs PREVIOUS_RUN_DIRECTORY`. The script compares all 43 sets of observations, including identifiers, source hashes, diagnostics, generated edits, drawing differences and native output hashes. Executable hashes are recorded separately because optimization changes the binary. With no argument it compares the latest traces with [the pinned observations](../docs/data/replay-check.json).

For the [native allocation study](blood-serialization.py), run `python3 evaluation/blood-serialization.py --before 26cbe31 --after 739b489`. The two source commits must be present locally. Its temporary builds read the pinned documents and require identical rendered bytes before reporting time, allocation or copy counts.

## Compare the compiler and browser ports

Follow [the port preparation guide](ports/README.md). Set `P` to the probe directory with the pinned Ondine npm installation. Set `PREPARED` to the path of Trident's community-browser-prepared.json containing Ondine. Set `BEFORE` to the fully built dist/index.js at [26cbe31](https://github.com/adewale/siren/tree/26cbe31). Run the seven-engine comparison and build the local addon first. Stop other builds before collecting times.

```sh
TZ=UTC node evaluation/isolated.mjs --addon --ondine "$P"
TZ=UTC node evaluation/ondine.mjs "$PREPARED" "$BEFORE"
TZ=UTC node evaluation/draw-work.mjs "$BEFORE"
TZ=UTC node evaluation/memory.mjs --matched --node --addon "$BEFORE"
TZ=UTC node evaluation/browser-profile.mjs
TZ=UTC node evaluation/browser-profile.mjs --custom-limit
```

The Node comparison checks the fast binary digest and every SVG against the corresponding engine’s 522 saved hashes. Four rotations and their reversals put every engine in each position twice. The first-call timer includes import, excludes process creation and ends before the first hash check. Warm samples always supply a fixed time. This bypasses last-drawing reuse in Siren.

The browser diagnostic uses the size-oriented Ondine compiler from Trident. Seven fresh-page rounds rotate the public modules and controls. After 30 calls it times three passes in the original order, then one over unique sources. Each timed pass includes all failures. It checks the rejection positions and compares output lengths across the public Siren variants. The 43-suite replay and dedicated browser checks cover drawing fidelity. These synchronous batch times exclude Trident's per-call transport and export machinery and cannot substitute for the official campaign. Page load timings include synthetic local delivery by Playwright.

The untimed draw-work check counts calls across the WASM boundary and actual Canvas measurements on fresh pages. It hashes the full ordered results and diagnostics with a fixed clock. It checks that passing an empty options object forces a redraw and that neither mode changes any results from the previous build.

## Compare Blood optimization levels

Build the regular web and native targets first. `npm run build:speed` stages a second all-family module in `dist/speed/index.js` using `--opt 3`. Run `node tests/speed.mjs` and `node tests/loop-clearance.mjs dist/speed/index.js` from the standard checkout. Both commands leave the standard module in place.

To reproduce the [earlier paired experiment](https://github.com/adewale/siren/blob/26cbe31/docs/BENCHMARKS.md#optional-speed-build), set `BASE` to an absolute path to the fully built standard checkout. From a separate, verified checkout with the same source and toolchain, run the following commands. The isolated checkout lets the speed build occupy the primary entry point required by the profiler and Trident. Use its tarball only for the second timing study.

```sh
export TZ=UTC
node tools/web-target.mjs --speed
node tools/embed.mjs
cmp dist/index.js "$BASE/dist/speed/index.js"
node tests/web.mjs
node evaluation/profile.mjs --matched "$BASE/dist/index.js"
node evaluation/browser-profile.mjs
npm pack --ignore-scripts
```

For DaveBench, repeat the [Siren-only preparation and timing](ports/README.md#prepare-bezel-and-the-four-trident-engines) in a new directory. Keep the archive and entry point hashes. Use `node evaluation/trident-pairs.mjs time PELE_TIME_DIR SPEED_TIME_DIR` in the isolated checkout to compare completion and times. The optional build is a separate candidate, so it does not enter the four-project ranking.

## Reproduce the compatibility audit

Use a clean checkout with the tool versions and environment from the [README](../README.md). Work in a local shell. A nonzero compatibility verdict still leaves a full report and case diagnostics in `dist/` if verification reaches the comparison step. Check the status, paths and module digest before benchmarking. Do not time concurrent builds or observers.

```sh
export TZ=UTC
node evaluation/profile.mjs --matched
node evaluation/memory.mjs --matched
node evaluation/browser-profile.mjs
node evaluation/browser-start.mjs
node evaluation/browser-profile.mjs --custom-limit
npm run bench
```

`--matched` uses the 520 documentation examples with identical SVG and common result fields. It checks the reviewed native coverage baseline and records both excluded IDs. A new exclusion fails. The isolated and shared-process Node timings above still use the complete 522. With `--trident` the Chromium profile requires byte parity and currently stops on reviewed differences.

The two Node scripts also accept a path to an earlier self-contained index.js as an optional argument. To repeat the before/after comparison, build the module in a separate checkout at `36a7e01` with `npm ci --ignore-scripts && npm run build && npm run web` and leave PELE unset there. The primary benchmark and the timing profile import the public entry points. The public entry point must produce the entire same result on every input before timing. No recorded SVG is used for a timed call.

* The CPU profile and the browser profile take twelve paired batches after three unmeasured rounds. Every engine sees each source once per round, in the same seeded shuffle. The CPU profile rotates and reverses engine order. The Chromium profile alternates which renderer starts. The browser test measures in-page synchronous calls, with input transfer and correctness checks outside the timer. The optional `--trident` mode targets the 1,306 successful drawings and stops if they differ. The default `browser-start.mjs` requires the same 522 checked sources, modules and browser build as `browser-profile.mjs`. Each of six trials per engine opens a fresh page, imports the module, warms up on the first 30 examples and measures three full passes in order. The separate `--custom-limit` browser profile supplies 50,001 to both renderers and verifies full agreement again. Use the separate Trident results for its own adapter, timing boundaries and coverage.
* Node reports main-thread CPU time and elapsed time. The profile times both parsers, both pre-parsed draw paths, the lower-level Blood factory on successful inputs, and a separate detection call after each Siren render. These are controlled changes to the work performed. Medians of separate loops need not add up, and the parsed-model API includes bookkeeping that the direct call can avoid.
* The memory harness launches five fresh Node processes per entry point on Linux, alternating order. It measures import, first result including import, three full passes, and peak process RSS. Retained heap, external storage and RSS are changes from the pre-import baseline after two requested collections. Linear memory is the page allocation reported by the module. These metrics overlap. Peak RSS includes the Node runtime, input corpus and compilation. A fresh process may still see the OS file cache. These measurements do not estimate browser tab memory.
* Module sizes use actual file lengths and gzip level 9. The archive includes both the embedded and separately loadable WASM. A normal import uses only the embedded entry point. The server-streaming alternative can send the factory and a compressed binary independently.

## Independent Trident observations

Use a separate Trident checkout with [PR 109](https://github.com/adewale/trident/pull/109) checked out. Follow its setup and use its `versions` and `prepare` commands for `obsidianmd/pele`. Confirm version 1.13.0. Run `scripts/prepare-siren.ts` there for the clean, locally packed candidate. The Siren selection records only Siren in the version report. Select the Pele release from its own version report. Do not use the catalog's lineage parent as a surrogate version check.

Run these commands from Trident twice, once with each project's prepared artifacts. Use fresh directories. Set PROJECT, CATALOG, ARTIFACTS, MERMAID and OUT for each project. ARTIFACTS is the directory containing both prepared manifests. MERMAID is the Mermaid documentation checkout with commit `370c4af`. Keep the required Mermaid parser reference separate.

```sh
bun commands.ts drawing:correctness --projects "$PROJECT" --formats svg --catalog "$CATALOG" --prepared "$ARTIFACTS/community-browser-prepared.json" --terminal-prepared "$ARTIFACTS/community-prepared.json" --out "$OUT/draw"
bun commands.ts drawing:structure --run "$OUT/draw" --out "$OUT/structure"
bun commands.ts layout:observe --run "$OUT/draw" --out "$OUT/layout"
bun commands.ts davebench --projects "$PROJECT" --catalog "$CATALOG" --prepared "$ARTIFACTS/community-browser-prepared.json" --upstream "$MERMAID" --out "$OUT/time"
```

In a fresh Siren build, set P and S to the respective result directories. The pairing scripts check campaign, observer, source and output identities and require comparable workloads. Geometry totals use the intersection of assessed IDs for each metric. A missing pair stays in the report and has no visual side-by-side comparison.

```sh
node evaluation/trident-drawing.mjs "$P/draw" "$P/structure" "$S/draw" "$S/structure"
node evaluation/trident-pairs.mjs layout "$P/layout" "$S/layout"
node evaluation/trident-pairs.mjs time "$P/time" "$S/time"
node evaluation/visual.mjs "$P/draw" "$S/draw"
node evaluation/gallery.mjs "$P/draw" "$S/draw"
node evaluation/gallery-test.mjs --drawing
```


The additional browser-start control uses six pairs of fresh offline pages in alternating order. Module import is outside the timer. Each page sees the first 30 sources, then all 1,342 inputs in fixed order three times. The test checks the exact set of rejected indices and total SVG lengths on every pass. The separate differential test is the authority for byte equality. The control is designed to vary warm-up without changing adapter or corpus order.

## Original Mermaid callbacks

Use `bun commands.ts mermaid:fidelity` from Trident with the pinned Mermaid source checkout, prepared test runtime, reference installation and reviewed archives. Compare the two fresh results with `node evaluation/trident-fidelity.mjs PELE_DIR SIREN_DIR`. With a joint result supply its directory once. The script requires identical control identities, populations, inputs and environments. Pair by source file, full test name and occurrence so parallel collection order cannot change the verdict. It checks failure text before stack frames along with status, calls and rejections, and reports differences in full traces separately. A match includes shared failures and unavailable observations. See the score breakdown before interpreting a ratio.

## Structure timeouts

Run Trident on the original retained drawings, increasing the observer budget for the timed-out IDs only. Keep the official scores unchanged. With `P` and `S` as above, run this in Trident and then use `node evaluation/observer-replay.mjs "$P" "$S"` in Siren. The comparison checks both input and output digests against the original observations and requires identical SVGs for these two cases.

```sh
for root in "$P" "$S"; do
  for id in cd771fca2659a460 dbc553f665d05c10; do
    bun commands.ts drawing:structure --run "$root/draw" --case "$id" --svg-timeout-ms 60000 --out "$root/replay-$id"
  done
done
```

### Local review of the Siren archive

Run [Trident’s collection](https://github.com/adewale/trident/blob/48e9604f91ea99b296dce11acb1d8a0a6d36d927/unified/mermaid-fidelity.ts) unchanged first. The reported candidate was packed from [7446825](https://github.com/adewale/siren/tree/7446825). We used the same four-worker jsdom control for Mermaid 12.3.0 at `2086904e76c692331e34a45d7cc3bc30860d040e` as the [prior study](../docs/data/matched/trident-fidelity-fresh.json). The runner checked its receipt before executing both candidates again. Use the documented prepared manifests for the two candidates, the Siren catalog and `--projects adewale/siren,obsidianmd/pele --workers 4 --reuse-reference "$CONTROL"`. Keep that control and the resulting directory `RUN` intact.

The [stock registry](https://github.com/adewale/trident/blob/48e9604f91ea99b296dce11acb1d8a0a6d36d927/unified/mermaid-fidelity/views/reviewed-versions.mjs#L24-L33) only covers the earlier Siren candidate. The [local review](ports/trident-model-review.patch) identifies **one** additional archive. It applies to that exact digest and source revision. Before applying it we compared the public model fields with Pele’s across all 33 families, checked errors and the identity and ordering of nested objects on 7,915 records and verified that the module inside the archive matches the tested build. The public `parse` entry never takes the simple-source shortcut. This review changes no reader or scoring rule.

Use a clean, dedicated Trident checkout `REVIEW` at `48e9604` in the **same location as the original collection** with locked dependencies, the original archive `PACKAGE` and absolute paths. Set `S` to the Siren checkout with the evaluation scripts. Run `tests/models.mjs` in the candidate checkout. Keep the packaged module and manifests accessible for the final hash checks. All paths below are local.

```sh
set -eu
printf '%s  %s\n' 9fd374d2157ce90f48d82f13068db92d47a024bef3db445d90a4c26124a0af15 "$PACKAGE" | sha256sum -c -
tar -xOf "$PACKAGE" package/dist/index.js | cmp - dist/index.js
node tests/models.mjs
copy=$(mktemp -d)
cp -R "$RUN/." "$copy/"
cd "$REVIEW"
patch="$S/evaluation/ports/trident-model-review.patch"
git diff --exit-code HEAD -- unified/mermaid-fidelity/views/reviewed-versions.mjs
(
  git apply "$patch"
  trap 'git apply -R "$patch"' EXIT
  bun test ./tests/rescore-fidelity.test.ts ./tests/siren-candidate.test.ts
  bun scripts/rescore-fidelity.ts "$copy" --reference-run "$CONTROL"
)
git diff --exit-code HEAD -- unified/mermaid-fidelity/views/reviewed-versions.mjs
cd "$S"
node evaluation/trident-archive.mjs "$RUN" "$copy"
node evaluation/trident-fidelity.mjs "$copy"
```

Publish the stock verdict and the local reclassification separately. A rebuild with different bytes needs its own review. The [archive check](trident-archive.mjs) refuses different job receipts, audits, environment logs, Vitest results, candidate operations, control or Pele rows. The [paired check](trident-fidelity.mjs) compares the resulting candidate outcomes including failures.

To reproduce the [path-sensitive classification](../docs/TRIDENT.md#mermaid-fidelity), repeat only the local reclassification on another copy of the observations with the same patch in a different checkout. Pass the second copy as an optional third argument to `trident-archive.mjs`. Use the original-path result for reporting.
