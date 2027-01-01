# JavaScript host trials

The binding now lets a bundler discard the renderer when an application imports only `parse`. An esbuild browser bundle containing that export fell from **931,174 to 120,078 gzip bytes**. The renderer bundle grew by 33 bytes. The public parser still has the same providers, plugin registry and diagnostics. A direct import of the distributed portable module still downloads its embedded renderer. Tree shaking requires a bundler.

These are [isolated development measurements](data/host-trials.json) on Node 24.19.0 and Chromium 154.0.8037.57, with the pinned Pele 1.13.0 inputs. Module hashes identify the particular builds. Other renderer work proceeded in parallel. Use the release measurements for current artifact sizes and timings.

## Loading and data

| esbuild browser entry | Before, gzip bytes | After, gzip bytes |
| --- | ---: | ---: |
| Public parse | 931,174 | 120,078 |
| Public render | 931,174 | 931,207 |
| Factory without public models or binary | 5,558 | 5,558 |

The previous module passed a renderer reference to the registry initializer. Creating the registry now requires only the public syntax descriptors. The exported render function passes the lazy renderer at invocation. This keeps the same registry for all models without retaining the binary in parser-only bundles. [The regression](../tests/parse-only.mjs) bundles the real entry, checks for residual payloads, compares model values, and tests independent registration.

* A three-family build with flowchart, sequence and pie occupied 412,334 gzip bytes, compared with 939,966 for the full portable module before application bundling. On 522 documentation examples it handled 154 and reproduced their complete public results. Loading the full module for the remaining 368 would transfer both payloads. Choose a subset for a known workload. Parsed models belong to the module that created them, so fallback must select a provider before parsing.
* The portable build holds one compressed renderer frame and a 54,394-byte decoder. The asynchronous browser entry and external Node entry have no such frames. Both reference the same external WASM filename. The trial browser module plus binary cost 132,055 + 932,378 gzip bytes. This arrangement enables streaming compilation and a separately cacheable binary. [Browser delivery](../tests/browser-delivery.mjs) fetched the module once for each MIME control and matched all 522 source and parsed results with streaming and buffered compilation. Keep both delivery modes. Importing multiple modes in one client can duplicate code.
* Encoding the parser's 191 named entity values in base 36 preserved every lookup but saved only 55 gzip bytes in the full artifact after adding the decoder. Keep the pinned representation. Removing the table from Blood would also break standalone native use.

## Crossings, copies and measurement

One instrumented traversal made 522 render calls, 1,044 allocations and 1,044 frees at the WASM boundary. The host encoded 125,083 bytes and decoded 1,861,762, including text measurements and output. The binding already encodes into linear memory and decodes oversized output while Blood still owns it. Stored views would become invalid on memory growth.

There were 10,306 width callbacks. Deduplicating by text, size and style within each default-font request would leave 5,629. The existing font-aware cache made only 2,909 actual Canvas calls, exactly the number of distinct keys across the traversal. A request-local cache alone would do more Canvas work. Keep custom measurers independent and retain the existing invalidation on font status, identity, descriptors and explicit resets.

A disposable prototype kept an 8 KiB input window and a 32 KiB output window per instance, falling back to temporary allocations for larger transfers. A second variant also memoized the last style and font lookup. Both matched the 522 complete results and reduced exported allocation/free calls from 2,088 to one. Final linear memory remained 589,824 bytes. Median times of nine alternating warm batches on one CPU were 234.4, 238.1 and 211.1 ms respectively in baseline, window and window-plus-style order. Individual batches ranged from 151 to 328 ms under concurrent work. These results cannot establish a speed gain. Neither prototype ships. Keeping caller-owned buffers would require explicit reset on traps and rejection of borrowed views across nested calls.

The first-visit trace is an instrumented local Blob import. It separates decoder and renderer compilation and excludes network transfer. Observer overhead and CPU contention make it unsuitable as a latency benchmark. Use the HTTP first-visit comparison for end-user timings.

## Grammar authority

The public chart transfer preserves parsed pie and info fields directly. Gantt uses the task instants already resolved for public validation. Native and raw hosts retain their own parsers. Graph edits travel as updates to the original source, including direction and stable edge identities. The [model audit](../verification/ModelEdits.md) covers stale publications, expanded-edge ordering and provider lifetime.

A temporary copy of the module bypassed public model construction for source renders except the five families with deferred checks. An unrestricted bypass would leave Sankey cycle diagnostics without a model. Of the 522 documentation inputs, 513 invoked public parsing in the baseline. The broader bypass kept the same drawings on five fixed corpora and 6,000 seeded mutations. It changed **2,853 rejection diagnostics**. It also accepted two extra controls, `sequenceDiagram\na->>pAr: Ping` and `sequenceDiagram\na->>Actor: Ping`. Retrying only on native rejection misses those false accepts. Keep the authoritative parser and the existing limited fast path. The trial changes only a disposable copy and never changes public `parse()`.

## Reproduction

After building the pinned web module, run locally from the repository root. The optional mutation file must contain replayable edit records.

```sh
node tests/parse-only.mjs
node tools/subset.mjs flowchart sequence pie
node evaluation/host-size.mjs
node evaluation/host-grammar.mjs dist/mutations.json
PROFILE_ONLY=1 node evaluation/host-trials.mjs dist/index.js
node tests/browser-delivery.mjs
```

Omit the mutation path for just the fixed corpora and negative controls. To compare two local artifacts, run `node evaluation/host-trials.mjs before/index.js dist/index.js`. It observes each module separately, checks complete results in a fresh page, then alternates uninstrumented batches. The saved prototype traces are historical controls.
