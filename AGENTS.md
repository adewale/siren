# Working on Siren

Run verification and upstream comparisons locally. Do not add GitHub Actions workflows. Use `npm run verify` to check the pinned build and `npm run upstream -- latest` for an on-demand release check.

Run `blood check` and `blood test` with the pinned toolchain. Add a property test for every parser or layout change. Keep regressions as small deterministic cases. Implement missing libraries in Blood. Keep runtime dependencies independent of the test oracle.

Keep modules traceable to the upstream paths. Generate expected output only from the pinned Pele sources. Compare the entire corpus when changing the pin and describe any new divergence.

For changes involving state, have independent agents audit with this prompt.

> Find implicit state machines in this codebase. Map their states and transitions, and flag any invalid states, races, or lost updates.

Read the [Everystate verification guide](https://github.com/mattzcarey/everystate/blob/fa358130f6278257a5e29f9367006aecb8e8f2f8/skills/formal-verification/SKILL.md). Check finite TLA+ models with Everystate and document the bounds, assumptions and counterexamples. Reproduce findings against real code before claiming a bug.
