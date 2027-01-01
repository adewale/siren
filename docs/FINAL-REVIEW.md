# Final independent reviews

The reviews used the [measured candidate](RELEASE.md) and a separate checkout for each change. Timing was stopped before the fresh installed-consumer checks. No registry publication or hosted workflow was used.

## Compatibility

- Recomputed the proposed delta and matched the stored digest. The 208 observations span 35 records and 31 distinct sources. Three architecture drawings already differed on six interfaces. This accounts for 18 of the 208 changes. None of the changes was a rejection.
- Counted 153 records with headless-only differences, covering 712 observations. Restoring the reference font advances reproduced Pele's entire SVG on all 712. See [the control](../tests/measure-control.mjs) for stream handling.
- The initial review overstated Pele's retry collision on one pinned diagram and undercounted the affected paths in issue 138. The retry drawing in the grid suite is clear in both implementations. The separate [fan-out case](AGENTIC-MERMAID.md#drawing-geometry) collides in Pele. The architecture reproducer includes three paths, six crossings and five distinct unrelated services.
- Nine changed Canvas outputs differed from their headless versions outside Sankey. Their [focused replay](../tests/canvas-geometry.mjs) now checks terminals, routes and captions against actual browser output. The [ribbon validator](../tests/bands.mjs) checks changed Sankey outputs directly, including edits. Six deliberately corrupted [Agentic observations](../tests/agentic-assertions.mjs) fail the verification.

## Timing and resource use

- Independently recomputed 581 process medians and peak RSS samples across the three panels, reconstructed the 35 input digests, and checked 34 deployment files. The Node-only sample adds 32 fresh processes. Its reported first call follows module file hashing, so it cannot measure startup on an empty filesystem cache.
- Verified the shuffled and distinct input sets against all 1,342 sources and checked failure identities in 25 browser samples. The reported transfer size includes a fixed estimate for headers. Actual compressed payload bytes are shown separately.
- Checked the order sensitivity of the seven timed Node passes. Ondine beat the Linux binding on five of eight seventh passes. The [report](BENCHMARKS.md) gives the first pass, final pass and median together. Results from the two 247-document panels remain separate.
- Repeated Trident's label observation at the default deadline on an idle machine. The [same 126 SVGs](TRIDENT.md) gave one more label pass. The first timeout is retained.

## Installation

Installed the private tarball offline in an isolated Node 24 application. The package contained 74 files and zero runtime npm dependencies. Ran the README example, CLI, pie and graph edits, entry point checks and consumer type checks. A second clean application reproduced the examples.

Four findings led to changes. The guide now distinguishes installed commands from checkout-relative paths and specifies the tested Node series. The [declarations](../js/siren.d.mts) accept the optional message and typed diagnostic fields supported by SirenError. Invalid compiler flags and missing values return exit code 2, with no partial SVG or Node stack. The [package test](../tests/package.mjs) includes both invalid cases and the installed static compiler.
