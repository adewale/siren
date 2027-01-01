# Layout scratch storage

**Keep the packed alignment table. Leave the arena experimental.** Packing reduced heap requests and buffer copies while preserving the order of members in each group. It did not deliver a consistent speedup. The arena cut more heap calls, but it also retained an extra MiB of WebAssembly linear memory after the first 522 drawings. These are local controls, separate from the published speed budgets.

## What changed

Each stage starts from [42fc132](https://github.com/adewale/siren/tree/42fc132bd07e0b8e615e43a883df088e4a91b6b3). Other optimisations integrated in parallel are excluded.

* **Base** stores alignment members as one vector per node. Joining groups clones the smaller vector, updates ownership and appends it to the larger one.
* **Packed** takes only [layer_align.blood from b7d1d34](https://github.com/adewale/siren/blob/b7d1d34e805eac7ecd4e8b82a372f8761b2b6bda/src/layout/layer_align.blood#L76-L156). A single table stores each node's owner and successor. Live heads also store a tail and count. This is the only production change in this trial.
* **Fixed** applies the [experimental patch](trial.diff), replacing its 22 scratch slice allocations with heap-backed `Vec.filled` calls. This controls for the fixed capacities, initialisation, counters and traversal changes.
* **Arena** uses the same code with `std.slice.new` inside `provide { std.mem.Arena }`. The five scopes cover DFS, ranking, conflict and gap computation, the four placement variants, and alignment. Positioning calls placement inside its own scope. Only owned coordinates or scalar writes to the caller survive a scope. Neither the SVG nor the graph lives in a global cache.

## Native results

The three batches overlap. The shared 247 come from the [rank storage study](../rank-storage/README.md). All 114 flowcharts belong to the 522 documentation examples. The [recorded observations](results.json) include complete ordered input and SVG hashes. Every variant matched the original framed SVG bytes on every example, including all 1,764,620 SVG bytes in the full set.

| Set | Stage | Heap calls | Requested bytes | Buffer copies | Time ms | Peak KiB |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| 522 | Base | 128,495 | 25,067,564 | 5,400 | 18.301 | 4,928 |
| 522 | Packed | 127,528 | 25,016,564 | 5,168 | 18.945 | 4,980 |
| 522 | Fixed | 127,528 | 24,987,012 | 5,168 | 19.218 | 4,932 |
| 522 | Arena | 122,486 | 24,714,913 | 5,168 | 18.999 | 4,950 |
| 247 | Base | 54,728 | 8,621,658 | 2,467 | 13.081 | 3,692 |
| 247 | Packed | 53,761 | 8,570,658 | 2,235 | 13.127 | 3,692 |
| 247 | Fixed | 53,761 | 8,548,826 | 2,235 | 13.376 | 3,692 |
| 247 | Arena | 49,942 | 8,346,697 | 2,235 | 11.163 | 3,700 |
| 114 | Base | 21,122 | 2,639,459 | 1,326 | 1.999 | 2,796 |
| 114 | Packed | 20,465 | 2,605,139 | 1,165 | 2.051 | 2,788 |
| 114 | Fixed | 20,465 | 2,593,403 | 1,165 | 2.078 | 2,780 |
| 114 | Arena | 18,511 | 2,501,538 | 1,165 | 1.979 | 2,792 |

The [allocation probe](../output-allocations/measure.py) counts requests over a single traversal. Moving bytes into an arena can remove heap requests while leaving memory resident. The counters also omit startup, input framing, output verification and printing.

Each batch has 16 balanced rounds in rotating and reversed build order. A fresh process loads its batch, warms it three times and renders it seven more times, consuming the UTF-8 length of every SVG in process. These are medians of the process medians. [Peak RSS](../ports/resources/peak.c) includes the whole worker. The host was shared and load varied. On the 247 inputs, Base process medians alone ranged from 8.307 to 32.076 ms. Packed beat Base in 8, 7 and 7 of 16 rounds respectively. Arena beat Fixed in 9, 10 and 11. The evidence supports fewer allocation calls. Timings here do not establish a general speed gain.

## Raw web check

The [web probe](web.mjs) uses the real browser-target WASM in Node, with the headless text table and UTC. It calls `siren_render_at` directly, bypassing host-side preview reuse. Each of three consecutive passes must match the full native output digest. [Web measurements](web.json) record `WebAssembly.Memory.buffer.byteLength` after initialisation and after each pass. This is linear memory capacity, distinct from process RSS or a count of live objects. Growth once followed by a plateau does not indicate an unbounded leak.

| Build | WASM bytes | Initial KiB | Pass 1 KiB | Pass 2 KiB | Pass 3 KiB |
| --- | ---: | ---: | ---: | ---: | ---: |
| Base | 2,385,696 | 448 | 576 | 576 | 576 |
| Packed | 2,385,372 | 448 | 576 | 576 | 576 |
| Fixed | 2,385,370 | 448 | 576 | 576 | 576 |
| Arena | 2,387,079 | 448 | 1,600 | 1,600 | 1,600 |

The base WASM hash matches the [previous full build](../../docs/data/performance/four/footprint.json). Blood 0.0.30 defines a 1 MiB default arena slab. The extra 1,024 KiB here equals that size. The probe does not establish how much physical memory was resident.

## State and failure controls

The [alignment model](Alignment.tla) checks every sequence of merging two live lists among five singleton nodes, keeping the larger head and allowing either tie order. A join is synchronous with no intervening callback. It recomputes owners for the dropped list, splices at the old tail and transfers the tail and count. For all 861 reachable states each live chain matches the original vector order, owner, size and terminator. Same-owner joins are no-ops.

The [negative control](AlignmentBroken.cfg) appends at the head. Joining 1 onto 2 and then 3 onto 2 loses 1. Everystate reports `Matches` at depth 3 and exits 12. The native property also catches that mutation at seed zero. This model covers membership only. Separate native properties exercise capacity boundaries, cycle rejection, median buckets, nested arena resets and preservation of the first result across a second placement.

## Reproduce

Use a full Siren checkout with both Git objects, the pinned Pele checkout and local dependencies. This run used Blood 0.0.30 b47e811c, Clang 19.1.7, GCC 14.2 for the RSS helper, Python 3.12.14 and Node 24.19.0 on x86-64 Linux with a Xeon Platinum 8573C. The harness stages isolated builds under `TMPDIR` and never patches the working tree.

```sh
export PELE=/path/to/pele TZ=UTC
P=evaluation/arena-trial
python3 "$P/measure.py" --report
python3 "$P/measure.py" --test
node_modules/.bin/everystate -json "$P/Alignment.tla"
node_modules/.bin/everystate -json -config "$P/AlignmentBroken.cfg" "$P/Alignment.tla" || test "$?" -eq 12
# Expect an invariant failure named Matches from the preceding command.
python3 "$P/measure.py" --check
python3 "$P/measure.py" --web
```

`--report` checks stored order and medians without recompiling. `--test` runs five targeted properties at 100 seeds each and the native mutation control. `--check` rebuilds and compares pinned inputs, outputs and allocation counts. It excludes timings, RSS, kernel and machine-dependent binary hashes and sizes. Omit `--check` to print new samples. `--web` always checks output digests against the native recording. Add `--check` for a strict comparison including Node version, module hash and linear memory.
