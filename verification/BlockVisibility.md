# Block declaration and grid visibility audit

I followed the Everystate verification guide and used the prompt “Find implicit state machines in this codebase. Map their states and transitions, and flag any invalid states, races, or lost updates.”

The block parser pushes a grid on each composite declaration and pops it on `end`. The first declaration of an ID owns a cell. A subsequent declaration updates its shape and optional label in place. Layout then measures grids from leaves to root and positions them from root to leaves. Each grid that remains visible contributes to the drawing. This pipeline is synchronous with per-render state, so there is no concurrent writer here.

The invalid transition occurs when an existing composite becomes a leaf. Its cell changes shape but the original grid can stay visible. I reproduced this against pinned Pele and a native build of the parser at d1ab45f.

```
block-beta
block:A["group"]
 X
end
A["leaf"]
```

Pele emitted only A. Siren emitted both A and X. The remedy is to reconcile grid visibility with the final type of each owner and all ancestors before measuring. A repeated declaration that stays a group should retain its first children.

The model starts with two nested groups and one leaf. Up to four later edits can retype either group. `NoOrphan` checks both measurement and drawing against the set of reachable grids. This checks visibility in a bounded abstraction, excluding lexical errors, styles, edges, and numeric coordinates.

Running `everystate -json verification/BlockVisibility.tla` exhausted 48 distinct states at depth 7. With `-config verification/BlockVisibilityBroken.cfg` the old append-only visibility rule violated `NoOrphan` at depth 3, exit 12. Retyping the outer group and measuring left both grids visible.
