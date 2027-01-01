# Siren and Pele 1.13.0

[Candidate 9134a70](https://github.com/adewale/siren/tree/9134a70d9b19d9623b2e4f630064312d4d40022c) is an unpublished development build. The reference is [Pele 1.13.0](../upstream.lock). [Trident PR 109](https://github.com/adewale/trident/pull/109) accepts this exact archive and revision for the reviewed public model adapter. All comparisons ran locally.

| Artifact | SHA-256 |
| --- | --- |
| npm archive | `e23be98c5f0e2c051a3c30d5ab095e56c75402ec451bc9de23a61be1fef1614b` |
| Embedded ES module | `b074dbb5cfaef3df57276f11f1714018391fd680310f72ec1435f013b16fe8b9` |
| Browser WASM | `22c6e22c4e8a58123d1085c9db9c2bdf627dfa27061974e3e939355310c9f286` |

## Visual comparison

The [documentation gallery](comparison.html), [retained Trident drawings](drawing-comparison.html) and [six-engine gallery](ports.html) open locally in a browser. Download the HTML to use the controls.

| Sample | Exact SVGs | Identical rasters | Reference text tokens retained |
| --- | ---: | ---: | ---: |
| [Documentation](data/matched/visual.json) | 522/522 | 522/522 | 7,331/7,331 |
| [Successful Trident drawings](data/matched/drawing-visual.json) | 126/126 | 126/126 | 1,091/1,091 |

Chromium 154 rasterized both sides independently on white at a shared scale, within 960 × 640. No pixels differed. The two blank pairs have a source explanation. One Gantt example sets a tick interval and weekday without tasks. One flowchart contains just the header. Both have zero reference text tokens.

Siren reproduces Pele's spacing, typography, rounded contours and muted palette. Ondine's darker outlines give groups more emphasis, with a width penalty on the reviewed workflows. The [comparison with Ondine, Go, Dart and Rust](PORTS.md) gives the examples, sizes, exact match counts, engineering changes and dependency inventory.

## Independent Trident observations

The [drawing comparison](data/matched/drawing.json) pairs the same 127 case IDs, source hashes and assessment profiles. All 126 returned SVGs were byte-identical. Both engines rejected the ZenUML checkout diagram. The table gives the identical counts for each engine. It keeps missing output in the all-cases denominator.

| Observation | Pass | Failure including missing output | Unknown or unassessed | Inapplicable |
| --- | ---: | ---: | ---: | ---: |
| Labels | 125 | 1 | 1 | 0 |
| Topology | 72 | 2 | 41 | 12 |
| Layout | 89 | 1 | 36 | 1 |

* **Label readability.** Eight retry captions occupy the same space in `drawing:90e78c1ed707e7e4`. A text extraction check alone gives misleading credit. Both receive an unknown verdict for overprinting.
* **Edge semantics.** In `drawing:e54c4b6195e240be`, the two nodes Top and Bot have the correct captions. Trident flags painted relationships and marker ownership on parallel bidirectional and dotted edges. This is the one measured topology failure among correctly labelled drawings.
* **Coverage.** The other structural failures reflect the shared ZenUML rejection. In a separate [layout observer run](data/matched/trident-layout.json), the 13 metrics had between 5 and 67 jointly assessed inputs. All paired values agreed. One crossing was counted on each side across 61 assessed cases. Zero observed differences cannot account for the cases that were never measured.

The PR adds paired coverage counts, explicit empty-route handling, checks for overprinted labels, and a distinction between proven connectors and potential glyph outlines. It records when and where observers time out. Replaying one large retained Pele SVG with a 60-second budget recovered the label observation. Structure remained unassessed even at 180 seconds. Further work on Trident should measure time by structural check and narrow the expensive contour comparisons without changing the original verdicts. Extend the geometry profiles where many cases remain unassessed. Keep the original retained outputs for comparing observer revisions.
