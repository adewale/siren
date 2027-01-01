# Git branch state audit

> Find implicit state machines in this codebase. Map their states and transitions, and flag any invalid states, races, or lost updates.

Reviewed `src/diagrams/git.blood` and `git_render.blood` at 70c2d60. Verified the fix at 5e81991.

* Each render owns its branch list, commit history and ID map. A branch inherits a head and becomes current. Checkout switches the current slot. A commit advances only that slot. Merge and cherry-pick look up parents before creating a new commit.
* The ID map resolves references. Repeated explicit commit IDs intentionally replace the old mapping, as in Pele. This can change how earlier parent references resolve.
* Parsing ends by sorting the branches by requested display order and removing shadowed commits. No concurrent mutation or shared-state race was observed.

## Finding and reproduction

A native test set `mainBranchOrder` to 5, committed on main, created dev with order 1, then committed on dev. After sorting, `lanes[current].name` became main while the selected branch was dev. The previous numeric slot survived the permutation. This invalidated the parsed snapshot. The drawing code resolved lanes by name and did not consult this stale slot, so this finding does not imply an incorrect SVG.

The fix saves the selected name, sorts, then resolves its new slot. A native property test now varies both orders and whether checkout switches back to main. It passed 64 seeds.

## Bounded model

Run after installing the repository's test dependencies.

```sh
node_modules/.bin/everystate -json verification/GitLanes.tla
node_modules/.bin/everystate -json -config verification/GitLanesBroken.cfg verification/GitLanes.tla
blood test -k 'git visual' --seeds 64 --engine native
```

The model covers main and dev with up to four fresh commit IDs, branching, repeated checkouts, and a final sort in either order. It checks the selected branch and its latest head across 160 distinct reachable states. The negative control disables remapping and exits 12 after branching and reversing the two lanes. The trace violates branch identity even before a commit distinguishes their heads.

Invalid input, merge and cherry-pick guards, duplicate IDs, arbitrary numbers of lanes and SVG layout are outside this model. A terminal sorted snapshot has no next action. No fairness or eventual completion is assumed.
