# Rendering and cache performance

[Siren build 4ae129a](https://github.com/adewale/siren/tree/4ae129a) · Node 24.19.0 · Blood 0.0.30 · Linux x86-64 · Intel Xeon Platinum 8573C · UTC

The [previous headline](PERFORMANCE.md) compared 5.32 ms for Siren with 48.64 ms for Pele. Those 247 diagrams had already been drawn three times in each process. That makes the old result useful for a client revisiting unchanged documents. It cannot tell us which renderer computes a new diagram faster.

## Recomputing all 522 examples

The primary measure is the time to render the complete collection once on a warm engine with document reuse disabled where supported. All times below are milliseconds per batch. The first column of times uses Siren’s public cache switch before the first draw, including warm-up. The next column repeats the same sources with each library’s default policy. Where an API has no switch, both columns use the same observation. The last two add the same application cache, which evicts the least recently used entry (LRU) when space runs out. A record hit copies the result and its links. An SVG hit returns the immutable string.

<!-- node-522 -->
| Node · 522 inputs | Recompute | Default repeat | Record LRU | SVG LRU |
| --- | ---: | ---: | ---: | ---: |
| Siren embedded WASM | 159.63 | 11.74 | 0.827 | 0.658 |
| Siren external WASM | 149.30 | 11.32 | 0.630 | 0.676 |
| Pele | 126.14 | 126.14 | 0.745 | 0.630 |
| Ondine | 104.20 | 104.20 | 1.280 | 1.006 |
| Bezel | 77.09 | 77.09 | — | 0.801 |

| Node · 522 inputs | Recompute range | First pass | Mixed | 32 repeated | Mixed SVG LRU | Mixed record LRU |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Siren embedded WASM | 125.0–180.9 | 524.61 | 99.12 | 0.961 | 105.43 | 111.04 |
| Siren external WASM | 126.6–163.5 | 524.84 | 105.69 | 0.911 | 105.02 | 114.00 |
| Pele | 109.7–157.9 | 427.15 | 111.96 | 5.953 | 95.63 | 110.19 |
| Ondine | 57.4–114.9 | 338.41 | 54.26 | 2.716 | 74.26 | 71.96 |
| Bezel | 61.7–123.6 | 393.51 | 65.67 | 3.426 | 84.43 | — |
<!-- /node-522 -->

**With caching disabled, embedded Siren took 26.6% more time than Pele** by ratio of the medians. Only Siren exposes the off switch on this panel. The peers use their standard APIs. These are repeated inputs on a warm engine, so runtime optimizations and internal state can still affect every call. The median within-round gap was 20.5%. Pele, Ondine and Bezel each finished before embedded Siren in all eight rounds. Bezel returns only SVG. Among record APIs Ondine had the lowest median. The workload holds source text constant. It does not guarantee the same amount of drawing work. Pele emitted 1,764,643 bytes, Siren 1,764,620, Bezel 1,783,967 and Ondine 2,051,463.

**Siren’s built-in cache reduced the embedded median by 92.6%.** The median of the eight paired speedups was 13.33×. Each pass hit 503 drawings (96.36%) and bypassed 19. The 11 Gantt examples use date-dependent validation. Eight Sankey examples keep the model available to diagnose cycles. In this fixed-clock experiment neither family receives a reusable validation key. With half of the sources primed, only 250–255 of the 522 calls hit. The median then rose to 99.12 ms. The benefit depends on the request sequence and reuse eligibility.

**The application cache was faster than any built-in Node path here.** With all 522 SVGs retained, Pele had the lowest median, 0.630 ms. Embedded Siren took 0.658 ms and won three of eight pairs. For fresh records with copied links, external Siren had the lowest median, 0.630 ms against Pele’s 0.745 ms, winning five pairs. The ranges overlap. All these hits bypass the renderer. The small differences reflect the returned values and runtime variation, so they offer little evidence for choosing a rendering engine.

A complete application cache has stricter requirements. A source-only key is safe here because the options, clock, output policy and font environment are fixed. Siren’s cache still performs checks, reconstructs link records and applies output policy after a drawing hit. For a service with recurring, identical, immutable exports, caching the finished SVG can avoid that work. For changing access policies or time-dependent diagrams, include those dependencies in the key or skip reuse.

The second table shows the range of process medians for recomputation, plus the median time for each additional workload. The first pass starts with empty caches after import. Mixed means every other input was primed. The 32-input test starts with the larger working set already warm. Reading down a column keeps the workload fixed. The [raw times, hit counts and output digests](data/performance/cache/cache-522.json) include every round.

## Sizing the cache

These are counts on the fourth pass over the same 522 sources in canonical order. This [untimed scan](../evaluation/cache-limits.mjs) compares every result field to a cache-disabled control and all SVGs to their pinned digests. Hits, misses and bypasses apply to drawings. Evictions and charged bytes cover all four layers.

<!-- limits -->
| Limit (MiB) | Charged bytes | Hits | Misses | Bypasses | Evictions |
| --- | ---: | ---: | ---: | ---: | ---: |
| 0 | 0 | 0 | 0 | 522 | 0 |
| 0.25 | 251,746 | 0 | 503 | 19 | 400 |
| 1 | 1,045,642 | 0 | 503 | 19 | 503 |
| 2 | 2,077,284 | 0 | 503 | 19 | 503 |
| 4 | 3,851,384 | 503 | 0 | 19 | 0 |
| 16 | 3,851,384 | 503 | 0 | 19 | 0 |
<!-- /limits -->

The warmed working set charged **3,851,384 bytes**. At 4 MiB and 16 MiB the same 503 drawings stayed resident. At 2 MiB the FIFO evicted them before their next use. The fourth pass had zero drawing hits, even though some validation and graph data remained reusable. This is a worst case for cyclic scans. An editor revisiting a few sources can get hits with much less space. Measure `cacheStats().drawings` against the actual request order before picking a limit.

[Full scan history](data/performance/cache/limits.json) · [What counts toward the limit](USAGE.md#cache-controls)

## The original 247 inputs

This is the [same subset](data/performance/cache/cache-247.json) used for the 5.32 ms result. We reran every renderer on this machine, including a peer with its own layout and drawing caches. Comparisons across historical machines or releases can be misleading.

<!-- node-247 -->
| Node · 247 inputs | Recompute | Default repeat | Record LRU | SVG LRU |
| --- | ---: | ---: | ---: | ---: |
| Siren embedded WASM | 63.03 | 6.63 | 0.424 | 0.189 |
| Siren external WASM | 63.53 | 6.75 | 0.266 | 0.297 |
| Pele | 54.21 | 54.21 | 0.274 | 0.225 |
| Ondine | 42.32 | 42.32 | 0.351 | 0.374 |
| Bezel | 37.71 | 37.71 | — | 0.345 |
| Agentic Mermaid | 1231.89 | 900.03 | — | 0.435 |

| Node · 247 inputs | Recompute range | First pass | Mixed | 32 repeated | Mixed SVG LRU | Mixed record LRU |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Siren embedded WASM | 53.7–66.4 | 223.41 | 54.62 | 0.191 | 42.90 | 44.92 |
| Siren external WASM | 60.7–64.3 | 209.32 | 44.51 | 0.152 | 46.39 | 51.34 |
| Pele | 44.9–55.6 | 188.26 | 42.93 | 6.572 | 40.90 | 50.03 |
| Ondine | 40.1–46.2 | 186.55 | 20.67 | 2.011 | 21.45 | 21.66 |
| Bezel | 33.0–59.5 | 181.39 | 27.93 | 3.190 | 34.57 | — |
| Agentic Mermaid | 1142.5–1333.8 | 2598.74 | — | 92.751 | 752.24 | — |
<!-- /node-247 -->

**On the original inputs the ranking reverses when Siren recomputes every diagram.** Pele took 54.21 ms. Embedded Siren took 63.03 ms with its cache off and 6.63 ms with its defaults. On each warmed pass, Siren reused 237 drawings and bypassed the ten Gantt cases. The archived timing data do not include per-call cache counters. The 237 hits describe this replay.

**Agentic Mermaid’s own caches cut its median from 1,231.89 to 900.03 ms.** Its [position and drawing tiers](https://github.com/adewale/agentic-mermaid/blob/f49196e7f5d6d2f0970a4a76fe62644ee5e9d004/src/experimental/position-cache.ts#L21-L43) can each hold 128 entries. In the untimed diagnostic pass its observer recorded 128 drawing hits and 119 misses. Siren fits more of this collection in its cache. Agentic Mermaid also checks rendered geometry and returned 1,285,746 bytes of SVG, twice Siren’s 635,712 bytes. Neither the difference in hit rate nor the byte count alone explains the time gap.

With the same external SVG cache serving all 247 requests, embedded Siren recorded the lowest median (0.189 ms), followed by Pele (0.225 ms). That ordering flipped on the full set. The smallest differences are sensitive to workload and timing variation.

## Delivery and startup

<!-- delivery -->
| Build | 522 recomputed (ms) | Range (ms) | One new process (ms) | Peak MiB | gzip KiB |
| --- | ---: | ---: | ---: | ---: | ---: |
| Native Blood | 26.79 | 25.2–28.3 | 2.11 | 4.9 | 1949.4 |
| Embedded WASM | 150.79 | 128.7–172.2 | 122.99 | 107.3 | 940.1 |
| External WASM | 150.57 | 129.1–166.6 | 105.89 | 105.0 | 1059.6 |
<!-- /delivery -->

**The two WASM packages took almost the same time after warm-up.** Their medians differed by 0.22 ms (0.14%), well within the spread of repeated runs. They load the same binary. In the launch trial the external file saved 17.1 ms at the median, but the ranges overlapped and one external launch took 208 ms. Native rendering took about one sixth of the time of either Node path. This experiment changes the runtime, API and host work at once. It cannot isolate a cost for the WASM boundary.

The [standalone trial](data/performance/cache/delivery.json) uses eight fresh processes per build, three warm-ups and seven measured passes over the same ordered 522 texts each round. Every build reproduced the same 522 reviewed SVG hashes, totaling 1,764,620 bytes. Native calls Blood’s `render_at` in a persistent worker. The Node paths validate the public source, cross the WASM boundary, construct a result object and count UTF-8 SVG bytes. They recorded 5,220 bypasses, zero hits, zero retained entries and zero charged bytes in each worker. The timers consume output lengths and discard results. The earlier Node comparison retains every result for verification, so the two studies can yield different medians.

The new-process column measures launching a new process for one fixed `agentflow` diagram through exit, including input, lazy loading, rendering and output, with warm filesystem caches. The median peak RSS covers the entire batch process including setup. Gzip sizes include the native benchmark worker or the public JS entry and required assets, excluding runtimes. External WASM here means local `/node` delivery. Browser downloads, HTTP caching and streaming compilation are outside this experiment.

## Native result caching

On all 522 inputs, **Zebra’s native result cache took 1.04 ms** compared with 36.97 ms for Zebra recomputing and 26.79 ms for native Siren recomputing. Zebra’s median peak RSS rose from 7.94 MiB to 13.85 MiB. Each cached worker saw 522 misses followed by 4,698 hits per layer, including the two repeat warm-ups. The timed passes had a 100% hit rate.

[Zebra Mermaid](https://github.com/entropysniper-app/zebra-mermaid/tree/a003fd7b6a2b03b84546fd2296f7d53e6ad407c3) offers separate caches for parsed and rendered results. We used 1,024 slots and 8 MiB per layer. Its accounting excludes parsed object storage. The [worker](../evaluation/zebra-cache.rs) consumes the SVG length through an immutable Rust `Arc` on a hit. The [eight rounds](data/performance/cache/zebra.json) used the same orders and clock as native Siren. Both Zebra paths reproduced all 522 Pele hashes. Siren differs on three inputs. The Rust hit avoids both SVG copying and JavaScript result construction. The native Blood API does not retain completed drawings across requests.

## What the comparison measures

The [driver](../evaluation/cache.mjs) uses eight rounds for 522 inputs and four rounds for 247. It runs a fresh Node process for each engine and cache setting in each round. It uses the 522 distinct Pele documentation sources and, separately, the [247 inputs shared by the wider port comparison](data/performance/resources-all.json). Both keep the original source bytes. The smaller set has 112 flowcharts. It also includes Agentic Mermaid, whose API produced SVG for all 247 cases. We left it out of the larger comparison because it rejected two info examples and one Gantt example in a separate preflight.

| Entry | What a caller receives | Cache behavior |
| --- | --- | --- |
| `siren`, `node` | Full records through the embedded and adjacent-WASM modules | The default can reuse validation, graphs, widths and drawings. `off` calls `configureCache({enabled:false})`. |
| Pele 1.13.0 | Full records | Uses the pinned public renderer with its usual internal behavior. |
| [Ondine 0.0.3](https://github.com/wevm/ondine/tree/51ba8db369fd8b355ba30fe517ce9e345c427a21) | Records without Pele’s Mermaid type field | `ondine/compiler` reuses the fast WebAssembly instance. Its JS binding still invokes the compiler on each render. |
| [Bezel 0.2.26](../evaluation/ports/README.md#prepare-bezel-and-the-four-trident-engines) | SVG string | The Trident adapter runs in a Node VM context. Its wrapper cost is included. |
| [Agentic Mermaid 0.5.7](https://github.com/adewale/agentic-mermaid/blob/f49196e7f5d6d2f0970a4a76fe62644ee5e9d004/src/experimental/position-cache.ts#L18-L44) | SVG string | Weighted caches can retain layout and certified drawings. `off` disables ELK and positioned-layout reuse via `AGENTIC_MERMAID_ELK_CACHE=0`. Per-call work can still be shared. |

The [worker](../evaluation/cache-worker.mjs) also places the **same 16 MiB LRU** in front of every engine, disabling the internal caches where an off control exists. The `svg` arm retains a string. A miss still pays for the original API, including record construction where applicable. The `record` arm preserves all public fields and copies the record, links array and individual links on every return, including misses. Only the four record APIs have that arm. The cache charges UTF-8 source plus SVG or serialized record bytes. Siren uses its own internal accounting. Neither measure includes all runtime memory.

This outer cache represents an application serving identical requests. Each process has one engine, a fixed headless environment, unchanged options and one clock. These conditions allow the source alone to serve as its key. Callers with changing fonts, times, providers, options or callbacks need their own invalidation rules. A fast outer hit measures retrieval and any copying. It says little about the underlying renderer.

### Schedule and checks

Every engine sees the same Fisher–Yates shuffle in a round, seeded with 424242 plus the zero-based round index, matching the [uncached study](../evaluation/uncached.py). Each pair of rounds reverses a seeded engine order. The clock is 2026-01-15 12:00 UTC. Bezel receives a fixed Date implementation. Agentic Mermaid accepts the calendar date via `ganttToday`. Other calls use `{now:1768478400000}`.

1. **Empty** measures one visit to each source after import. This includes lazy initialization. It is the first of three warm-up passes for **steady**, which then measures seven complete passes in that order.
2. **Local** prepares the first 32 shuffled sources twice on the same engine and measures seven passes over those 32. This tests a smaller working set. Inspect actual hits because some sources still bypass reuse.
3. **Mixed** clears resettable caches, primes even-indexed sources twice and measures one full pass. Two visits allow promotion after initial validation. The outer cache serves 261 of 522 or 124 of 247 calls from memory. Agentic Mermaid exposes no reset for its default cache, so that cell is omitted.

Timers include synchronous rendering or lookup, retaining each return and reading its SVG byte length with `Buffer.byteLength`. Retaining all returns until verification can affect garbage collection, particularly when a renderer builds fresh strings. Import, process creation, input transfer, prepopulation and all hashing are outside the timer. Each summary uses the median of the per-process medians. Paired ratios divide each arm's process median by its own engine's default process median before taking the median across rounds.

Before timing, each engine must reproduce its pinned ordered SVG hashes. Every subsequent return, including warm-ups, is checked individually against the same engine's reference after timing. Record checks use the JSON serialization of all returned fields. Visual agreement across engines is a separate question. Siren reports drawing hits, misses and bypasses alongside aggregate occupancy across its layers. The outer cache reports its own events. Agentic Mermaid’s private observer runs only in a separate untimed first-seed replay with one steady and one local pass. Its observations are diagnostic. A missing hit count means the corresponding API exposes no measured counter.

### Reproduce locally

Run `npm run test:reports` to validate the archived comparisons after a web build with the pinned checkout. With reviewed replacement data in `docs/data/performance/cache/`, use `node evaluation/cache-report.mjs --write` and `node evaluation/scorecard.mjs --cache --write` to update the tables and chart. Review the accompanying text and the SVG evidence separately.

Start in a [built checkout](USAGE.md) with the pinned Pele sources and Node 24. Prepare the [Bezel adapter](../evaluation/ports/README.md#prepare-bezel-and-the-four-trident-engines) and set `BEZEL` to its verified `bezel.js`. Absolute compiler paths can affect its hash. The driver requires the exact adapter in the recorded comparison. Set `P` to an empty scratch directory and `AM` to [Agentic Mermaid at f49196e](https://github.com/adewale/agentic-mermaid/tree/f49196e7f5d6d2f0970a4a76fe62644ee5e9d004). Use fresh output names.

```sh
export TZ=UTC
python3 -B evaluation/uncached.py --out dist/uncached.json
python3 -B evaluation/uncached.py --check dist/uncached.json
npm install --prefix "$P" --ignore-scripts --no-fund --no-audit --save-exact ondine@0.0.3
(cd "$AM" && bun install --frozen-lockfile && bun run build)
node evaluation/cache-control/check.mjs
node evaluation/cache-limits.mjs > dist/limits.json
node evaluation/cache.mjs --ondine "$P" --bezel "$BEZEL" --panel 522 --rounds 8 --out dist/cache-522.json
node evaluation/cache.mjs --ondine "$P" --bezel "$BEZEL" --panel 247 --agentic "$AM" --rounds 4 --out dist/cache-247.json
node evaluation/cache.mjs --check dist/cache-522.json
node evaluation/cache.mjs --check dist/cache-247.json
```

For the native Rust comparison, follow the [Zebra build recipe](../evaluation/zebra-cache.py) with the pinned archive. Put its staging directory in `Z` and run these commands.

```sh
python3 -B evaluation/zebra-cache.py --zebra "$Z" --out dist/zebra-cache.json
python3 -B evaluation/zebra-cache.py --check dist/zebra-cache.json
```

Use `--verify-only` in place of `--out FILE` to check all selected engines without timing. The separate `--check` validates stored schedules, pinned SVG aggregates, hit accounting and summary arithmetic. It needs the built Siren checkout and pinned sources. Only rerunning the workers checks the actual returned values.

The [outer cache controls](../evaluation/cache-control/check.mjs) exercise eviction order, multibyte costs, failed requests and protection against caller mutations. The finite [LRU model](../evaluation/cache-control/ResultLru.tla) tracks four keys with costs 1, 1, 3 and 4 against a budget of 3. Synchronous hits refresh the order. Misses insert after eviction or leave the queue unchanged if oversized. Clear resets occupancy. Everystate reached six states. Its negative control forgets to debit an evicted entry, charging four units after fetching keys 1 and 3. This checks the accounting model only. Siren’s own [cache budget model](../verification/CacheBudget.md) covers its separate publication rules.

```sh
model=evaluation/cache-control/ResultLru
node_modules/.bin/everystate "$model.tla"
node_modules/.bin/everystate -config "${model}Broken.cfg" "$model.tla"  # expected invariant failure
```
