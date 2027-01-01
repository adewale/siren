# Orienting cyclic graphs

`src/layout/layer_rank.blood` runs a depth-first traversal before assigning
ranks. Vertices go from unseen to active on push and from active to done on
pop. The cursor consumes each outgoing edge before visiting its destination.
An active destination is on the ancestor stack, so this edge must face the
other way during layout. An already finished destination needs no change.
All traversal state belongs to one synchronous call.

The Everystate model enumerates all 64 directed simple graphs on three
vertices, allowing any traversal order. It checks that the stack and
finished vertices are disjoint, that a finished vertex has no unconsumed
edge, and that every oriented edge from a finished vertex points earlier in
postorder. With weak fairness the traversal finishes. The model excludes
border ports, self-loops and parallel edges. Numeric rank separation,
including parallel edges, is tested separately in Blood.

The positive configuration passed with 1,114 distinct states. The negative
control disables reversal. With edges 1 → 2 and 2 → 1, finishing vertex 2
violates `Acyclic` (exit 12). Reproduce with `node tools/models.mjs`.
