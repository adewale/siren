# Native SVG allocation probe

The three output patches together reduced Blood heap allocations by 7.8% over
522 documentation examples, 16.2% on the 149 shared examples and 64.9% on the
38 sequence examples. The smaller batches overlap the full corpus and each
other. Each batch produced exactly the same SVG bytes at all four stages.

| Cumulative changes on 29dea36 | 522 allocations | Heap bytes | 149 allocations | Heap bytes | 38 allocations | Heap bytes |
|---|---:|---:|---:|---:|---:|---:|
| Parent | 141,930 | 26,911,100 | 42,383 | 6,806,084 | 7,315 | 1,650,216 |
| Stream sequence painting and guard root scans | 135,309 | 26,013,212 | 38,628 | 6,102,588 | 3,317 | 901,264 |
| Share positioned groups and stream state and schema layers | 132,014 | 25,254,436 | 36,241 | 5,596,604 | 3,317 | 901,264 |
| Share caption processing and avoid temporary SVG during measurement | 130,875 | 25,197,220 | 35,513 | 5,566,556 | 2,566 | 870,896 |

## Reproduce

From the repository root, use a full Siren Git checkout, Python 3.9+, Git,
tar, Blood 0.0.30 and Clang on PATH. Set PELE to a checkout containing the
commit in upstream.lock at 29dea36. The recorded run used Linux x86-64,
Blood build b47e811c and Clang 19.1.7.

    PELE=/path/to/pele python3 evaluation/output-allocations/measure.py --check

Omit the flag to print JSON. The script builds four temporary native
executables with the default release settings. It applies the source diffs
of the public commits to the parent in order, excluding unrelated work on
main. The original isolated commits were b4b3779, bf87daa and 106e8a6.
Their source and manifest matched the reconstructed stages byte for byte.
The corresponding public patches are 628d76c, 0178511 and 3150358.
[results.json](results.json) pins the full public revisions, ordered frames,
source hashes including the probe, and executable digests. The check ignores
executable digests because build locations and toolchains can affect them.

## What the counters cover

Inputs are unmodified Pele 1.13.0 documentation sources in corpus order.
The shared batch uses the IDs in the parent's
[Blood Mermaid comparison](../mermaid/timing.json). The sequence batch uses
all 38 examples of that family. Each worker reads little-endian u32 length
frames before sampling the current thread's std.perf counters. It calls
render_at once per input at 1768478400 UTC seconds, consumes each SVG's byte
length, then samples the counters again before writing totals. A separate
invocation verifies all output bytes against the parent, checks SVG structure
and compares the resulting byte count with the counted run.

Heap bytes are cumulative allocation volume. These results establish neither
peak memory nor throughput, and cover only the native API. The runtime's buffer
copy counter stayed at 6,309, 2,452 and 0 respectively. It counts specific
Blood buffer operations and does not capture every byte moved by string writes.
