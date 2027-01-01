# Flowcharts from a single validated graph

[Renderer 37a6143](https://github.com/adewale/siren/tree/37a6143c6cc4b37a1753e8a1d6c2510ef70933cf) · [Previous measurements](PERFORMANCE.md) · [Tests](../tests/flow-model.mjs)

The JavaScript binding used to validate a flowchart and then ask Blood to parse the graph again. It now sends the ordered node, edge, group and style fields to [Blood](../src/diagrams/flow_model.blood). That builds the same typed `FlowGraph` as the native parser. Both paths apply label and direction edits before measuring and share layout, fitting and SVG output. Source text still supplies the header, configuration and diagnostics.

The [binding](../js/model-source.mjs) captures the fields before exposing the mutable public model. Parallel edges keep both their ordinal and ID. A changed label cannot rename a sibling. A structural change still requires a new parse. Successful default source validations may retain the immutable packet in the existing FIFO. Source and packet share the 262,144 UTF-16 unit budget. Custom providers cannot supply a packet.

## Where the second parse was removed

The [comparison](../tests/flow-model.mjs) disables the separate simple-source shortcut and preview hits. It loads an independent copy of the same release with just graph transfer disabled and compares the complete source and parsed results. A [native property](../src/diagrams/flow_model.blood) supplies an invalid graph body alongside a valid packet. It checks that both unchanged and edited results match the native source path and malformed packets fail.

| Input set | Accepted flowcharts | Used validated graph | Retained source path |
| --- | ---: | ---: | ---: |
| Pele documentation | 114 | 106 | 8 |
| Trident drawing | 72 | 70 | 2 |
| Trident benchmark | 285 | 267 | 18 |
| Mermaid 13 | 620 | 493 | 127 |
| Upstream examples | 286 | 228 | 58 |
| **Total** | **1,377** | **1,164** | **213** |

These counts include repeated examples across suites. Ordinary simple-source renders can already skip construction of a JavaScript graph. The table measures the full grammar path. The other 213 inputs still use the source parser for reasons including clicks, direct styles, nested groups, media, entity handling and ambiguous arrows. For example, the public model can lose the tail of a reverse arrow. The binding chooses the path before drawing. It never retries a rejected packet as source. Native callers and the standalone factory already have one parser.

## Memory experiments

We kept two changes with measurable allocation benefits. They were evaluated independently against the previous code. The figures cannot be added together to predict peak process memory or latency.

* The [pre-sized SVG writer](../evaluation/writer-trial/README.md) appends the layers directly into the final document. It cut cumulative heap bytes requested for 139 graph examples from 4,472,314 to 4,083,834 (8.7%). The saving across all 522 documents was 1.8%.
* The [packed alignment table](../evaluation/arena-trial/README.md) records member order in a single array. On 522 documents, heap calls fell from 128,495 to 127,528 and buffer copies from 5,400 to 5,168. A five-node state model and a deliberately broken update check that group membership survives joins.

We left the scoped arenas in the experiment. On the same 522 inputs, using arenas instead of equivalent fixed heap buffers reduced calls from 127,528 to 122,486. After three passes the browser still held 1,638,400 bytes of linear memory compared with 589,824 bytes for each of the other builds. Neither the writer nor the packed table produced a repeatable native speedup.

## Compatibility

Two independent checkouts built [37a6143](https://github.com/adewale/siren/tree/37a6143) with Blood 0.0.30. Both passed 632 native tests and reproduced the [previous observations](data/performance/shared/replay-check.json) for every one of the [43 suites](data/performance/shared/replay.json). The reviewed run passed. The unfiltered comparison with Pele remains at **112,276 of 113,532** strict matches (98.89%). The 1,256 existing drawing differences span 232 distinct inputs. No acceptance decision changed. [The compatibility record](verification.md#what-makes-strict-comparison-fail) explains the remaining differences.

The embedded browser entry grew from 1,450,295 to 1,456,013 bytes. Node gzip at level 9 went from 942,880 to 946,001 bytes (+0.33%). The standalone WASM grew from 2,385,696 to 2,392,758 bytes.

## Trident drawing checks

* [Drawing correctness](data/performance/shared/drawing.json) produced **126 correct labels in 127 cases**. All 126 successful SVGs were byte-identical to 35b6d48. Of those, 122 matched Pele exactly. Both renderers lack ZenUML, the one missing drawing.
* Among the successful drawings, all 75 assessed topology checks and all 91 assessed layout checks passed. The other 51 and 35 respectively were unassessed or inapplicable. The [extended observer replay](data/performance/shared/observer-replay.json) still timed out after 60 seconds on one large flowchart. That result stays unassessed.
* All [72 flowchart layout measurements](data/performance/shared/trident-layout.json) had the same aggregate metrics as before. The [visibility observer](data/performance/shared/trident-visibility.json) covered 67 drawings, with 58 unassessed, one missing drawing and one observer error.
