# Native layout trials

Siren retained typed path commands, a reusable edge buffer, and three spatial indices. The clearest measured wins were for many frames, C4 captions and large architecture diagrams. **The results do not establish a general speedup.**

Each comparison checks SVG bytes before measuring fresh Blood 0.0.29 release processes in alternating order. One pair primes the executable and filesystem caches. Timings include process startup, input and full rendering. They use child CPU time. The tables show median microseconds per document and the median of the paired CPU reductions. These are different statistics. Allocation deltas cover one pass over each workload. The number of buffer copies stayed constant in every retained comparison. Browser and WASM costs are outside these trials.

## Typed paths and storage

[Typed commands](data/layout-trials/commands.json) eliminated the SVG string parser used to test edge paint against enclosing groups. [Buffer reuse](data/layout-trials/buffer.json) then let one edge at a time borrow storage from the scene. Each comparison used six measured pairs.

| Change | Workload | Before → after, µs | Paired reduction | Allocations | Allocated bytes |
| --- | --- | --- | ---: | ---: | ---: |
| Commands | 522 docs | 50.2 → 48.4 | 7.9% | +434 | +172,328 |
| Commands | 114 flowcharts | 27.2 → 23.5 | 13.9% | +109 | +36,712 |
| Commands | 16 labelled chains | 252.7 → 286.1 | −14.6% | +740 | +290,080 |
| Reuse and crossing index | 522 docs | 60.4 → 62.4 | −10.8% | −86 | −50,864 |
| Reuse and crossing index | 114 flowcharts | 21.2 → 22.7 | −4.2% | −58 | −22,224 |
| Reuse and crossing index | 16 labelled chains | 379.6 → 370.0 | 4.5% | −724 | −285,856 |

The two comparisons have different baselines. CPU samples varied considerably. The second includes the frame index, inactive on the chains. Those chains recover 724 of 740 extra allocations. The remaining cost buys one geometry representation shared by paint, casing tests and output. Only buffers holding up to 128 commands are retained between edges, and none survive the render. A scene-wide arena would also retain outlier storage until the last edge. We did not implement a separate arena allocator.

## Spatial queries

[Raw trials](data/layout-trials/indices.json) include 10 pairs on the first three workloads, 12 pairs on the last, and a repeat of 20 pairs on all four. The table uses the repeat. The generator draws three sizes per workload, 96, 160 and 240 items for the first three and 320, 512 and 768 for the last.

| Workload | Before → after, µs | Paired reduction | Allocations | Allocated bytes |
| --- | --- | ---: | ---: | ---: |
| Flowchart frames | 3,494.1 → 3,273.4 | 10.2% | +95 | +80,184 |
| C4 captions | 8,265.4 → 7,659.3 | 8.7% | +674 | +101,624 |
| Architecture services | 1,244.2 → 1,183.9 | 5.3% | +849 | +147,592 |
| Large architecture | 2,928.1 → 2,569.9 | 13.2% | +2,515 | +460,896 |

- [Group crossings](../src/diagrams/flow_crossings.blood) are indexed by rounded viewport Y for four or more frames with at least twelve edges. The title checks its nearest crossings. It tries the middle and far side only if the preferred position lacks clearance.
- [C4](../src/diagrams/c4_render.blood) enables a strip index at 96 relationships in its collision-aware mode. A caption taller than one strip uses the original scan. Ordered candidates preserve the sum of intersection areas.
- [Architecture](../src/diagrams/architecture_avoid.blood) uses the perpendicular strip for each axis-aligned segment. The smaller trial changed sign from −4.9% to +5.3%. The larger trial repeated at 13.7% and 13.2%. To avoid paying the index allocation cost on small charts the final threshold is **320 obstacles**, raised after the experiment. Diagonals use the complete scan.
- Entries spanning more than 24 strip boundaries disable the affected index. The [bounded model](../verification/SpatialRows.md) checks this transition and an intentionally broken fallback.

## Decisions about extra layouts

Architecture already uses `arch_positions` and `arch_grid` for placement, then `arch_route` for drawing. This code path discards zero generic routes. A second placement-only implementation would duplicate it.

Flowchart wrapping tries up to four complete redraws. It keeps a narrower valid SVG and restores the original if none fit. [Fan repair](../src/diagrams/flow_adjust.blood) tries at most four local reorderings on graphs with up to 128 nodes and edges. It accepts a completed layout with zero crossings and restores the original edge order. These budgets apply to each search separately.

Architecture first tests the existing ordinary route. A blocked service-to-service route can try up to 47 candidate lanes per axis, including both outside lanes. Candidates must preserve both outward stems and clear every obstacle along the path. The remaining routes are ranked by Manhattan length plus eight units per vertex. Ties keep the earlier route. If no candidate is valid, the old route survives and may still intersect an obstacle. Group wire endpoints are excluded. This is a bounded local repair, with no claim of globally optimal routing.

## Reproduce

Use the pinned Blood and Pele environment from [the repository instructions](../README.md). The recorded measurements ran on an isolated development branch. The following Bash commands replay only those changes on the original base using integrated commits. The resulting commit IDs can differ. Compare the `src` tree IDs against the recorded JSON and compare input and SVG hashes before comparing timings. Run from the repository root.

```bash
scratch=$(mktemp -d)
git worktree add --detach "$scratch/replay" b00c499
replay() {
  git -C "$scratch/replay" cherry-pick "$@" >&2 || return 1
  git -C "$scratch/replay" rev-parse HEAD
}
a=$(replay f6a5679 bab39f1 1529b1a 88f90ae 41685dd bc3f698 3af1f4d)
b=$(replay ba80f4e)
c=$(replay e545d3d 9b0bf0b)
d=$(replay d5f3c3b)
e=$(replay 353cb15)
f=$(replay 3eac233)
for rev in "$a" "$b" "$c" "$d" "$e" "$f"; do git rev-parse "$rev:src"; done
python3 evaluation/blood-serialization.py --before "$a" --after "$b" --pairs 6
python3 evaluation/blood-serialization.py --before "$c" --after "$e" --pairs 6
python3 evaluation/layout-trials.py "$d" "$f" --pairs 20
git worktree remove "$scratch/replay"
rmdir "$scratch"
```
