# Model edits and provider lifetime

The independent audit used “Find implicit state machines in this codebase. Map their states and transitions, and flag any invalid states, races, or lost updates.”

## Reproduction

At b00c499 parsing the following text produces two edge objects with the same generated ID, `L_A_B_C_0`.

```js
const graph = api.parse('flowchart LR\nA_B --> C\nA --> B_C')
graph.edges.reverse()
graph.edges[0].text = 'Edited'
const drawing = api.render(graph)
```

The old binding assigned the caption by its current array position. Siren placed “Edited” at y = 36.9 on the first authored edge. Pele placed it at y = 124.9 on the second. The new binding rejects reordering with a semantic diagnostic and tells the caller to parse the revised source. Updating either original edge in place works independently. The executable checks in [model-capabilities.mjs](../tests/model-capabilities.mjs) cover both edits and restoration alongside validation failures and nested registration.

## Correspondence

* Parsing attaches a retained source and original provider in [registry.mjs](../js/registry.mjs). A model render uses this provider throughout its life. In the model the initial provider is 1. Registering provider 2 changes only future parses and resets validation reuse.
* [sourceShape and unchanged](../js/model-source.mjs) track array order, Map iteration, references and source-backed fields. Supported caption changes are independent of the recorded structure. [flow_edits](../src/diagrams/flow_render.blood) checks the ordinal and ID against the freshly parsed graph. The model deliberately considers two different edges with an identical ID. Only the reference order can distinguish a reversal. With the guard active, an unsupported draw leaves the previously published result intact.
* A source render proceeds through preparation, an optional nested registration, then success or failure. Only a success in the same registry generation publishes a new validation. No shared worker memory is involved. Reentrant user code can replace a provider while a synchronous draw is outstanding. The generation check prevents publication of a stale validation.

## Scope and result

The finite model starts with one parsed model, two binary-valued labels, either edge order, one source key, one pending validation and at most one registration. It allows arbitrarily repeated edits and restorations within those bounds. Draw snapshots are atomic. This abstracts away label encoding, source syntax, scheduling, layout and SVG bytes. It does not prove correctness of the parser, arbitrary getter side effects, cache eviction across multiple keys or arbitrary recursive validation.

Run `node_modules/.bin/everystate -json -config verification/ModelEdits.cfg verification/ModelEdits.tla` and repeat with `ModelEditsBroken.cfg`. The positive check exhausted 224 distinct states at depth 10. The negative control disabled order validation, allowing a reorder, a single edit and a draw to violate `PreserveIdentity` at depth 4 with exit 12.
