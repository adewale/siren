# Reusing a flowchart in Blood

[Measured renderer a954931](https://github.com/adewale/siren/tree/a954931dd86a1d66f3c56127dbecbb65f2b72248) · [First graph transfer](SHARED-MODEL.md) · [User guide](ACCESS.md)

Use the same imported module for multiple calls. Use a model to edit individual labels or the direction. Reparse the source when adding or removing nodes, edges or groups.

```js
import { parse, render } from '@adewale/siren'

const diagram = parse('flowchart LR\n A[Draft] --> B[Publish]')
const first = render(diagram)
diagram.nodes.get('A').text = 'Reviewed'
const edited = render(diagram, { maxWidth: 360 })
```

Callers own the mutable public object. A second render can reuse the underlying graph. It still runs layout and produces a new drawing. No handle or disposal API is needed. [Supported edits](../js/model-source.mjs) are checked on every call. The [CLI](ACCESS.md) starts a new process for each invocation, so it does not carry graphs between commands.

## What changed

[The first implementation](SHARED-MODEL.md) assembled a second, delimited copy of a flowchart during parse. Blood received the source as well, split the fields, reconstructed a graph and discarded it after drawing. This slowed fresh renders even though it removed a grammar pass.

* **Parse only.** The [registry](../js/registry.mjs) snapshots the original captions, direction and structure. It defers transfer until the first draw. Even an edit before that draw travels separately from the original graph.
* **First draw.** The [encoder](../js/model-source.mjs) writes a directory of UTF-8 byte offset deltas and a string pool. Edges reference node ordinals. Parallel edges keep their own IDs. The [Blood decoder](../src/diagrams/flow_model.blood) checks counts, budgets, offsets, character boundaries and references before accepting the graph. Plain sources send the diagram keyword. Directives, front matter and accessibility text keep the original source available to Blood. Diagnostics refer to the authored text.
* **Redraw.** The [WebAssembly binding](../js/siren.mjs) indexes graphs by the complete immutable packet within a single instance. A default draw borrows the graph. Edits, fitting or custom styling can use a private copy. No measured widths or layout coordinates are retained in the graph. Inline icon and math callbacks bypass retention. Single-use source draws and the optional native addon can use the compact packet without a persistent handle.
* **Limits.** The FIFO holds up to 128 packets and 24,576 UTF-16 units in total. Blood enforces separate [limits on decoded graphs and expanded styles](../verification/FlowHandles.md). If retention is declined the normal one-shot transfer still works. Invalid packets fail. Unrepresentable source constructs, such as ambiguous reverse arrows, take the source route before transfer.
* **Layout.** [Plain graphs](../src/diagrams/flow_attributes.blood) skip empty style resolution while preserving entity decoding, classes, icons and size checks. The [scene builder](../src/diagrams/flow_graph.blood) reserves space for nodes, edges, labels and boxes from the validated counts.

## Bytes sent on a fresh pass

The [instrumented comparison](../tests/flow-model.mjs) requires the same projection decision and full result on each accepted input. It forces the public grammar and bypasses the completed drawing cache. Rows count fixtures, including repetitions across suites. Bytes measure the encoded input to WebAssembly and exclude SVG output.

| Set | Projected / accepted | Old graph bytes | New graph bytes | Old source bytes | New source bytes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Pele docs | 106 / 114 | 11,277 | 6,444 | 9,360 | 3,682 |
| Trident drawings | 70 / 72 | 22,562 | 9,984 | 9,162 | 1,059 |
| Trident timings | 267 / 285 | 40,376 | 23,062 | 32,590 | 13,745 |
| Mermaid 13 | 493 / 620 | 178,215 | 99,390 | 305,445 | 303,691 |
| Upstream | 228 / 286 | 23,443 | 11,845 | 14,811 | 5,978 |
| **Total** | **1,164 / 1,377** | **275,873** | **150,725** | **371,368** | **328,155** |

[Graph data](data/performance/compact/flow-wire.json) fell 45.4%. Including the source, transfer fell from 647,241 to 478,880 bytes (26.0%). Keeping the source path for the other 213 inputs preserves information that the JavaScript model can discard.

## Cost of ownership

The [memory probe](../evaluation/flow-memory.mjs) checks actual WebAssembly calls and output digests. All **918 SVGs matched**. The first 114 examples created 101 distinct handles for 106 draws. Repeating those examples made 106 handle draws, eight source draws and zero new handles. The second pass did not grow linear memory.

The old instance peaked at eight 64 KiB pages. The new one used twelve after the first pass and thirteen after 384 unique small graphs. It stayed at thirteen through 192 longer graphs and a final pass over the examples. The cost was **320 KiB of additional WebAssembly capacity** in this test. [Pages](data/performance/compact/flow-memory.json) include free allocator space and exclude JavaScript heap and other process memory.

[Lifecycle checks](../tests/flow-reuse.mjs) cover eviction by count and length, UTF-8 boundaries, nested measurements, failed draws and edits. [Raw ABI tests](../tests/flow-handles.mjs) force reuse after slot exhaustion. The same numeric handle can occur in two instances. The [Everystate model](../verification/FlowHandles.md) reproduces the failure when the instance check is removed.
