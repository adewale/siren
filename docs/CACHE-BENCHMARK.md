# Rendering and cache performance

[Siren build 067ccf8](https://github.com/adewale/siren/tree/067ccf8) · Node 24.19.0 · Blood 0.0.30 · Linux x86-64 · Intel Xeon Platinum 8573C · UTC

The [previous headline](PERFORMANCE.md) compared 5.32 ms for Siren with 48.64 ms for Pele. Those 247 diagrams had already been drawn three times in each process. That makes the old result useful for a client revisiting unchanged documents. It cannot tell us which renderer computes a new diagram faster.

## Recomputing all 522 examples

The primary measure is the time to render the complete collection once on a warm engine with document reuse disabled where supported. All times below are milliseconds per batch. The first column of times uses Siren’s public cache switch before the first draw, including warm-up. The next column repeats the same sources with each library’s default policy. Where an API has no switch, both columns use the same observation. The last two add the same application cache, which evicts the least recently used entry (LRU) when space runs out. A record hit copies the result and its links. An SVG hit returns the immutable string.

<!-- node-522 -->
| Node · 522 inputs | Recompute | Default repeat | Record LRU | SVG LRU |
| --- | ---: | ---: | ---: | ---: |
| Siren embedded WASM | 153.28 | 13.56 | 0.684 | 0.678 |
| Siren external WASM | 149.83 | 13.26 | 0.715 | 0.613 |
| Pele | 146.71 | 146.71 | 0.725 | 0.698 |
| Ondine | 87.40 | 87.40 | 1.268 | 1.118 |
| Bezel | 86.89 | 86.89 | — | 1.035 |

| Node · 522 inputs | Recompute range | First pass | Mixed | 32 repeated | Mixed SVG LRU | Mixed record LRU |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Siren embedded WASM | 121.3–224.8 | 551.16 | 106.48 | 0.664 | 112.01 | 95.18 |
| Siren external WASM | 120.2–197.2 | 545.30 | 110.50 | 0.661 | 107.59 | 123.11 |
| Pele | 122.5–168.0 | 487.42 | 123.29 | 7.484 | 106.13 | 112.20 |
| Ondine | 61.4–123.9 | 362.13 | 54.48 | 3.001 | 81.49 | 83.44 |
| Bezel | 77.3–114.6 | 429.13 | 75.25 | 4.440 | 96.29 | — |
<!-- /node-522 -->

**Pele finished first against each Siren build in five of eight rounds.** Dividing the medians gives 4.5% more time for embedded Siren and 2.1% more for external Siren. Comparing within each round first gives median gaps of 9.7% and 4.6% respectively. The ranges overlap. Ondine and Bezel each finished ahead of embedded Siren in all eight rounds. Bezel returns only SVG. Among record APIs Ondine had the lowest median. All engines receive the same source, but their output and validation contracts differ.

**Siren’s built-in cache cut the embedded median from 153.28 to 13.56 ms.** The median of the eight paired speedups was 10.33×. Each warmed pass hit 503 drawings and bypassed 19. The 11 Gantt examples use date-dependent validation. Eight Sankey examples keep the model available to diagnose cycles. With half the sources primed, only 250–255 calls hit and the median rose to 106.48 ms.

**A full application cache mainly measures retrieval and copying.** The lowest median for immutable SVG hits was external Siren at 0.613 ms. Embedded Siren took 0.684 ms for fresh records with links, followed by external Siren at 0.715 ms and Pele at 0.725 ms. These hits skip rendering, so small differences say little about the underlying engine.

A complete application cache has stricter requirements. A source-only key is safe here because the options, clock, output policy and font environment are fixed. Siren’s cache still performs checks, reconstructs link records and applies output policy after a drawing hit. For a service with recurring, identical, immutable exports, caching the finished SVG can avoid that work. For changing access policies or time-dependent diagrams, include those dependencies in the key or skip reuse.

The second table shows the range of process medians for recomputation, plus the median time for each additional workload. The first pass starts with empty caches after import. Mixed means every other input was primed. The 32-input test starts with the larger working set already warm. Reading down a column keeps the workload fixed. The [raw times, hit counts and output digests](data/performance/cache/cache-522.json) include every round.

## What the public API costs

A separate [controlled replay](data/performance/cache/pairs.json) rotates four arms through all starting positions and reverses their order in adjacent rounds. Each arm runs alone in a fresh process. Every Siren arm disables caches before the first draw. The same [worker](../evaluation/cache-worker.mjs) checks every returned record, including links, outside the timer.

<!-- wasm-pairs -->
| Node · 522 inputs | Median (ms) | Range (ms) | Current / row, paired | Current public wins |
| --- | ---: | ---: | ---: | ---: |
| Previous Siren public API | 164.18 | 147.7–189.1 | 0.920 | 6/8 |
| Current Siren public API | 155.71 | 135.1–169.4 | — | — |
| Current Siren factory | 80.13 | 65.0–93.6 | 1.936 | 0/8 |
| Pele public API | 151.07 | 127.0–174.2 | 1.059 | 3/8 |
<!-- /wasm-pairs -->

**The updated public entry beat its predecessor in six of eight rounds.** Its median time fell from 164.18 to 155.71 ms. Within-round ratios show an 8.0% median reduction. Pele led in five of the eight matched comparisons with the updated entry. This control agrees with the larger campaign on the direction of that gap.

The previous and current public entries both load external WASM. Compare those two rows to measure the effect of the changes together. Compare the current entry with its factory to estimate the cost of the registry, grammar, model projection and options layer. The ratio is the median of eight within-round ratios. Values below 1 favor the current public entry. A win is a lower median in the same round.

All three Siren paths returned identical records on these 522 **valid** inputs. The [raw factory](USAGE.md#static-pages-and-streaming) finished ahead of Pele in all eight rounds with a median paired time reduction of 44.5%. It is useful if you already have validated text and only need a drawing. It offers fewer checks and diagnostics on other inputs. The main comparison above uses the public API, which handles malformed diagrams, plugins and editable models.

The simpler [npm benchmark](data/performance/cache/timing.json) alternates Siren and Pele in a single Node process. It shuffles each pass, clocks individual calls and consumes SVG character counts. Over ten passes embedded Siren took 154.43 ms per batch against Pele’s 149.66 ms. Siren’s median call was 209 microseconds and its 95th percentile was 797 microseconds. Pele’s were 188 and 767 microseconds. The [cached control](data/performance/cache/timing-cached.json) recorded 19.48 ms per Siren batch. The main tables use separate processes and check every returned record.

### Compiler settings

The [separate compiler trial](data/performance/cache/speed.json) paired the optional `npm run build:speed` module with Pele. It used the same 522 inputs, cache switch, worker and pinned record hashes. We alternated which engine ran first in eight pairs. Siren won twice. The median times were **176.98 ms for Siren and 152.52 ms for Pele**. On the first pass after import the medians were 850.38 and 551.71 ms.

The speed build (`--opt 3`) grew from 960,411 to 1,363,838 gzip bytes. Its public API matched the default build on 19,915 input occurrences and all 522 custom-measurer cases with caches disabled. We kept the smaller build as the default. This trial measures a short-lived process. Longer-running services may spend a different fraction of their time compiling WASM.

### What changed

The [previous campaign](https://github.com/adewale/siren/blob/f9032b8/docs/CACHE-BENCHMARK.md) measured embedded Siren at 159.63 ms and Pele at 126.14 ms. Compare builds using the matched rounds above. Even a pinned version of Pele can post different timings on a later run.

* [Flat flowcharts](../src/diagrams/flow_path.blood) keep the layered solver but skip the compound hierarchy. Plain labels read the packed glyph advances directly. [Experiments and trade-offs](PORTS.md#what-helped-uncached-wasm) include the inline caption prototype we dropped.
* [Indexed detector dispatch](../tools/model-binding.mjs) still tries candidate expressions in the pinned order. Only the grammar module is loaded once. Each call that requires a public model gets a new model.
* The new checks admitted 45 named-shape flowcharts, 33 Git graphs and 10 ER diagrams in the 522 examples. Blood still parses each admitted source. This avoids constructing a second graph just to validate a string. Invalid or uncertain syntax goes through the full provider. On an [audit of 19,915 occurrences](data/performance/cache/source-checks.json), the full provider accepted all 709 admitted cases (515 distinct texts). Turning off the three checks preserved every observed result or error.
* The external Node entry grew from 138,208 to 138,999 gzip bytes at level 9. The [reviewed size limit](../tests/payload.mjs) for each external JS entry rose by 1 KiB to 136 KiB. The embedded, WASM and raw limits stayed fixed.

## Sizing the cache

These are counts on the fourth pass over the same 522 sources in canonical order. This [untimed scan](../evaluation/cache-limits.mjs) compares every result field to a cache-disabled control and all SVGs to their pinned digests. Hits, misses and bypasses apply to drawings. Evictions and charged bytes cover all four layers.

<!-- limits -->
| Limit (MiB) | Charged bytes | Hits | Misses | Bypasses | Evictions |
| --- | ---: | ---: | ---: | ---: | ---: |
| 0 | 0 | 0 | 0 | 522 | 0 |
| 0.25 | 261,408 | 0 | 503 | 19 | 479 |
| 1 | 1,047,740 | 0 | 503 | 19 | 503 |
| 2 | 2,096,152 | 0 | 503 | 19 | 503 |
| 4 | 3,844,436 | 503 | 0 | 19 | 0 |
| 16 | 3,844,436 | 503 | 0 | 19 | 0 |
<!-- /limits -->

The warmed working set charged **3,844,436 bytes**. At 4 MiB and 16 MiB the same 503 drawings stayed resident. At 2 MiB the FIFO evicted them before their next use. The fourth pass had zero drawing hits, even though some validation and graph data remained reusable. This is a worst case for cyclic scans. An editor revisiting a few sources can get hits with much less space. Measure `cacheStats().drawings` against the actual request order before picking a limit.

[Full scan history](data/performance/cache/limits.json) · [What counts toward the limit](USAGE.md#cache-controls)

## The original 247 inputs

This is the [same subset](data/performance/cache/cache-247.json) used for the 5.32 ms result. We reran every renderer on this machine, including a peer with its own layout and drawing caches. Comparisons across historical machines or releases can be misleading.

<!-- node-247 -->
| Node · 247 inputs | Recompute | Default repeat | Record LRU | SVG LRU |
| --- | ---: | ---: | ---: | ---: |
| Siren embedded WASM | 62.01 | 6.21 | 0.403 | 0.258 |
| Siren external WASM | 60.18 | 5.94 | 0.261 | 0.231 |
| Pele | 62.51 | 62.51 | 0.232 | 0.257 |
| Ondine | 42.01 | 42.01 | 0.363 | 0.368 |
| Bezel | 34.58 | 34.58 | — | 0.384 |
| Agentic Mermaid | 1416.25 | 986.44 | — | 0.405 |

| Node · 247 inputs | Recompute range | First pass | Mixed | 32 repeated | Mixed SVG LRU | Mixed record LRU |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Siren embedded WASM | 58.8–66.7 | 237.01 | 39.58 | 0.165 | 45.34 | 45.17 |
| Siren external WASM | 51.4–70.3 | 213.73 | 39.24 | 0.139 | 40.15 | 40.20 |
| Pele | 56.3–66.7 | 209.49 | 44.23 | 7.833 | 44.65 | 46.91 |
| Ondine | 30.6–47.4 | 174.50 | 20.53 | 2.688 | 22.69 | 21.17 |
| Bezel | 31.1–52.2 | 212.12 | 29.88 | 3.572 | 32.17 | — |
| Agentic Mermaid | 1349.6–1531.2 | 2903.88 | — | 102.374 | 926.01 | — |
<!-- /node-247 -->

**Siren had lower medians on the smaller panel, but each WASM build split its four rounds with Pele.** External Siren took 60.18 ms and embedded Siren 62.01 ms against 62.51 ms for Pele. The median within-round ratios to Pele were 1.003 and 1.031 respectively. These measurements do not establish a consistent lead. With default caching the embedded entry took 6.21 ms. Each warmed Siren pass reused 237 drawings and bypassed ten Gantt cases.

**Agentic Mermaid’s own caches cut its median from 1,416.25 to 986.44 ms.** Its [position and drawing tiers](https://github.com/adewale/agentic-mermaid/blob/f49196e7f5d6d2f0970a4a76fe62644ee5e9d004/src/experimental/position-cache.ts#L21-L43) can each hold 128 entries. In the untimed diagnostic pass its observer recorded 128 drawing hits and 119 misses. Siren fits more of this collection in its cache. Agentic Mermaid also checks rendered geometry and returned 1,285,746 bytes of SVG, twice Siren’s 635,712 bytes. Neither the difference in hit rate nor the byte count alone explains the time gap.

On the 247-input external SVG cache, external Siren took 0.231 ms, Pele 0.257 ms and embedded Siren 0.258 ms. These small differences are sensitive to timing variation.

## Delivery and startup

<!-- delivery -->
| Build | 522 recomputed (ms) | Range (ms) | One new process (ms) | Peak MiB | gzip KiB |
| --- | ---: | ---: | ---: | ---: | ---: |
| Native Blood | 27.79 | 25.9–30.6 | 2.08 | 4.9 | 1951.0 |
| Embedded WASM | 148.58 | 142.4–161.8 | 120.68 | 98.1 | 941.8 |
| External WASM | 149.14 | 129.5–157.2 | 108.29 | 97.7 | 1061.0 |
<!-- /delivery -->

**Both WASM packages load the same binary.** The warm medians differed by 0.56 ms, well within the observed variation. Loading the external file saved 12.4 ms at the median in the one-document launch test. The native worker has a smaller API boundary and bypasses JavaScript.

The [standalone trial](data/performance/cache/delivery.json) uses eight fresh processes per build, three warm-ups and seven measured passes over the same ordered 522 texts each round. Every build reproduced the same 522 reviewed SVG hashes, totaling 1,764,620 bytes. Native calls Blood’s `render_at` in a persistent worker. The Node paths validate the public source, cross the WASM boundary, construct a result object and count UTF-8 SVG bytes. They recorded 5,220 bypasses, zero hits, zero retained entries and zero charged bytes in each worker. The timers consume output lengths and discard results. The earlier Node comparison retains every result for verification, so the two studies can yield different medians.

The new-process column measures launching a new process for one fixed `agentflow` diagram through exit, including input, lazy loading, rendering and output, with warm filesystem caches. The median peak RSS covers the entire batch process including setup. Gzip sizes include the native benchmark worker or the public JS entry and required assets, excluding runtimes. External WASM here means local `/node` delivery. Browser downloads, HTTP caching and streaming compilation are outside this experiment.

## Native result caching

On all 522 inputs, **Zebra’s native Rust cache took 1.03 ms** compared with 38.63 ms for Zebra recomputing and 27.79 ms for native Siren recomputing. Zebra’s median peak RSS rose from 8.15 MiB to 13.85 MiB. Each cached worker saw 522 misses followed by 4,698 hits per layer, including two repeat warm-ups. The timed passes had a 100% hit rate.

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

The [additional controls](../evaluation/wasm-pairs.mjs) require the previous checkout at [f9032b8](https://github.com/adewale/siren/tree/f9032b8) built with the same tools. Set `PREVIOUS` to its `dist` directory. The driver checks the hashes of the old and new JavaScript and WASM assets. Run the source audit after `npm test` to include the two generated edit suites.

```sh
node evaluation/source-checks.mjs > dist/source-checks.json
node evaluation/wasm-pairs.mjs "$PREVIOUS" dist/cache-522.json dist/pairs.json
node evaluation/wasm-pairs.mjs --check dist/cache-522.json dist/pairs.json
npm run build:speed
node tests/speed.mjs --replay
node evaluation/speed-control.mjs --out dist/speed-control.json
node evaluation/speed-control.mjs --check dist/speed-control.json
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
