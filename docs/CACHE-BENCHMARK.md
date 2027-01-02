# Caching repeated renders in Node

## What the comparison measures

The [driver](../evaluation/cache.mjs) runs a fresh Node process for each engine and cache setting in each round. It uses the 522 distinct Pele documentation sources and, separately, the [247 inputs shared by the wider port comparison](data/performance/resources-all.json). Both keep the original source bytes. The smaller set has 112 flowcharts. It also includes Agentic Mermaid, whose API produced SVG for all 247 cases. We left it out of the larger comparison because it rejected two info examples and one Gantt example in a separate preflight.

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

Start in a [built checkout](USAGE.md) with the pinned Pele sources and Node 24. Prepare the [Bezel adapter](../evaluation/ports/README.md#prepare-bezel-and-the-four-trident-engines) and set `BEZEL` to its verified `bezel.js`. Absolute compiler paths can affect its hash. The driver requires the exact adapter in the recorded comparison. Set `P` to an empty scratch directory and `AM` to [Agentic Mermaid at f49196e](https://github.com/adewale/agentic-mermaid/tree/f49196e7f5d6d2f0970a4a76fe62644ee5e9d004). Use fresh output names.

```sh
export TZ=UTC
npm install --prefix "$P" --ignore-scripts --no-fund --no-audit --save-exact ondine@0.0.3
(cd "$AM" && bun install --frozen-lockfile && bun run build)
node evaluation/cache-control/check.mjs
node evaluation/cache.mjs --ondine "$P" --bezel "$BEZEL" --panel 522 --rounds 8 --out dist/cache-522.json
node evaluation/cache.mjs --ondine "$P" --bezel "$BEZEL" --panel 247 --agentic "$AM" --rounds 2 --out dist/cache-247.json
node evaluation/cache.mjs --check dist/cache-522.json
node evaluation/cache.mjs --check dist/cache-247.json
```

Use `--verify-only` in place of `--out FILE` to check all selected engines without timing. The separate `--check` validates stored schedules, pinned SVG aggregates, hit accounting and summary arithmetic. It needs the built Siren checkout and pinned sources. Only rerunning the workers checks the actual returned values.

The [outer cache controls](../evaluation/cache-control/check.mjs) exercise eviction order, multibyte costs, failed requests and protection against caller mutations. The finite [LRU model](../evaluation/cache-control/ResultLru.tla) tracks four keys with costs 1, 1, 3 and 4 against a budget of 3. Synchronous hits refresh the order. Misses insert after eviction or leave the queue unchanged if oversized. Clear resets occupancy. Everystate reached six states. Its negative control forgets to debit an evicted entry, charging four units after fetching keys 1 and 3. This checks the accounting model only. Siren’s own [cache budget model](../verification/CacheBudget.md) covers its separate publication rules.

```sh
model=evaluation/cache-control/ResultLru
node_modules/.bin/everystate "$model.tla"
node_modules/.bin/everystate -config "${model}Broken.cfg" "$model.tla"  # expected invariant failure
```
