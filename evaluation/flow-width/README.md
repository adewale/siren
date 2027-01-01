# Skipping paint for rejected flowchart widths

This experiment keeps the renderer unchanged outside a temporary directory. Run from a Git clone with [16bd565](https://github.com/adewale/siren/commit/16bd565343064c7f134cd69a70dd234103a292dd) in its history, Python 3.12+, Git and the native Blood 0.0.30 toolchain.

```sh
python3 evaluation/flow-width/compare.py
```

The script extracts the pinned Blood package, applies [the experiment](trial.patch), runs focused properties and builds an instrumented native test. It compares the original width selector and the trial using the same lower-level renderer and the [first issue 142 fixture](https://github.com/adewale/siren/blob/16bd565343064c7f134cd69a70dd234103a292dd/src/diagrams/flow_issue_tests.blood#L3-L7). It checks final SVG equality, attempted widths, the sequence and arguments at the headless measurement hooks, and the [recorded counters](results.json).

| Available width (px) | Complete SVG bytes before | Complete SVG bytes after | Selected SVG bytes | Text hook calls in each |
| ---: | ---: | ---: | ---: | ---: |
| 96 | 7,025 | 4,492 | 2,245 | 258 |
| 304 | 9,293 | 6,922 | 2,430 | 352 |
| 342 | 9,242 | 6,868 | 2,376 | 348 |
| 960 | 2,247 | 2,247 | 2,247 | 74 |

At 304 px the natural and compact widths were 514 and 494 px. The first wrap reached 328 px. That width guided the next wrap, but the 2,371-byte drawing could never win. The trial skipped its paint and returned the same 262 px drawing.

The idea comes from [Blood’s Mermaid layout](https://github.com/anomalyco/blood/blob/c28f09053cb2fdabfd3bd6ee6aa8222ad3614309/pkg/mermaid/layout.blood#L149-L170). Siren’s trial keeps the existing fit order. A compact draft must beat its predecessor. A wrap must also fit. Only flat flowchart retries can skip serialization. Unresolved markers, groups, inline edge objects and fallback renderers retain ordinary paint. Caption measurements run in their original order.

The byte totals count completed SVG strings, including the selected drawing. They exclude intermediate buffers, measurement work and label fragments. This one fixture establishes neither a speedup nor a reduction in peak memory. Before adopting the patch, measure realistic width distributions and bundle size, and test browser callbacks, including errors from custom measurement, math and icon handlers.
