# What a 0.0.1 preview would require

Siren is a working development build. **It is not ready to publish as 0.0.1.** A preview can explicitly support the reviewed subset and list known differences. A claim of complete Pele parity would be inaccurate. Neither a release nor a public npm install currently follows from running the tests.

## What we tested

The [latest installation test](data/performance/four/access-compatibility.json) used one 76-file `adewale-siren-0.1.0-dev.0.tgz` with SHA-256 `0e7cf8c0ebd7d33e42113a80e07b68960a0cc3a753c4f345887d1c8e48d9d24d`. Offline npm and Bun consumers passed. All 7,915 decisions and all 7,146 successful results agreed. One malformed JSON error message differed by runtime, as in Pele. Only README.md differed from the [timed archive](PERFORMANCE.md#trident) built at [35b6d48](https://github.com/adewale/siren/tree/35b6d48). Check the exact release archive again after any packaging or version change.

The [previous installation test](data/performance/seven/access-compatibility.json) used a single 76-file `adewale-siren-0.1.0-dev.0.tgz` with SHA-256 `1fa9b8f945128559b93bdde894595ad1c85d89486ed37bb3f491d25845cc66cb`. Both npm and Bun installed it offline. The two JavaScript entry points agreed on all 7,915 decisions in both runtimes. One malformed JSON message varied by runtime. The [Trident and timing archive](PERFORMANCE-cdfb11e.md#trident) from [cdfb11e](https://github.com/adewale/siren/tree/cdfb11e) contained identical runtime files. Only README.md, COMPATIBILITY.md and package.json changed. Run [the archive checks](ACCESS.md#reproduce-the-runtime-checks) again on any release build, including a change of version.

The earlier [installed package check](data/performance/current/access-compatibility.json) at [a487480](https://github.com/adewale/siren/tree/a487480) reproduced the same runtime outcomes as the timed archive. Two local packs produced the same 76-file tarball, named adewale-siren-0.1.0-dev.0.tgz. Its SHA-256 was f495fe88c26de1aab905af215146f69e41c2917290e30c49b1a61806e505f3d3. The README and CLI source were the only two files whose contents differed from the [earlier Trident archive](PERFORMANCE-16bd565.md#trident). Both contained the same renderer. Neither is a 0.0.1 release.

## Where it would go

* The proposed JS library and the `siren` and `siren-compile` commands would ship together as `@adewale/siren@0.0.1` on the public npm registry, initially with the `next` tag. The proposed name returned no public listing during this review. Verify scope ownership, previous private versions, access and publishing rights.
* A signed or annotated `v0.0.1` tag and [GitHub Release](https://github.com/adewale/siren/releases) would identify the same source. Offer a prebuilt command for each tested target, starting with Linux x86-64, the npm archive, web and WASI assets, checksums, licenses and a brief compatibility statement. An npm user should not need a compiler. Keep untested platforms and the optional Node-API binding outside the initial promise.
* [Trident PR 109](https://github.com/adewale/trident/pull/109) concerns the evaluation adapter. Its reviewed versions identify specific revisions and artifacts. A new archive requires independent review even if only the package metadata changed. Benchmark results do not publish software.

## Before publishing

1. Decide what the preview promises. State which APIs, versions of Node and Bun, operating systems and browsers have been tested. Document the [strict SVG differences](verification.md#what-makes-strict-comparison-fail), option differences, edit limits and the excluded ZenUML family. Keep [missed performance goals](PERFORMANCE.md) visible.
2. Align `package.blood` (currently 0.1.0), `package.json` and the lockfile (0.1.0-dev.0) with the proposed version. **0.0.1 sorts below both.** Check any existing consumer pins. Update the changelog, sample archive names, CLI version, README and [consumer instructions](ACCESS.md) together. The npm package is deliberately marked private today.
3. Retain the [MIT license](../LICENSE) on original work and all [third-party notices](USAGE.md#choose-a-build) for the bundled grammar, toolchain and Unicode data. Check the contents and scope of the exact release archive. Confirm rights for each redistributed asset before publishing.
4. In two clean checkouts use the pinned tools, fixed clock and locked dependencies. Run `npm run plan -- --complete` and the separate unfiltered `npm run verify`. Verify the expected failure fingerprints, the model controls and per-runtime output. Independently run the portable, WASI, browser and native samples. Use the actual packed release candidate in Trident.
5. Once a release is authorized, make the intended package publishable. Pack once from the reviewed source. Install those exact bytes in empty npm and Bun projects, test types, imports, stdin, file output, error codes and discovery, then verify the registry dry run. Record hashes for every public file. Use local commands. No GitHub Actions are required.
6. Publish **the reviewed tarball** with public access and the chosen dist-tag, attach the reviewed binaries and checksums to the release, and verify installation by version from a clean project. Keep the tarball and a withdrawal or deprecation plan. Do not rely on republishing a used npm version.

## What earlier work missed

The [session review](SESSION-REVIEW.md) maps earlier requests to the remaining work, including access paths and incomplete model editing. The new native scene tools do not make the npm package a general-purpose diagram editor.

| Gap | Current disposition |
| --- | --- |
| Completion was attached to experiments and silently omitted follow-up dependencies | [Plan checks](../tools/plan.mjs) include follow-ups. [Outcomes](PERFORMANCE.md) keep the original eight thresholds. |
| The first and last warm passes changed the winner | Keep both, plus a paired old renderer and a distinct-input browser pass. Compare delivered bytes on the actual entry point. |
| The feature count concealed syntax coverage | Replay the [upstream suite](verification.md) and [compare the same examples to Blood’s Mermaid](BLOOD-MERMAID.md). Matching decisions alone misses wrong paint and geometry. |
| An npm archive was mistaken for a normal installation path | An offline tarball, CLI alias and structured [agent interface](ACCESS.md) work. Registry installation, prebuilt downloads, model serialization and MCP are still absent. |
| The quick build could package a stale capabilities file | [Build-time check](../tools/model-capabilities.mjs) regenerates descriptors in memory. Negative tests reject stale descriptors and unexpected or missing model declaration files before packaging. Empty input paths and incompatible discovery flags are usage errors. |
| Duplicated state transitions and CLI logic | We shared directional assignment, neighbor sorting, semantic error assertions and the installed command implementation. The [scan](../tools/duplicates.mjs) found three exact blocks totalling 27 repeated lines before the cleanup and zero afterwards. It ignores blank lines, indentation and whole-line comments and requires eight lines and more than 155 characters. It cannot detect every semantic duplicate. |
| The exact scan missed similar code with different names | Shared [SVG groups](../src/svg/groups.blood), [caption normalization](../src/text/captions.blood), flowchart marker selection, collapsed groups and [package installation](../tests/installed.mjs). Kept independent benchmark verification separate. The expanded scan covered 427 files and found no exact blocks over its threshold. |
| Archive checks rebuilt independently | [Both consumers](ACCESS.md#reproduce-the-runtime-checks) can now verify a supplied tarball. A mismatch aborts before installation. Ordinary npm packing rebuilds the web bundle. Script-free packing still requires an explicit build. |
| Pinned research had aged | The older 27-build study remains a historical comparison. We repeated the active peers, kept both compiler controls and removed delivery claims drawn from an older module. Run [the upstream sync checks](USAGE.md#track-pele) when changing the Pele pin. |
| Evidence of a label is weaker than evidence of a correct drawing | Keep topology, visible connector and geometry observations alongside label credit. A timeout is unknown. Do not silently promote it to a pass. |
