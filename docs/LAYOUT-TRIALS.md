# Native layout trials

Siren retained typed path commands, a reusable edge buffer, and three spatial indices. The clearest measured wins were for many frames, C4 captions and large architecture diagrams. **The results do not establish a general speedup.**

Each timed comparison checks SVG bytes before measuring fresh Blood 0.0.29 release processes in alternating order. One pair primes the executable and filesystem caches. Timings include process startup, input and full rendering. They use child CPU time. The timing tables show median microseconds per document and the median of the paired CPU reductions. These are different statistics. Allocation deltas cover one pass over each workload. The number of buffer copies stayed constant in every retained comparison. Browser and WASM costs are outside these trials.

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

The two comparisons have different baselines. CPU samples varied considerably. The second includes the frame index, inactive on the chains. Those chains recover 724 of 740 extra allocations. The remaining cost buys one geometry representation shared by paint, casing tests and output. Only buffers holding up to 128 commands are retained between edges, and none survive the render.

### Scene arena trial

**Keep the bounded edge buffer.** A [standalone Blood replay](../evaluation/command-arena.py) compared clearing a vector after each path and releasing it above 128 commands with appending directly to one contiguous scene arena. A third policy reserved the exact scene total up front. This favors the arena by excluding the cost of predicting command counts and indexing edge spans.

We counted commands on the first path of each rendered flowchart edge in paint order. The 114 documentation examples had 47 scenes with edges, 109 edges and 277 commands. The longest path had seven commands. The chains and a 170-branch fan also used real rendered paths. Two synthetic stress cases tested retention beyond that range. The single outlier sits between two runs of 64 short edges. The repeated outliers end with one short edge. Long edges have 257 commands and short ones have two.

The [raw results](data/layout-trials/arena.json) include runs with and without an unrelated 192-byte allocation kept alive after each edge. The table shows the interleaved run. Each cell gives **edge buffer / growing arena / exact arena**. Requests and moves are totals. Peak is the largest command buffer at any step. End is the largest buffer remaining after the final edge and before scene disposal. They exclude unrelated allocations and transient allocator overhead.

| Trace | Heap requests | Peak bytes | End bytes | Payload moves | Bytes moved |
| --- | ---: | ---: | ---: | ---: | ---: |
| Flowchart docs | 51 / 81 / 47 | 520 / 2,056 / 1,544 | 520 / 2,056 / 1,544 | 0 / 24 / 0 | 0 / 11,088 / 0 |
| Labelled chains | 16 / 88 / 16 | 264 / 14,344 / 11,208 | 264 / 14,344 / 11,208 | 0 / 72 / 0 | 0 / 113,344 / 0 |
| Fan | 1 / 10 / 1 | 264 / 114,696 / 76,056 | 264 / 114,696 / 76,056 | 0 / 6 / 0 | 0 / 77,504 / 0 |
| One outlier | 9 / 9 / 1 | 28,680 / 57,352 / 28,736 | 264 / 57,352 / 28,736 | 1 / 7 / 0 | 224 / 43,680 / 0 |
| Eight outliers | 65 / 11 / 1 | 28,680 / 229,384 / 115,256 | 264 / 229,384 / 115,256 | 0 / 1 / 0 | 0 / 28,672 / 0 |

Repeated outliers favor an arena on request count. Revisit the cutoff if this distribution becomes common. On the rendered traces, exact reservation saved at most four requests per workload and increased peak storage on all three.

A move counts an address change during vector growth with live commands. Bytes moved count that payload at 56 bytes per command. In-place growth counts as zero. Blood's separate `buffer_copies` counter stayed zero throughout. The allocator matters. With no intervening allocations the chain arena grew entirely in place. This tests command storage in isolation using synthetic coordinates and the same policy for all paths, including loops. It measures neither whole-render memory nor execution time.

Run from the repository root with a built Siren entry, pinned Pele checkout and Blood 0.0.29. This run used Siren `0711abf`, Node 24.19.0, Linux x86-64, glibc 2.41 and Clang 19. The harness instruments vector growth in the temporary probe's LLVM IR only. Check the trace hashes first when comparing allocator results.

```bash
python3 evaluation/command-arena.py --renderer dist/index.js > arena.json
```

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
