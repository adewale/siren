# Sequence participant metadata

An independent reviewer used “Find implicit state machines in this codebase. Map their states and transitions, and flag any invalid states, races, or lost updates.”

A key with an empty value enters a child mapping. The reader ignores nested keys and restores the top-level scope on dedent. The old implementation could remain in the child and drop a later alias. A native regression checks that a nested field under foo followed by a sibling alias sets the participant label. Parsing is synchronous with local state. The missed update arose from an incorrect scope transition.

The model explores eight statements, with top-level aliases represented by their source position, one abstract child level, ignored nested aliases and unrelated statements. It assumes tokenization and indentation classification succeeded. LastAlias checks that the last top-level alias wins. Everystate visited 81 distinct states to depth 9. With Restore disabled, entering a child and reading a sibling alias breaks LastAlias at depth 3 (exit 12).
