# Siren 0.1.0 candidate checks

Run [the release workflow](RELEASE.md) to reproduce the checks. The observations below apply to this Linux x86-64 build. [Comparison results](../evaluation/RESULTS.md) separately report differences with Pele, Mermaid parser probes and native Blood Mermaid measurements.

| Surface | Observed result |
| --- | --- |
| Blood | The workspace passed `blood check`. All 647 native tests passed with zero skips or refusals. A separate application with empty capabilities rendered a flowchart and caught a negative pie value. |
| Native command | A standalone Linux executable and an extracted copy passed the CLI suite with an empty executable search path. Cases include invalid UTF-8, existing destinations, conflicting writers, open pipes, JSON errors, five schematic families and limit recovery. |
| npm | The 959,805-byte tarball installed offline outside the checkout. The single embedded WASM image matched the Blood build. The ESM file was 1,266,413 bytes and 952,929 bytes gzipped. TypeScript with and without DOM declarations, Node 24.19, Bun 1.5 and offline Chromium passed. |
| Cross-host rendering | All 33 [family examples](../tests/families.json) produced identical SVG in the command, embedded WASM and WASI. Invalid input wrote no partial SVG. |
| Site | The installed release archive supplied the worker. Local browser tests at `/siren/` passed all nine examples, mobile and desktop layouts, theme changes, local files, preview recovery, worker deadlines, stale replies and decodes, zoom and exports. |
| Geometry | Three oriented arrow tips survived a pair of bidirectional and reverse links. All Sankey ribbons stayed inside the source bar with weights up to 1,000,000 to 1. |

## State and failure checks

Independent reviews traced the ownership of input buffers, per-call counters, command outputs, pending worker replies, previews and export snapshots. Each model has a deliberate negative control. These results verify the models under their documented bounds. Direct tests exercise the corresponding state transitions in the implementations.

| Model | Reachable states | Depth | Broken configuration |
| --- | ---: | ---: | --- |
| [EditorPreview](../verification/EditorPreview.md) | 1,300 | 12 | FreshPreview at depth 4 |
| [CliOutput](../verification/CliOutput.md) | 62 | 7 | NoClobber at depth 7 |
| [RenderWork](../verification/RenderWork.md) | 108 | 6 | BudgetConserved at depth 3 |

The CLI creates output only after a successful render. An I/O failure after file creation can leave a partial new file. Untrusted input still requires a host deadline and independent memory bounds. Text diagrams fall back to connection lists when the available grid cannot preserve the layout.

The [earlier acceptance criteria](https://github.com/adewale/siren/blob/8d352de134c65ef95a4d63594e98f416e9b2c3fc/docs/ACCEPTANCE.md) belong to the retired dual-parser implementation.
