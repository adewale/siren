# Flowchart node updates

A flowchart can mention an ID repeatedly. A shape declaration must preserve
its earlier label, and a label declaration must preserve its earlier shape.

## State audit

* In `src/diagrams/flow.blood`, `flow_parse` alternates node groups and links.
  It expands each pair of groups into edges after checking capacity. Missing
  targets and unfinished delimiters abort the parse. The graph stays local
  until the entire parse succeeds.
* In `flow_node`, a new ID receives a permanent index. Later mentions either
  reference it, update its label, update its shape, or replace both. These
  writes are synchronous. There is no shared mutable state across renders.
* In `flow_ranks`, nodes move from pending to queued to done. A cycle can
  leave the queue empty, so the first unvisited node becomes ready. Already
  processed children are skipped. A node's rank indexes layout arrays, which
  makes rank bounds important. The Blood chain test covers cycle examples.

## Lost update and fix

At `346e3f1`, the input below changed the label from `old` to `A`. A native
Blood test reproduced the loss. Pele kept `old` and applied the new shape.

```mermaid
flowchart LR
  A[old] --> B
  A@{ shape: circle }
```

Commit `84121bc` guards field updates independently. The regression property
in `src/diagrams/flow_tests.blood` checks both kinds of partial update.

## Model scope and replay

Run from the repository root with the locked npm dependencies installed.

```sh
node_modules/.bin/everystate -json verification/FlowNodes.tla
node_modules/.bin/everystate -json -config verification/FlowNodesBroken.cfg verification/FlowNodes.tla
blood test -k "flow metadata"
```

Everystate 0.4.14 checked 181 distinct states for two node IDs and two
nondefault values per field, plus an absent value. Every order and repetition
of these operations is possible. One transition consumes one complete node
occurrence. The model checks storage types, the ID-to-index mapping and
last explicit writes. The broken configuration restores the previous
whole-record overwrite and must exit 12 with `NoLostUpdate` after a label
followed by a shape.

The model assumes valid parsed fields. It excludes the lexer, malformed
attributes, graph expansion, rank computation, SVG, and resource limits.
No liveness claim is made for the modeled open-ended input stream.
