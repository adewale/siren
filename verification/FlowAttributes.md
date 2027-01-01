# Inline flowchart mapping audit

The audit used the Everystate guide and the prompt “Find implicit state machines in this codebase. Map their states and transitions, and flag any invalid states, races, or lost updates.”

The outer shape-data scanner in `flow_node` reads through a closing brace, ignoring braces within double quotes. The inner `flow_properties` scanner then reads key/value pairs. After a colon it can enter either single or double quotes. The matching close returns to ordinary text. A comma or newline inside a quoted value must never finalize the field. A doubled single quote consumes both bytes as a single escape. Parsing is synchronous with local state, so the failure here is a premature field transition, not a concurrent race.

Before the change, the input `A@{ label: 'a, b' } --> B` rendered the first node with only `'a`. Pinned Pele renders `a, b`. The old scanner only toggled on double quotes. The new parser preserves the comma and matches the upstream outer lexer's distinct handling of braces. The native test varies the quote, preceding shape assignment and label, and checks rejection when a closing brace breaks a single-quoted mapping.

The model starts after one colon and explores up to six content tokens per quoted field. Escapes are atomic. Input has already passed the outer lexer, so a literal closing brace is allowed only within double quotes. It does not check nested YAML, decoding, arbitrary malformed input or eventual progress. The `Intact` invariant checks that no content token commits or closes the mapping, and exactly one field is emitted at finish.

Running `everystate -json verification/FlowAttributes.tla` exhausted 30 distinct states at depth 9. Disabling single-quote mode with `FlowAttributesBroken.cfg` violated `Intact` at depth 3 with exit 12. A single-quoted value enters plain mode and its first separator commits a field.
