# Lessons from porting Pele to Blood with AI agents

Our original verification command accepted a **blank diagram**. We removed the contents of one SVG, kept its dimensions and ran the real checker. It reported 522 renders and zero failures. For 145 examples, any nonempty output hash could satisfy the check. Adding more examples under that rule would have given us more false confidence. [How we reproduced it](docs/ROOT-CAUSE.md)

Before assigning a module, write down one claim a stranger can check. For example, “Every connection still reaches its intended service when the renderer avoids an obstacle.” Then break the connection and make sure the release command fails for the right reason.

[Divide the work](#3-give-agents-a-failing-trace-and-disjoint-ownership) · [Check compatibility](#5-make-the-verdict-hard-to-fool) · [Measure performance](#6-find-out-what-got-faster) · [Track upstream](#8-hand-off-a-port-someone-can-update) · [Measure completion](#11-separate-the-work-log-from-the-scoreboard) · [Test distribution](#12-install-the-product-twice) · [Remove duplication](#13-deduplicate-after-finding-the-invariant)

## 1. Send a scout first

Give one agent the upstream checkout and the user’s workflow. Keep it independent of the implementation.

> Find the entry points people actually use, examples outside the test directory, release fixtures, saved failures, performance workloads and outstanding bugs. For each, give the exact command, inputs, expected observation and exclusions. Flag any part shared with the port.

Start with `git ls-files`, release notes, generated fixtures, inline test literals and scripts that synthesize data. Pin the source commit, package lock, installed version and toolchain. Check the installed package against the checkout. Record OS, architecture, timezone, clock, fonts and seeds. Read the language skill shipped with that compiler. Here we used the [Blood 0.0.30 distribution](https://github.com/anomalyco/blood/releases/tag/v0.0.30) and its `share/skill/SKILL.md`.

Use the inventory to write a small contract table. Assign an observer to each row.

| Claim | Observe independently | Try breaking it |
| --- | --- | --- |
| Source parses the same way | Ordered fields, map keys, alias identity, error class and position | Reverse a map or clone one shared node |
| A drawing preserves the graph | Service IDs, endpoints, arrowheads and obstacles | Delete a difficult edge |
| The next request has a clean state | Success → callback failure → nested call → success | Leak a width cache or retain an exception |
| A setting works | Change only that setting and verify the original responds | Ignore the option in one family |

We adapted [RoteFabrik’s workflow](https://github.com/adewale/RoteFabrik/blob/main/PORTING.md). Beyond the 522 documentation examples, we found 2,125 more sources in upstream tests. Replaying them exposed 70 missed renders, 37 different drawings and 30 different public failures. We [resolved 136 of the 137 disagreements](docs/verification.md#what-happened-to-the-137-disagreements) and kept one routing correction.

Keep both the [extracted inputs](tools/check-upstream-inputs.mjs) and the original tests. A source literal loses the options, setup, edits and assertions around it. Record what the extractor skipped and assign someone else to check its counts against the upstream files.

## 2. Separate the answer key from the implementation

Build a small driver for the original before translating it. Save the ordered inputs, stable IDs, raw output or its digest, diagnostics, exit status and any state used by the next operation. Pin the generator revision and hash the resulting sequence independently. Never regenerate expected results from the candidate.

[pele-oracle](https://github.com/firede/pele-oracle) separates the reference release from the version of its fixture writer. It exports parsed models, layout numbers and drawing operations. Borrow that separation even if, like Siren, you [execute the pinned original locally](tests/differential.mjs). A reference patch should assert how many places it touched. Keep it outside the port and disclose whether production uses any shared code.

Test the comparison program on itself. Following [Nimaki](docs/PORT-NOTES.md), our [test](tests/contract.test.mjs) puts the original on both sides of the actual report writer. Three cases must match. Change one byte in the middle drawing's label. Require a single mismatch at that ID, both in the saved trace and in the failing strict run. This catches swapped case order and report writers that silently drop failures.

Capture exact inputs at each boundary. A lone UTF-16 surrogate and a literal replacement character have the same UTF-8 encoding in Node. Our [seeded replay](tests/compatibility.mjs) hashes escaped JavaScript strings and records the exceptional code units. Native and WASI streams get the representable bytes. Run the original against those same bytes. Draw with both a fixed clock and a real browser where the host matters.

**Trace dependencies through the delivered artifact.** Siren has no runtime npm dependencies. Its JavaScript package still contains generated Pele grammar and browser helpers, and the full embedded build includes a decoder. List what you translated, generated, bundled or delegated to the host. Keep the licenses and pins with that list. Mark every comparison where both sides use the same code. [Siren’s dependency inventory](docs/PORTS.md#dependencies-and-provenance)

## 3. Give agents a failing trace and disjoint ownership

Work backwards from the earliest observable difference. [limu](https://github.com/firede/limu/blob/main/docs/design.md) and the [limu-rs design](https://github.com/firede/limu-rs/blob/main/docs/design.md) separate parsing, layout and drawing. Compare a field, a box and an edge before comparing pixels. Explicitly control font measurement. Preserve raw coordinates when rounding or platform math may explain a one-pixel change.

- **Reference owner** freezes the ordered inputs and records a baseline on each interface.
- **Implementers** each own a family or layer, a minimal counterexample and a property. Use separate worktrees and artifact directories. One integrator owns shared types, generated files and final builds.
- **Reviewer** gets the original failure and a clean checkout. Ask them to make an incorrect implementation pass. Give them a second, unseen set.
- **Integrator** replays all earlier rows after each batch. Commit the failure, repair and evidence in reviewable increments. Push passing checkpoints with a clear account of any outstanding failures.

A useful assignment is “Reproduce this edge mismatch on both engines. Minimize it. Locate the first unequal model field or coordinate. Fix the rule in your files. Generate neighboring cases. Show all changes in the old and new suites, including unexpected improvements.”

For property-based tests, generate a valid example, change one feature and run the same operation on both engines. Shrink the failing input while preserving the original kind of disagreement. Save the minimized example, generator version, seed and case index. Keep checking the next valid operation after a failure. A renderer that recovers cleanly can still have rejected the wrong input. [Siren’s edit generator](tests/edits.mjs)

For mutable code, give another agent the [audit prompt](AGENTS.md).

> Find implicit state machines in this codebase. Map their states and transitions, and flag any invalid states, races, or lost updates.

Write a small bounded model, exhaust its queue and break one transition deliberately. Require the intended counterexample. Reproduce it against the real implementation. Our [callback model](verification/RenderScope.md) checks isolation. The [host tests](tests/features.mjs) actually throw, re-enter and render again.

## 4. Test the paths users take

| What appeared to work | What exposed the gap | Test to keep |
| --- | --- | --- |
| All 522 Node drawings matched in an early run | Calling the packages in a real browser produced 333 different SVGs. The browser used Canvas for text widths. | [Render inside the browser](tests/chromium.mjs) as well as rasterizing saved files. |
| The public parser rejected bad input | Shared JavaScript validation could stop a case before the Blood parser ran. | [Call the CLI, raw WASM and WASI directly](tests/standalone.mjs) on the same valid and malformed inputs. |
| All 13 unmodified swimlane models matched | Siren ignored 51 changes to nodes, edges, titles and directions. | [Edit one field](tests/models.mjs), require the original to react, compare the drawings and undo the edit. |
| All 23 targeted option probes passed | With `fontSize: 20`, only two of 522 documents initially matched. | [Sweep settings across real inputs](evaluation/feature-matrix.mjs). Count cases where the reference visibly changes separately. |
| Nimaki lost links in six drawings | Our sandbox had omitted the standard `URL` constructor. Restoring it resolved all six differences. | [Check host capabilities](evaluation/ports/portable.mjs) before filing a port bug. |

Keep a second set of cases unseen during development. Trial 6,046 exposed a class diagram failure just beyond our first 6,000 generated edits. After fixing it, keep that range in regression and choose a fresh holdout for the next claim.

## 5. Make the verdict hard to fool

Keep progress reporting, regression checks and strict comparison separate. A progress report can count how many diagrams rendered. A regression check can accept an explicitly reviewed correction. A strict comparison must fail on every unexplained or intentional difference. Test each command’s exit status from a clean checkout.

1. Delete a result, reorder two IDs and serve a stale report. Each must fail. Validate the binary digest. Count timeouts, crashes, refusals and empty outputs separately.
2. Publish the denominator for each claim. Our [43 suites](docs/verification.md#pinned-replay) contained 113,532 comparisons across 18,675 distinct input hashes. Acceptance agreed everywhere. Of 66,804 drawings, 65,738 matched byte for byte (98.40%). The 46,728 shared rejections belong in a separate count.
3. [Compare every old observation](evaluation/compare-replays.mjs) after each optimization. Equal totals can hide one regression and one improvement. Keep build identity separate so a new binary can reproduce the previous observations.

When [comparing other ports](docs/PORTS.md), record each port’s upstream revision and export mode. Bezel drew the same 5,634 inputs as Pele, yet its own CSS prefix gave it zero byte matches. Pelago drew 5,258 inputs in each of two modes, with zero exact matches in static mode and 5,255 in themeable mode. Keep raw equality, then check labels, geometry and appearance independently.

### Preserve deliberate fixes

Keep the raw byte verdict. For every exception, identify the upstream issue, prove the desired property separately and freeze the input, both output hashes and allowed fields. Make a new difference, a changed fix **and a disappearing difference** require review.

- For [a crossed service](tests/route-clearance.mjs), verify that changing only two paths preserves all 12 services, nine connections, markers and endpoints and clears five collisions.
- For [headless emoji advances](tests/measure-control.mjs), replace only the measurer in a separate control run. Require the entire affected SVG to return to the original bytes. The presence of an emoji alone proves nothing.
- For [eight overlapping retry captions](docs/PORTS.md#visual-review), check label ownership, intersections and arrowheads. Six renderers shared this defect. Counting labels or taking a majority vote would have missed it.

Our [strict comparator](tests/compatibility.mjs) still reports those changes. The [regression check](tests/issue-regression.mjs) asks whether exactly the reviewed differences remain. Never call a passing regression check identical output.

## 6. Find out what got faster

Start with one claim about one build on one workload. “Siren beat Ondine” hides the most useful result. Our optional Linux Node binding won all eight pairs on 522 repeated inputs. Ondine won all seven first traversals in the browser diagnostic. The [measurements](docs/BENCHMARKS.md) support both conclusions.

Run timing jobs serially, away from the swarm’s builds. Give each engine the same inputs, options, failures, clock and warm-up. Rotate the order across fresh processes or pages. Check each engine’s outputs against its own saved results before timing. Report medians, ranges and the number of paired wins. Keep failed calls in the timed workload.

| Question | Experiment | What we learned |
| --- | --- | --- |
| Did drawing get faster? | Run the original order, force redraws, then run unique inputs. State which passes were warm. | The 1,342 occurrences contained 662 unique sources. Preview reuse saved 634 draws. The gain disappeared on the warm unique pass. |
| Did the expensive work disappear? | Count requests on both sides of the host boundary. | [Width requests](docs/data/performance/draw-work.json) fell from 28,753 to 14,740. Canvas still measured 3,716 strings in both runs. |
| How much does validation cost? | Give both engines the same non-default parser budget and verify unchanged output. | This disabled Siren’s validation reuse and simple-source shortcut. Standard Siren went from ahead of Pele to behind it in Node. |
| Will users notice a smaller download? | Measure compressed bytes, import through first result, retained heap, resident memory and peak memory separately. | The embedded module shrank 12.2% and started sooner, yet retained 2.13 MiB more process memory. |
| Does a microbenchmark predict the mix? | Repeat the experiment on ordinary documents as well as synthetic stress cases. | Reducing copies saved 25.6% of CPU time on labelled chains and 6.8% on the mixed corpus. |

**Write down when reuse is safe.** Siren keeps the last preview and a [bounded set of recurring drawings](verification/Recurring.md). It returns fresh public objects. Change the font between identical inputs, mutate the returned links, replace a provider and try a time-dependent diagram. Compare each result with a fresh instance. The [bounded model](verification/Preview.md) spells out the assumptions. The [runtime tests](tests/repeat.mjs) challenge them.

**Test each limit independently.** Both our [validation map](tests/public-source.mjs) and [response map](tests/preview-commit.mjs) hold up to 1,024 entries. Evicting a validation retires a key and can hide a response map that grows forever. Exercise the binding with independent keys. Vary source lengths to hit the byte or character ceiling before the entry ceiling.

**Separate a return visit from a new document.** A shuffled deck still contains the same sources. [Run the first full pass](evaluation/visits.mjs) before any correctness warm-up. Save every output long enough to hash it after the clock stops. Then repeat with a different permutation, keeping the previous renderer in the rotation. Report both times and the memory retained after collection.

**Time the work the port controls.** A [browser PNG trace](docs/PNG.md) put less than a tenth of elapsed time in SVG generation. A faster layout cannot directly accelerate the browser’s decoder or canvas encoder. Keep every export in the ranking and validate both SVG and PNG hashes in a separate trace.

**Make a large output cross the buffer boundary.** Count callbacks as well as bytes. Growing a buffer by rerunning layout doubled the width calls on a 120-message sequence from 242 to 484. [Returning the completed drawing once](verification/WebOutput.md) fixed that. No successful headless DaveBench drawing crossed the threshold, so this fix could not explain the benchmark gain.

**Keep the failed experiments.** [Agentic Mermaid’s Basalt branch](docs/BASALT.md) records changes its authors declined after measuring them. Our graph-transfer prototype saved work on synthetic chains, introduced an ID collision and still lost time on real first visits after the collision was fixed. Record the workload, the reason for dropping the change and what evidence would justify another attempt.

## 7. Audit the benchmark itself

When two engines get different scores, compare their saved outputs before editing either port. Keep the original verdict and attach any diagnostic replay separately.

- **Identical bytes, different verdicts.** The same SVG passed for Siren and timed out for Pele. Replaying those exact files with a longer observer budget passed for both. Another identical pair still timed out at 60 seconds. Report those as [observer limits](docs/TRIDENT.md#structure-and-geometry).
- **A new build with an old version number.** Trident’s model reader recognized only an earlier Siren archive. We checked the packaged module and compared model fields across all 33 families before adding a local review for the exact revision and archive digest. [Rescore a copy](evaluation/trident-archive.mjs) and require the control, peer outcomes, operations and scoring rules to stay unchanged.
- **Same evidence, different checkout.** Moving Trident changed a missing adapter field into a renderer failure for both engines. The scorer used its current directory to interpret absolute stack frames from the original run. Record the original source root and [check that replay preserves the peer’s score](docs/TRIDENT.md#mermaid-fidelity).

## 8. Hand off a port someone can update

On an upstream release, keep the old pin and fixtures. Compare the old and new originals on the union of their inputs before changing the port. Then run the port against each original. This separates upstream changes from regressions and shows which workarounds can retire. Review added, deleted and reordered IDs. Reordering source documents can change generated edits even with the same seed. [Siren’s update procedure](docs/USAGE.md#track-pele)

For a port you can hand to another team, leave the source and artifact hashes, the commands to reproduce the results, a minimal failing example for each open issue and a list of deliberate differences with their tests. Have an agent who did not implement the change reproduce one success and one failure from a clean checkout.

For Siren, install the [prerequisites](docs/USAGE.md) and run locally from the repository root.

```sh
npm ci --ignore-scripts
npm run verify:fixes
node evaluation/compare-replays.mjs
node evaluation/check-readme.mjs
```

Inspect `dist/compatibility.json` and the per-case files in its run directory. The replay check compares observations with the pinned baseline. The README check uses the committed benchmark reports. For strict identity, run `npm run verify` and `TZ=UTC node evaluation/feature-matrix.mjs --strict` separately. Both currently flag [documented differences](docs/verification.md). Report those verdicts alongside the regression results.

## 9. Inspect what an optimization removes

On Siren, a parser import kept almost the entire renderer alive. The registry initializer captured a reference to a lazy renderer, so a bundler still had to ship it. Passing the renderer only when drawing [removed 87% of the parser-only download](docs/HOST-TRIALS.md). Rendering still costs essentially the same number of bytes. Bundle an installed consumer that imports only the feature you intend to measure. Test its output, inspect the retained modules, and keep a size ceiling on that consumer.

We also tried skipping the shared public grammar. A drawing test made the shortcut look plausible. A rejection test found two invalid sequence names that became valid and 2,853 changed diagnostics. Retaining the grammar protects callers that use error positions to highlight text. A proposal to delete a dependency should include the exact user obligations that will move with it.

Three practical checks are worth repeating on another port.

1. **Test unchanged input through the edit path.** Parse a document, draw it, change one field, revert it, draw again. Include text significant to the transport. Siren sent unchanged chart text through a NUL-delimited model protocol. An inserted control character crashed a valid source call. Retaining the authored source until a real edit fixed it. The [regression](tests/edited-models.mjs) also checks explicit invalid edits.
2. **Recreate the observation independently.** Change an accepted width while leaving the SVG, update a verdict without changing its evidence, or swap two same-looking input rows. All must fail. Pin successful results and full errors. Save the original run, render with a separately built candidate, and inspect the [proposed delta](evaluation/replay-delta.mjs) before changing any checked-in digest. A clean replay of the same new program establishes repeatability only.
3. **Freeze the experiment before delegating it.** Resolve both revisions *before* starting a build. A branch can advance while a worker compiles. Give each worker its own checkout. Compare the delivered artifact hash as well as the Git revision. Run timings on an idle machine, include paired same-binary controls, and report changes in allocations separately. A 13% improvement on a large obstacle set can coexist with a slowdown on small charts.

Record environmental assumptions with the reproduction. A zoom test compared the page's inherited serif font to a direct draw with the default sans-serif face. For calendar parity, a one-hour transition in the US missed both a half-hour change on Lord Howe Island and historical sub-minute offsets in Kathmandu. Keep the original failing example even after adding generated cases.

## 10. Make your conclusions survive a second reviewer

Ask one agent to recompute the headline from raw samples, another to challenge the categories, and a third to run the instructions outside the checkout. Give them the artifact digest and the exact claim. Three corrections from [our final review](docs/FINAL-REVIEW.md) are worth reusing.

- **Name the horizon.** On 522 examples Siren's Node binding beat Ondine by the planned median, 44.1 vs 61.7 ms. On the last pass Ondine led, 40.2 vs 42.5 ms. Even an untimed verification pass warms a process. Publish the first and last passes next to the median, and record how many times each process has seen the inputs.
- **Separate a changed example from a failing example.** A routing repair moved a label in a second diagram that was already clear. Using that second reference as a mandatory failure broke both test hosts. Keep the real collision as a witness. For the second diagram, check both renderers and deliberately move an edge through the caption to prove the detector works.
- **Treat observer failure as its own outcome.** A Trident label check exceeded eight seconds during concurrent builds. With the same deadline on a quiet host it passed. The SVG hashes were identical. Retain both results, the deadline and the stage that expired. A timeout does not establish missing content.

## 11. Separate the work log from the scoreboard

We completed 179 planned tasks and missed eight numerical targets. The plan had a row for running each experiment and recording a decision. A rejected experiment satisfied that row. A reader scanning only the completion count could reasonably expect a faster product.

Before splitting a project among agents, write three things next to each goal.

| Record | Example |
| --- | --- |
| User operation | In a fresh Node process, time module import through the first SVG. Measure process launch separately. |
| Success condition | Complete the same work in under 49.3 ms with the expected drawing. |
| Evidence that can change the decision | Fresh processes, a pinned input, the delivered artifact hash, the observed distribution and an interleaved control. |

Keep the target when the machine changes. Rerun the baseline to find out whether the change helped. Report both comparisons. A faster native binding cannot close a portable bundle target. A smaller parser download cannot close a renderer target. List the cost of any binary the loader fetches later.

**Profile inside the target runtime.** In our warm rendering sample, roughly nine tenths of the time was spent inside WebAssembly. Even eliminating all other work could save only about a tenth on that workload. We spent a trial halving calls across the boundary and saw little movement in elapsed time. Count calls and bytes to explain the result, then time the complete operation. Use the profile to decide who should work next.

**Stop the other workers for timing.** Parallelize investigation, correctness checks and independent code review. Record smoke tests under load as smoke tests. Run the final timing jobs one at a time, with a known output digest and a fixed amount of work. A machine shared with several compilers is a poor place to decide whether a change bought two percent.

## 12. Install the product twice

Hand the archive to a clean project outside the source tree. Give an agent the same instructions an ordinary user would receive. Have it render a file, pipe input, capture a diagnostic, try an existing destination, and use each package entry point. Repeat in another supported runtime.

Siren already had a native executable and an npm package. The apparent quick start still required acquiring a compiler or knowing how to make an unpublished archive. A public repository, a local package, a registry package and a downloadable executable are four different ways to reach a user. List which ones work today.

Our [installed Node and Bun comparison](evaluation/access.mjs) checked every returned field, including errors. The runtimes agreed on every successful drawing. A malformed JSON fragment produced different prose in one rejection. Running Pele on both runtimes reproduced the difference. A portable test should keep the language-specific text as evidence, compare the code and location explicitly, and fail on unexplained changes. Removing the entire error message from the comparator would hide new problems.

For command-line tools, exercise two writers racing for a new path. Checking whether the file exists and then opening it creates a window for lost updates. Use exclusive creation and verify that the loser leaves the winner’s bytes alone. Model [what happens after a failed write](verification/CliOutput.md) too. Preventing overwrite does not guarantee atomic publication.

## 13. Deduplicate after finding the invariant

Look for repeated state transitions as well as copied lines. In two Siren layout passes, the caller had already settled the order of the vertices. Each then copied both neighbor lists, sorted them and put them back. One shared operation could take ownership of a list, skip lists shorter than two elements and preserve ties. A property checks both incoming and outgoing lists. In two grammars the accepted direction tokens differ, so we shared only the assignment to the active group and kept validation local.

Run a [small exact-block scan](tools/duplicates.mjs) as a lead generator. Check whether the two copies should always change together, whether one is a generated artifact, and whether they are meant to check each other. Sharing code between a renderer and its independent observer can erase the only test that would have caught a mistake. A zero count says nothing about near-duplicates, common algorithms written differently or redundant work at runtime.

## 14. Upgrade a compiler with two controls

Keep a checkout on the old compiler as well as a checkout of the previous release. Build the new source with both compilers. Run the reviewed suite and the unfiltered comparison in separate trees. The first pair tells you whether changing compilers changed behavior. The second comparison catches a regression that both compilers would faithfully reproduce. Pin the compiler archive, bundled notices, system compiler and linker. Check the requirements for other architectures even when the build host stays the same.

Compare the archive, executable, portable module and observation hashes separately. For example, changing a CLI flag can change an npm archive without changing the renderer that a browser benchmark measures. Give a result the identity of what actually ran. A compiler update can leave an executable identical and still change what callers need to build it.

## 15. Borrow the decision before borrowing the implementation

Read an independent implementation in the target language. Ask what it can decide earlier. [Blood’s Mermaid package](https://github.com/anomalyco/blood/tree/v0.0.30/pkg/mermaid) can compare layout widths before painting. A port that tries several orientations and wrapping widths by generating full SVGs pays for rejected drawings. Count how often the choice occurs, test the tie order and error fallback, then measure that subset as well as the default workload. In [one width trial](evaluation/flow-width/README.md), we skipped a 2,371-byte discarded drawing at 304 px. At 960 px there was nothing to skip. Generating fewer bytes in that path does not establish a speedup in a benchmark without width constraints.

Look for a shared limit on intermediate work. One capped graph per recursive call can still allocate many times the intended budget. Charge dummy vertices and routing probes before allocation, share the balance across nested calls, and test both exhaustion and recovery. Keep the last complete drawing when the contract allows fallback. Copying another renderer’s numerical limits could reject inputs your own public API promises to handle.

## 16. Keep the rounds when reporting a win

On [247 shared diagrams](docs/data/performance/current/current.json), Siren’s portable median was 37.95 ms and Ondine’s 39.18 ms. Each won four rounds. On [522 diagrams](docs/data/performance/current/node-current.json), Ondine beat portable Siren in all 12 process medians, while the Linux binding beat Ondine in 11. A single speed ratio would hide both the change of winner and the cost of requiring a native binary.

Keep the source IDs, shuffled order, engine order, per-pass times, warm-up count, completed outputs and the artifact of each participant. Pair the previous version with the new one. Run an identical executable twice as an extra control. In [our flag trial](docs/data/performance/current/flags.json), two copies of one binary gave different medians. If a supposed compiler win is smaller than that discrepancy, rerun before changing the defaults.

Compare how much work the programs do, then test the proposed explanation. [Blood’s Mermaid package](docs/BLOOD-MERMAID.md) emitted about twice as many SVG bytes as Siren on their common inputs and still finished sooner. That result rules out a simple story about the number of bytes. It cannot distinguish the effects of text metrics, intermediate representations, number formatting and allocation. Change one at a time.

## 17. Give both sides the same instant

A repeated-render test compared two correct Gantt drawings at different instants. The live “today” marker moved from 267.37 to 267.38 pixels between calls. The test usually passed because the clock rarely crossed a rounding boundary inside the comparison. Pinning a timezone alone would still leave the failure.

Pass one timestamp through every equivalent path. Then [test a clock change deliberately](tests/models.mjs). Render a short schedule at minute 54, then 55, then 54 again. Require the marker to advance and return. Compare source and reused models to the reference at each instant. A frozen clock makes equality meaningful, while the moving clock catches stale caches.

## 18. Test the second renderer against the first renderer’s intermediate values

An invisible link in a flowchart can still have a visible caption. When adding a terminal preview, we initially filtered out the whole link. The SVG painter hid the stroke and kept the label. Check independent decisions such as path visibility, label position and marker choice. Exercise [the smallest counterexample](src/scene/scene_tests.blood) as well as a complete corpus. For new output formats, check the emitted elements or display cells directly. A screenshot of an ordinary diagram would have missed this bug.

## 19. Freeze the package before testing installation

A source checkout can hide missing generated files and broken links. Rebuild the shipping entries, pack once and record a digest. Install the same archive into independent projects under each supported package manager. Require a match before installation and try a deliberately wrong archive. In Siren, [the installed checks](tests/installed.mjs) also caught a relative documentation link to a file outside the archive. The source code and the rendered SVGs were fine. A reader following the link after installation still got a broken experience.

Reusing a build directory can also ship too much. Our generator refreshed every reachable public type but left files that had become unreachable. The package included the whole directory. [Check the generated file set in both directions](tools/model-capabilities.mjs) and [introduce a stale file deliberately](tests/model-capabilities.mjs). Review differences between measured and distributed archives even when the renderer hash is unchanged.

## 20. Separate finishing the experiment from meeting the target

Give the plan checker and the acceptance test different jobs. The first should require evidence for every trial, even a failed one. The second should recompute results from individual samples and fail when a goal is missed. Keep the original units, thresholds, build and workload in the test. A faster optional native module tells you little about the portable entry.

On [our rerun](docs/PERFORMANCE.md#eight-original-budgets), the Node memory median cleared the threshold by about 21 KiB. Half the processes exceeded it. Rounding both the median and the limit to one decimal place made them look identical. Keep enough precision to check the decision and report how often individual runs fail. A borderline median gives little assurance about the next machine.

## 21. Test what happens after the failure

A user opened diagram A. While the container was hidden, an edit queued diagram B. A tighter edge limit rejected the next edit. The first check passed because A was still on screen. Showing the container published B from the old queue.

Ask an independent agent to extend each failure trace by one more action. Try a resize, a retry, a settings object edited in place or a callback that starts another edit. Check the source, result, displayed content and notification order together. [Observe every DOM insertion](tests/mount-sanitize.mjs) if the final screen could conceal an intermediate mistake. [Test the broken version](verification/MountLimits.md) to make sure the scenario actually reaches the failure.

## 22. Measure the defaults people run

An option can have the same value when supplied or omitted and still change how a library runs. Our CLI always passed `links: true` and `images: true`. That disabled the renderer’s fast path on simple inputs. [Inspect the arguments](tests/package-cli.mjs) and compare the installed command with the public API on the same source.

Read the quick start like a script. If validation already renders the full diagram, telling people to check it and then save it doubles the work. Give each job one command and test the instructions from a clean project.
