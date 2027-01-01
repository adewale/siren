# What a passing check establishes

Run `npm test` for reviewed behavior and `npm run verify` for unmodified upstream comparison. Both rebuild locally. A difference on the strict path is still a difference even after an independent test establishes a correction.

| Question | Evidence | Disqualifying result |
| --- | --- | --- |
| Did we render the same inputs? | Ordered IDs, source and option hashes, original code units for invalid strings, per-host clocks and edit seeds | Missing host, duplicate or substituted case |
| Did both accept or reject? | Decision pairs, including the native UTF-8 transport | One-sided rejection, trap, unclassified error or partial SVG |
| Do public calls agree? | Type names, detection, support, links, dimensions, model checks and diagnostics including message, source snippet and position | Any unreviewed change |
| Does the diagram convey the intended meaning? | Independently specified identities, edges, labels, groups and accessible names | Lost, reversed, duplicated or hidden content |
| What did the browser paint? | Transformed geometry and pixel samples at fixed scale | Missing ink or required clearance. Spacing preferences are advisory |
| Are SVG bytes identical? | SHA-256 for both outputs including accessibility markup | Any changed byte fails strict verification |

Use [issue reproductions](UPSTREAM-ISSUES.md), [Agentic Mermaid probes](AGENTIC-MERMAID.md) and [measurement controls](../tests/measure-control.mjs) independently of the snapshots. A reviewed exception covers only its actual inputs and hashes. CLI and WASI do not expose JS source locations. Report distinct input results alongside workload frequencies.

## Reviewing a change

Keep the previous run directory. Run `npm run regression` and then `node evaluation/replay-delta.mjs OLD_DIRECTORY`. Inspect the changed source IDs and reproduce every new drawing independently. Review both the delta and its property tests before editing any pin. The inspection command writes a proposal under ignored `dist/` only. Neither verification command updates the reviewed observations. Every row is pinned, including matching drawings and shared rejections. Artifact hashes are checked against the local files before and after collection and when reading the report.

The original b00c499 reports retained only the mismatches in detail. They cannot certify that historical matching hashes stayed unchanged. The first complete replay uses the frozen binaries in [baseline.json](data/baseline.json). Source revisions that predate this migration are historical measurements.

## Trident review

[PR 109](https://github.com/adewale/trident/pull/109) adds a separate [drawing visibility observer](https://github.com/adewale/trident/blob/2c2e84e/docs/drawing-visibility.md). Four qualification controls cover an intact edge, a covered head, clipping and a reversed path. The observer binds retained drawing hashes, checks structural direction, and measures changed pixels when individual strokes and arrowheads are removed. Missing ink, conflicting topology, unsupported structure, missing output and observer errors are distinct results. An ink test cannot by itself identify the cause of an overlap. The new command leaves the original rankings and label verdicts intact. A timeout stays unknown even if an independent replay can read the labels.

The [adapter review](https://github.com/adewale/trident/commit/2e0df3ef766f06a89a5445261f6981f31126c92a) accepts the tested 0711abf module and rejects combinations of a known revision with the wrong bytes. Local packaging, model and visibility runs are independent of registry publication.
