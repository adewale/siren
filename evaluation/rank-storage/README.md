# Rank storage in native Blood

The crossing reducer in [layer_order.blood](../../src/layout/layer_order.blood)
keeps reusable, flat snapshots of each rank's permutation. Its sweeps
reuse scratch vectors for barycentres and moving vertices. In
[layer_balance.blood](../../src/layout/layer_balance.blood) each direction
rebuilds incident lists in the same scratch storage before aligning vertices.
The four placements share working vectors. A nested render starts with its
own graph and buffers. No diagram survives a call for later reuse.

The native probe compares f052659 to 25fd8c8. The latter has the same
Blood source and package manifest as the isolated b8e9197. The only native Blood source
differences between the two measured revisions are the two files above
and their property tests. Both stages produced byte-identical framed SVGs
for every input, including all 1,764,620 SVG bytes in the full corpus.

| Input set | Heap allocations | Cumulative heap bytes | Buffer copies |
|---|---:|---:|---:|
| 522 documentation examples, before | 130,900 | 25,208,684 | 6,309 |
| 522 documentation examples, after | 128,495 | 25,067,564 | 5,400 |
| 247 shared examples, before | 56,581 | 8,727,362 | 3,248 |
| 247 shared examples, after | 54,728 | 8,621,658 | 2,467 |

The nested 247-example batch uses the shared port inputs recorded in
`docs/data/performance/resources-all.json` at f052659 and the first
shuffle seed, 424242. Those examples are also in the 522-example set.
The reductions in copy counts were 14.4% and 24.0% respectively.
Cumulative heap bytes count requests across a traversal. Neither these
counters nor the number of copies establishes a change in runtime or
peak resident memory. Native executable pages, shared libraries, stack
and allocator retention all contribute to RSS.

## Reproduce

Use a full Siren clone with the two revisions, Blood 0.0.30 and its native
LLVM toolchain on PATH, Python 3, Git, tar and a local pinned Pele checkout.

    PELE=/path/to/pele python3 evaluation/rank-storage/measure.py --check

Without `--check` the script prints JSON. [results.json](results.json) records
the exact commits, compiler version, input and output hashes, counters and
binary hashes. The comparison ignores binary hashes because build locations
and toolchains can affect them.

Each stage builds an isolated native worker with the default Blood flags.
The driver and the [existing allocation probe](../output-allocations/measure.py)
read the complete batch of little-endian u32 length-prefixed inputs before
the first counter snapshot. The measured process renders each source once at
1768478400000 ms UTC, consumes its byte length, and reports the deltas in
`std.perf.heap_allocs`, `heap_bytes` and `buffer_copies`. Input framing,
output framing and printing are outside these deltas. An independent process
returns the complete SVGs, checks their structure and compares the ordered
bytes between stages. The counted byte total must equal that verification
run's payload size.
