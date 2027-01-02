# Siren npm preview

**0.0.2 is the current candidate.** It is 0.0.1 under a new package name. The package includes the `siren` command, JavaScript modules, declarations and WebAssembly. Once installed, it needs no compiler, Pele installation or runtime npm dependencies. The [local archive guide](ACCESS.md) works before publication.

The [follow-up measurements](OPTIMISATIONS.md) cover the current implementation and the latest Trident rerun. The results below describe the original preview.

## What we tested

[83dadf9](https://github.com/adewale/siren/tree/83dadf9edf4058dcd8a0338658d0fb6674742ff9) produced the same 2,219,926-byte archive from a clean local clone and the working checkout. The 77-file package has SHA-256 `64608228a078aacbe1e1dc10b3d3f9061303f4c76a6514d18d26cfa8ef656130`. An offline npm dry run reproduced its complete file inventory and integrity hash. Registry credentials were unavailable.

* **Pele.** The [43-suite replay](data/performance/preview/replay.json) had identical observation digests to the reviewed baseline. All 113,532 acceptance decisions agreed with Pele 1.13. Of 66,804 drawings, 65,548 matched byte for byte. The [remaining 1,256 differences](verification.md#what-makes-strict-comparison-fail) account for 232 inputs. Separately, 50 of 4,698 option observations differed. These are known limits on compatibility.
* **Consumers.** Linux installs passed on Node 22.23.4, Node 24.19.0 and Bun 1.4.2. The [Node 24 and Bun comparison](data/performance/preview/access-compatibility.json) agreed on all 7,915 decisions and 7,146 successful outputs through both JavaScript entries. One malformed JSON message differs by runtime. Pele has the same wording difference.
* **Trident.** [Drawing Correctness](data/performance/preview/drawing.json) scored 126 of 127. The ZenUML case remains unsupported. All 126 successful SVG hashes and every case verdict matched the previous build. This checks labels. Geometry has separate controls.
* **Browser timing.** [Trident DaveBench](data/performance/preview/trident-time.json) measured a median **668.8 ms SVG** and **10.13 s PNG** over three runs each. Every run completed 1,306 of 1,342 inputs with the same 36 failures and zero timeouts. The [previous campaign](COMPACT.md#trident-browser-exports) recorded 641.3 ms and 10.12 s. The new SVG median was 4.3% higher. These are separate runs, so the difference cannot be attributed to a particular code change. No peers were retimed for this candidate.
* **Browser updates.** [Chromium](../tests/dom.mjs) tested tighter limits, nested configuration changes, hidden drafts and output budgets during fitting. A [separate regression](../tests/mount-sanitize.mjs) checks both callbacks and DOM mutations after an interrupted drawing.

### Reproduce locally

Run the package checks locally with the [build toolchain](USAGE.md), Chromium and Bun. From a clean checkout, run the following commands.

```sh
npm ci --ignore-scripts
npm run test:preview
```

The [archive test](../tools/test-archive.sh) writes `dist/ade_oshineye-siren-0.0.2.tgz`. Each consumer verifies that the supplied bytes match the build. It checks the CLI, README, imports, types, browser behavior and [cross-runtime outputs](../evaluation/access.mjs). To check an additional Node version, use the [consumer override](ACCESS.md#reproduce-the-runtime-checks).

For changes to rendering, use `npm test` and then `bash tools/test-archive.sh` in that same checkout. This reuses the freshly built module. The [replay](verification.md) records the strict result and checks every observation against the reviewed baseline. Use `npm run verify` if you want a failing exit status for intentional differences too. The project plan and saved benchmark reports have independent checks.

The [compatibility limits](verification.md#feature-coverage) include deliberately different SVGs, partial model editing, some render options and unsupported ZenUML. Keep the original Mermaid text. Use `--check` when the only output you want is a diagnostic. Saving a drawing already runs the renderer once.

## Where it would go

The preview is `@ade_oshineye/siren@0.0.2` on public npm with the `next` tag. A matching [GitHub release](https://github.com/adewale/siren/releases) can identify the source, archive checksum and compatibility notes. Native binaries, separate WASI downloads and the experimental Node addon are independent distribution decisions.

## Current candidate

Version 0.0.2 renames the package from `@adewale/siren` to `@ade_oshineye/siren`, the npm scope that the publishing account owns. 0.0.1 went out on GitHub only and keeps its original name. The renderer is unchanged, so the results below come from the 0.0.1 source.

The [fixes after the tested archive](../CHANGELOG.md) change its contents, so the SHA-256 above does not identify this candidate. The [macOS run](verification.md#macos) covers that source, including offline installs on Node 24.22.3, Node 26.13.1 and Bun 1.4.4. The [GitHub release](https://github.com/adewale/siren/releases/tag/v0.0.2) records the checksum of the published archive.

On Linux we compared the 0.0.1 release branch with the previous `main` in one container with Debian 13 on ARM, Node 24.19.0 and Chromium 156. All 43 suites gave identical results on both, so the fixes changed no drawing in the comparison. `npm test` itself stopped at the reviewed Chromium digests, which came from Chromium 154 on x86-64. Two more browser drawings differ from Pele in width in that container, a CJK flowchart and a generated sequence diagram. They differ on the previous `main` too.

## Before publishing

1. Confirm npm scope ownership, registry history, rights to publish and authorization to release. The three manifests agree on 0.0.2, which sorts below the earlier private 0.1.0 development versions.
2. Remove the private guard only for an approved release. Rebuild and test that final archive. Review its contents, [license notices](USAGE.md#choose-a-build) and SHA-256. Run an npm publication dry run against those exact bytes.
3. Publish the reviewed tarball with an explicit `--tag next`, because npm ignores `publishConfig.tag` for a tarball. Then tag the same source and test a clean installation by version. Keep the checksum, release notes and deprecation procedure. Published npm versions cannot be reused.

## Filtered SVG performance

With both links and images disabled, Siren can skip tracking SVG groups when neither links nor ticket styling requires it. The [paired experiment](data/performance/preview/project-svg.json) isolated that change before the browser lifecycle fixes. Three runs each alternated the two builds over 16 pairs of passes through 522 diagrams, after three warm-ups. [The harness](../evaluation/project-svg.mjs) checked every returned field outside the timed regions.

| Mode | Median paired time change | Faster pairs |
| --- | ---: | ---: |
| Filtered, forced fresh parse | −5.2% | 34/48 |
| Filtered, repeated | −14.6% | 41/48 |
| Ordinary repeated render | +1.6% | 22/48 |

The unfiltered control moved in both directions across runs. There is no evidence of a general speedup. A separate experiment skipping preprocessing for more diagram types produced identical output but no consistent parse win, so the shortcut remains limited to plain flowcharts. The CLI also omits implicit link and image flags that previously prevented eligible sources from using the fast path.

## Remaining performance work

* [Cold startup and portable bytes](PERFORMANCE.md#where-first-draw-time-goes) still cost more than the original targets. Measure generated code and the grammar separately before removing code or changing compression. Static pages can ship the SVG alone.
* [Compact graphs](COMPACT.md) avoid repeat parsing for eligible flowcharts. Other shapes and families can still pay for both grammars. Preserve errors and callback order when extending coverage. The retained graph test cost another 320 KiB of WebAssembly capacity.
* [Presizing and packed scratch storage](SHARED-MODEL.md) helped selected paths. The arena trials favored keeping the existing representation. Keep checking peak process memory on native builds.
* [PNG conversion](PNG.md) was profiled separately. Browser SVG export and first visits still favor Ondine in the [recorded comparisons](../README.md#how-siren-compares). No new all-engine ranking follows from a local improvement.

## Earlier archive evidence

Each [historical report](../evaluation/check-reports.mjs) compares its own artifact. These are the previous development archives.

| Study | SHA-256 |
| --- | --- |
| [path](data/performance/path/access-compatibility.json) | `9f33fb8637ddcd272057979716a3cb49dc79edad0930f93a9aa7c8fd70359ab9` |
| [four](data/performance/four/access-compatibility.json) | `0e7cf8c0ebd7d33e42113a80e07b68960a0cc3a753c4f345887d1c8e48d9d24d` |
| [seven](data/performance/seven/access-compatibility.json) | `1fa9b8f945128559b93bdde894595ad1c85d89486ed37bb3f491d25845cc66cb` |
| [current](data/performance/current/access-compatibility.json) | `f495fe88c26de1aab905af215146f69e41c2917290e30c49b1a61806e505f3d3` |
