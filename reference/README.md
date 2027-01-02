# Independent renderer comparisons

Siren builds and runs without this directory. The comparison calls Pele 1.13.0 in a separate npm package and loads the pinned documentation from a clean Git checkout. The native benchmark reads the same examples from Git objects. Neither path updates Siren sources, builds, published files or expected outcomes.

## Reproduce locally

From the Siren root, use Node 24.19 or later, Python 3.10+, Git, Chromium and the normal Blood toolchain. The root development install supplies fast-check, Playwright and the XML parser. Only the reference install contains Pele.

```sh
npm ci --ignore-scripts
npm run build
npm run build:web
npm ci --ignore-scripts --prefix reference
npm run fetch --prefix reference
npm test --prefix reference
npm run verify
```

Set `PELE` to the absolute path of a clean checkout at the [pinned commit](upstream.lock) to avoid fetching. Set `CHROMIUM` to the browser executable when it differs from `/usr/bin/chromium`. A focused replay can run just one host or selected groups.

```sh
npm run compare --prefix reference -- --host node --group extension
npm run compare --prefix reference -- --host native
npm run compare --prefix reference -- --host chromium
npm run compare --prefix reference -- --group documentation --group controls --group options
```

The default inputs are `dist/siren` and `dist/index.js`. An isolated build may set `SIREN_CLI` or `SIREN_MODULE` to absolute paths instead. The report fingerprints each tested artifact before and after the run. A changed build invalidates the result. Do not compare timings from a machine running the differential suite.

## What a result means

Each invocation writes a fresh directory under `dist/reference`. Treat a run as complete only if it has a `summary.json`. Each host takes the same 522 documentation, 1,342 Trident, 127 drawing, 3,799 Mermaid 13 and 2,125 additional Pele examples. Both groups of 6,000 seeded edits match the archived input stream digests. That gives 19,915 inputs per host before controls. Repetitions are retained. The two reserved sequence-name controls and the JS options group have separate counts. The old 43-suite totals included mutable-model and raw-host paths that no longer ship.

* Node and offline Chromium use the actual self-contained JavaScript module. Chromium evaluates the two libraries on different pages. Pele can measure text with the browser canvas. Siren uses its portable metrics. The native probe passes the CLI one well-formed UTF-8 input per process and uses the same transport-normalized source for the reference.
* Every row records the input and option digests, raw SVG digest, dimensions, family, syntax alias, links, ordered text and accessibility digests, or the failure category and authored diagnostic. Use the row's group and ID to recover its exact source and options from [inputs.mjs](inputs.mjs). Lone UTF-16 surrogates are preserved in JS input hashes.
* `normalizedSvg` additionally compares strings after folding Siren's generated presentation prefix back to Pele's. The raw count stays visible. The normalization leaves label content, link destinations and data IDs intact. Formatting, text grouping, dimensions, diagnoses and styling can still differ. Neither count establishes semantic or visual correctness.
* The comparison fails on missing, repeated or reordered observations, changed controls, invalid candidate XML, unexpected exceptions, traps, invalid CLI exits and lost documentation coverage. A full run also requires identical Siren observations across hosts for each common input. The JS probes render `info` after a rejection. Reproducible differences against Pele remain visible in the report, including acceptances and rejections. Investigate these individually against Mermaid syntax and independent Siren tests. No script updates a product baseline automatically.

## Damaged diagrams

The panel above is fixed, so it cannot find new disagreements. This command damages each Pele, Mermaid 13 and Trident example once and lists the inputs that only one renderer accepts. Each seed gives about 5,800 new inputs.

```sh
npm run acceptance --prefix reference -- 7
npm run acceptance --prefix reference -- 7 --family flowchart
```

Disagreements remain, so the command reports them and succeeds. Add `--strict` to fail on any.

## Mermaid language controls

The [Mermaid corpus](../tests/corpora/README.md) supplies examples, while this small additional probe executes the actual Mermaid 13.0.0 parser. A pinned browser bundle is loaded into a network-disabled Chromium page. The probe checks acceptance of 19 sequence participant names against the Siren npm build and records their outcomes in `dist/reference/mermaid.json`.

```sh
mkdir -p .cache
npm pack mermaid@13.0.0 --ignore-scripts --pack-destination .cache
node reference/mermaid.mjs
```

Run this check separately from the Pele comparison. It covers the selected keywords only. It does not run Mermaid's full upstream test suite.
