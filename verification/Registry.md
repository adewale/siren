# Provider lifetime

The independent audit used the [Everystate procedure](../AGENTS.md) and the prompt “Find implicit state machines in this codebase. Map their states and transitions, and flag any invalid states, races, or lost updates.”

Registration replaces the current provider for a type. A parse captures that provider before executing any user code. Success records the exact provider and configuration in a module-private WeakMap keyed by the returned object. Rejection leaves existing records intact. Drawing an unknown object fails. JavaScript runs these steps synchronously but a plugin can reenter registration during its own parse. No registry lookup is allowed to retarget an existing model. A plugin must return a fresh object for each independent edit.

The model explores one kind, three providers and one retained record. It permits arbitrary registration while parsing or after success, failed parses and drawing an earlier model. It checks dispatch identity, excluding GC, mutable configuration, plugin internals and source editing. The positive run exhausted 156 states at depth 11. The mutant consults the registry at draw time. It violated Bound at depth 5 after BeginParse, Register, Commit and Draw. The corresponding reentrant override in tests/models.mjs exercises the real code.

The review also reproduced three independent data problems. In-place edits could vanish when reconstructing native input, options.config was dropped and a raised input limit was lost when passing the original source to Blood. These require separate tests because a correct provider alone does not guarantee correct field values.
