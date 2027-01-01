# Porting with AI agents

Before assigning a module, write down one claim you want a stranger to be able to check. For Siren that might be “Every connection still reaches its intended service when the renderer avoids an obstacle.” A green build alone cannot establish that claim.

## 1. Send a scout first

Give one agent the upstream checkout and the user’s workflow. Keep it independent of the implementation.

> Find the entry points people actually use, examples outside the test directory, release fixtures, saved failures, performance workloads and outstanding bugs. For each, give the exact command, inputs, expected observation and exclusions. Flag any part shared with the port.

Start with `git ls-files`, release notes, generated fixtures, inline test literals and scripts that synthesize data. Pin the source commit, package lock, installed version and toolchain. Check the installed package against the checkout. Record OS, architecture, timezone, clock, fonts and seeds. Read the language skill shipped with that compiler. Here we used the [Blood 0.0.29 distribution](https://github.com/anomalyco/blood/releases/tag/v0.0.29) and its `share/skill/SKILL.md`.

Use the inventory to write a small contract table. Assign an observer to each row.

| Claim | Observe independently | Try breaking it |
| --- | --- | --- |
| Source parses the same way | Ordered fields, map keys, alias identity, error class and position | Reverse a map or clone one shared node |
| A drawing preserves the graph | Service IDs, endpoints, arrowheads and obstacles | Delete a difficult edge |
| The next request has a clean state | Success → callback failure → nested call → success | Leak a width cache or retain an exception |
| A setting works | Change only that setting and verify the original responds | Ignore the option in one family |

Adapted from [RoteFabrik’s workflow](https://github.com/adewale/RoteFabrik/blob/main/PORTING.md). Retain the denominator at every stage. Our 522 documentation examples missed 2,125 additional sources in upstream tests. The first replay after our issue fixes found 70 missed renders, 37 different drawings and 30 different public failures. The [extractor](tools/check-upstream-inputs.mjs) records its boundaries. A source literal does not carry the test’s original options or assertions.

## 2. Separate the answer key from the implementation

Build a small driver for the original before translating it. Save the ordered inputs, stable IDs, raw output or its digest, diagnostics, exit status and any state used by the next operation. Pin the generator revision and hash the resulting sequence independently. Never regenerate expected results from the candidate.

[pele-oracle](https://github.com/firede/pele-oracle) separates the reference release from the version of its fixture writer. It exports parsed models, layout numbers and drawing operations. Borrow that separation even if, like Siren, you [execute the pinned original locally](tests/differential.mjs). A reference patch should assert how many places it touched. Keep it outside the port and disclose whether production uses any shared code.

Test the comparison program on itself. Following [Nimaki](docs/PORT-NOTES.md), our [test](tests/contract.test.mjs) puts the original on both sides of the actual report writer. Three cases must match. Change one byte in the middle drawing's label. Require a single mismatch at that ID, both in the saved trace and in the failing strict run. This catches swapped case order and report writers that silently drop failures.

Capture exact inputs at each boundary. A lone UTF-16 surrogate and a literal replacement character have the same UTF-8 encoding in Node. Our [seeded replay](tests/compatibility.mjs) hashes escaped JavaScript strings and records the exceptional code units. Native and WASI streams get the representable bytes. Run the original against those same bytes. Draw with both a fixed clock and a real browser where the host matters.

## 3. Give agents a failing trace and disjoint ownership

Work backwards from the earliest observable difference. [limu](https://github.com/firede/limu/blob/main/docs/design.md) and the [limu-rs design](https://github.com/firede/limu-rs/blob/main/docs/design.md) separate parsing, layout and drawing. Compare a field, a box and an edge before comparing pixels. Explicitly control font measurement. Preserve raw coordinates when rounding or platform math may explain a one-pixel change.

- **Reference owner** freezes the ordered inputs and records a baseline on each interface.
- **Implementers** each own a family or layer, a minimal counterexample and a property. Use separate worktrees and artifact directories. One integrator owns shared types, generated files and final builds.
- **Reviewer** gets the original failure and a clean checkout. Ask them to make an incorrect implementation pass. Give them a second, unseen set.
- **Integrator** replays all earlier rows after each batch. Commit the failure, repair and evidence in reviewable increments. Push passing checkpoints with a clear account of any outstanding failures.

A useful assignment is “Reproduce this edge mismatch on both engines. Minimize it. Locate the first unequal model field or coordinate. Fix the rule in your files. Generate neighboring cases. Show all changes in the old and new suites, including unexpected improvements.”

For mutable code, give another agent the [audit prompt](AGENTS.md).

> Find implicit state machines in this codebase. Map their states and transitions, and flag any invalid states, races, or lost updates.

Write a small bounded model, exhaust its queue and break one transition deliberately. Require the intended counterexample. Reproduce it against the real implementation. Our [callback model](verification/RenderScope.md) checks isolation. The [host tests](tests/features.mjs) actually throw, re-enter and render again.

## 4. Audit the comparison before declaring victory

1. Delete a result, reorder two IDs and serve a stale report. Each must fail. Validate the digest of the binary that ran. Count outcomes from rows, including timeouts, crashes, refusals and empty outputs.
2. Test the public API and bypass its adapters. Siren’s public parser shares upstream grammar. The CLI, raw WASM and WASI expose independent Blood parsing. Comparing only public models missed failures.
3. Freeze a second range of generated cases before looking. Trial 6,046 exposed a class diagram failure just beyond the original 6,000. After fixing it, keep that range in regression and choose a new holdout for the next claim.
4. Require a positive control for each option. Then cross options with real inputs. All 23 of our targeted probes passed while only two of 522 documents initially matched at `fontSize: 20`. An unchanged reference result cannot demonstrate support.
5. Compare every old case again, even where totals stayed flat. Two unrelated regressions can cancel two improvements. See the [contract tests](tests/contract.test.mjs).

## 5. Preserve deliberate fixes without forgiving regressions

Keep the raw byte verdict. For every exception, identify the upstream issue, prove the desired property separately and freeze the input, both output hashes and allowed fields. Make a new difference, a changed fix **and a disappearing difference** require review.

- For [a crossed service](tests/route-clearance.mjs), verify that changing only two paths preserves all 12 services, nine connections, markers and endpoints and clears five collisions.
- For [headless emoji advances](tests/measure-control.mjs), replace only the measurer in a separate control run. Require the entire affected SVG to return to the original bytes. The presence of an emoji alone proves nothing.

Our [strict comparator](tests/compatibility.mjs) still reports those changes. The [regression check](tests/issue-regression.mjs) asks whether exactly the reviewed differences remain. Never call a passing regression check identical output.

## 6. Rebuild, measure and hand off

From a clean Siren checkout with the [prerequisites](docs/USAGE.md), run locally.

```sh
npm ci --ignore-scripts
npm run verify:fixes
TZ=UTC node evaluation/feature-matrix.mjs
node evaluation/readme.mjs
```

Inspect `dist/compatibility.json` and the per-case files under its run directory. The development check also reproduces the option report, including its known differences. Use `node evaluation/feature-matrix.mjs --strict` to reject any feature difference. Use `npm run verify` for strict identity. Compare [options](docs/verification.md) and real user workflows separately. Recheck the pictures with the target fonts. On an upstream update, [replay both pins](docs/USAGE.md#track-pele) and retire workarounds when their reproductions stop failing.

Benchmark equivalent public calls with the same errors, input order, warm-up, output validation and timing boundary. Alternate engine order and isolate processes. Record cold startup, warm batches, compressed bytes, heap and process memory separately. Our [shared-process and isolated Node comparisons](docs/BENCHMARKS.md) reversed the apparent winner. Publish both results, the tested revision, the remaining gaps and the exact commands.

### Controls worth keeping

* **Test the host before blaming the port.** A bare JS sandbox omitted `URL`. Nimaki dropped links from six diagrams. Supplying the standard constructor made all six agree with Pele. Pin the clock, font backend, URL handling and text codecs alongside the binary. [Host setup](evaluation/ports/portable.mjs)
* **Mutate the parsed object.** Unmodified swimlane models matched all 13 examples even though Siren silently discarded 51 node, edge, title and direction changes. Edit one field, require the reference to react, compare the drawing, then undo the edit. [Keep this test separate from the source corpus.](tests/models.mjs)
* **Check the thing a reader sees.** Six renderers overprinted eight retry captions in [one diagram](docs/PORTS.md#visual-review). Count the rectangles, measure their intersections, verify each label's edge and check the arrowheads. A majority of ports can inherit the same defect.
* **Count repeated inputs.** A 1,342-item benchmark contained 662 unique sources. Measure the original order, then a forced redraw and a pass over unique sources. Keep all three results. A faster editor preview says little about the first visit to an unfamiliar document.
* **Make a large drawing cross the buffer boundary.** Double the number of labels and count font callbacks. A resize that invokes the renderer again can duplicate side effects even when both SVGs look perfect. Exercise nested callbacks and recovery after an error. [Example](tests/web.mjs)
* **Measure rejected optimizations too.** A parsed graph transfer saved work on synthetic chains but lost time on first visits to real inputs. It introduced another wire format and an ID collision. We kept the original parser for difficult inputs. [Basalt and Ondine notes](docs/BASALT.md)
* **Separate reuse from throughput.** If any engine caches validation, publish a second run bypassing it for both engines with the same non-default budget. Verify each output before the timer. Compare warm passes with a first traversal and report the transferred bytes, retained heap and process memory separately.
* **Separate an unreviewed adapter from a failed test.** A schema reader tied to a specific package digest can reject a new build before looking at a single result. Keep that outcome. Compare model fields against the reference, verify the archive bytes and record any new binding by revision and digest. Rescore a copy of the same observations, then verify that no inputs, operations or scoring rules changed. [Siren’s archive check](evaluation/trident-archive.mjs)
