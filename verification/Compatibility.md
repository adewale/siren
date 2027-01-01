# Compatibility decision audit

> Find implicit state machines in this codebase. Map their states and transitions, and flag any invalid states, races, or lost updates.

Reviewed the compatibility gate at 4643c6d. The intended invariant is that release eligibility requires a new strict run with all five suites complete, no observed differences and no missing API exports.

## Decisions and ownership

* `tools/check.sh` verifies the pin, runs unit and native regression checks, builds and tests both WebAssembly targets, then runs `tests/compatibility.mjs`. A failed command stops the shell. The development mode requests a report and never authorizes a release.
* A process checks the pin and documentation identities before collecting observations. Each `probe` in `tests/differential.mjs` either returns a record with its differences or throws. Classified rejections still participate in comparison. `record` rejects empty suites and duplicate identifiers.
* Documentation, Trident, Mermaid 13, options and generated edits run in sequence. A failed comparison stays in the in-memory summary even after a later success. Compatibility combines those counts with missing exports. Any gap fails a strict run. An unexpected exception or missing checkout also stops the run.
* The diagnostic files in `dist` have shared names. In a disposable directory I called `record("documentation", rows, true)` with a failing row, then called it again with a different, successful row. The first in-memory result still counted one failure. The JSON held only the second row. I also seeded an earlier compatibility report, supplied an invalid checkout and observed exit 1 with the previous report still present. Overlapping invocations can lose reports, and an interrupted run can leave stale evidence. Use separate worktrees for concurrent runs and rely on the strict process exit for eligibility. A future report consumer should require a unique run identity and successful completion.
* The native runner honors the `SIREN` executable override. Use the just-built binary for release comparisons. The model assumes stable inputs and executable identity for the duration of a run.

## Finite verification

```sh
node_modules/.bin/everystate -json verification/Compatibility.tla
node_modules/.bin/everystate -json -config verification/CompatibilityBroken.cfg verification/Compatibility.tla
```

Everystate 0.4.14 checked 1,776 distinct states (4,444 generated). Each suite is reduced to one pass or fail observation. Index zero represents the export check. One process can abort before deciding, and other writers can replace its summary arbitrarily. Terminal states stop. This is a safety check of the decision logic. It assumes the observations themselves are correct and excludes partial writes, build races, live code changes and the behavior of untested inputs.

The negative control reads the shared report for the release decision. Everystate exited 12 on `FreshFullPass`. The fifth suite fails, a different run replaces the failure report with a pass, then the mutated process authorizes release. The inspected strict code reads its own observations, so this counterexample applies to the mutant.

## Implementation follow-up

The integrated check now unsets the executable override before building, serializes local verification with flock where supported and writes a building marker before the first test. Each differential run saves its observations and summary in a unique directory, records the revision and module digest, then atomically publishes the summary. Failed or interrupted verification cannot certify a release. Keep separate worktrees when running concurrent builds.
