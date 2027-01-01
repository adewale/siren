# Native SVG writer trial

**Keep the writer for the reduction in cumulative heap allocation.** In the
139 flowchart, swimlane and agentflow examples it requested 388,480 fewer
bytes (8.7%). All rendered SVGs matched the control byte for byte.

| Overlapping inputs | Before allocations | After | Before heap bytes | After | Bytes saved |
|---|---:|---:|---:|---:|---:|
| All 522 examples | 128,495 | 128,046 | 25,067,564 | 24,623,532 | 1.8% |
| 247 shared examples | 54,728 | 54,424 | 8,621,658 | 8,401,098 | 2.6% |
| 139 graph examples | 30,913 | 30,464 | 4,472,314 | 4,083,834 | 8.7% |

This is a memory-allocation experiment. Blood's `buffer_copies` counter
was unchanged for each batch. The counter does not measure the volume of
all string appends. These results establish neither a speedup nor a
change in peak resident memory.

## What changed

[The graph renderer](../../src/diagrams/flow_graph.blood) keeps each
paint layer separate until it knows all their lengths. It appends them
directly into the final document, eliminating the assembled intermediate
body. The [common writer](../../src/svg/builder.blood) reserves space
for the selected root attributes. All hints can grow. The ordinary
output limits still apply to the final serialized drawing.

The renderer checks complete fragments for root style and accessibility
dependencies before writing the header. These booleans can only change
from absent to present within one draw. The fixed group wrappers contain
none of the optional markers. The draw keeps casings behind edges, captions
above edges and nodes last. A failed marker check returns before assembly.
There is no cross-call writer or retained scene. The [properties](../../src/diagrams/flow_serialization_tests.blood)
compare that order and metadata with a separately concatenated body,
then check that a one-unit-short UTF-16 quota fails and an exact retry
succeeds.

## Reproduce

Use a full Siren clone, Blood 0.0.30 with its native LLVM toolchain, Python 3,
Git, tar and a Pele repository containing the pinned commit.

    PELE=/path/to/pele python3 evaluation/writer-trial/measure.py --check

Without `--check` the script prints JSON. [results.json](results.json)
records the compiler, revisions, hashes of benchmark sources including the
instrumented driver, input and output frame hashes, and counters. The
script applies only the writer patch 58166fa to 42fc132. The isolated implementation
was 0b6a7d0. Its baseline sources and package manifest match 25fd8c8.

Both stages use the [same batches](../rank-storage/README.md), plus a
subset selected by family from the pinned documentation corpus. For each
batch the [probe](../output-allocations/measure.py) reads all inputs before
sampling the thread's cumulative counters, renders each once at the same
fixed clock and counts the returned bytes. A separate process emits every
complete SVG. The probe checks SVG structure, total payload size and
equality of ordered output bytes between the workers.
