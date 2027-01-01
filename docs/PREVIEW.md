# Siren 0.0.1 npm preview

The candidate is private and unpublished. It includes the `siren` command, JavaScript modules, declarations and WebAssembly. Once installed, it needs no compiler, Pele installation or runtime npm dependencies. The [local archive guide](ACCESS.md) works before publication.

## What we tested

Run the package checks locally with the [build toolchain](USAGE.md), Chromium and Bun. From a clean checkout, run the following commands.

```sh
npm ci --ignore-scripts
npm run test:preview
```

The [archive test](../tools/test-archive.sh) writes `dist/adewale-siren-0.0.1.tgz`. Each consumer verifies that the supplied bytes match the build. It checks the CLI, README, imports, types, browser behavior and [cross-runtime outputs](../evaluation/access.mjs). To check an additional Node version, use the [consumer override](ACCESS.md#reproduce-the-runtime-checks).

For changes to rendering, use `npm test` and then `bash tools/test-archive.sh` in that same checkout. This reuses the freshly built module. The [replay](verification.md) records the strict result and checks every observation against the reviewed baseline. Use `npm run verify` if you want a failing exit status for intentional differences too. The project plan and saved benchmark reports have independent checks.

The [compatibility limits](verification.md#feature-coverage) include deliberately different SVGs, partial model editing, some render options and unsupported ZenUML. Keep the original Mermaid text. Use `--check` when the only output you want is a diagnostic. Saving a drawing already runs the renderer once.

## Where it would go

The proposed preview is `@adewale/siren@0.0.1` on public npm with the `next` tag. A matching [GitHub release](https://github.com/adewale/siren/releases) can identify the source, archive checksum and compatibility notes. Native binaries, separate WASI downloads and the experimental Node addon are independent distribution decisions.

## Before publishing

1. Confirm npm scope ownership, registry history, rights to publish and authorization to release. The three manifests agree on 0.0.1, which sorts below the earlier private 0.1.0 development versions.
2. Remove the private guard only for an approved release. Rebuild and test that final archive. Review its contents, [license notices](USAGE.md#choose-a-build) and SHA-256. Run an npm publication dry run against those exact bytes.
3. Publish the reviewed tarball, tag the same source and test a clean installation by version. Keep the checksum, release notes and deprecation procedure. Published npm versions cannot be reused.

## Remaining performance work

* [Cold startup and portable bytes](PERFORMANCE.md#where-first-draw-time-goes) still cost more than the original targets. Measure generated code and the grammar separately before removing code or changing compression. Static pages can ship the SVG alone.
* [Compact graphs](COMPACT.md) avoid repeat parsing for eligible flowcharts. Other shapes and families can still pay for both grammars. Preserve errors and callback order when extending coverage. The retained graph test cost another 320 KiB of WebAssembly capacity.
* [Presizing and packed scratch storage](SHARED-MODEL.md) helped selected paths. General arena allocation did not justify replacing the existing representation. Keep checking peak process memory on native builds.
* [PNG conversion](PNG.md) was profiled separately. Browser SVG export and first visits still favor Ondine in the [recorded comparisons](../README.md#how-siren-compares). No new all-engine ranking follows from a local improvement.

## Earlier archive evidence

Each [historical report](../evaluation/check-reports.mjs) compares its own artifact. These are the previous development archives.

| Study | SHA-256 |
| --- | --- |
| [path](data/performance/path/access-compatibility.json) | `9f33fb8637ddcd272057979716a3cb49dc79edad0930f93a9aa7c8fd70359ab9` |
| [four](data/performance/four/access-compatibility.json) | `0e7cf8c0ebd7d33e42113a80e07b68960a0cc3a753c4f345887d1c8e48d9d24d` |
| [seven](data/performance/seven/access-compatibility.json) | `1fa9b8f945128559b93bdde894595ad1c85d89486ed37bb3f491d25845cc66cb` |
| [current](data/performance/current/access-compatibility.json) | `f495fe88c26de1aab905af215146f69e41c2917290e30c49b1a61806e505f3d3` |
