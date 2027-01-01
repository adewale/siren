# XY token context audit

An independent review used the Everystate guide and the prompt “Find implicit state machines in this codebase. Map their states and transitions, and flag any invalid states, races, or lost updates.”

Each call starts in the initial state. An axis enters range mode, with brackets switching it to categories. A series enters series mode, with brackets switching it to numeric points. Closing brackets restore the outer mode. A direct line break finishes an axis or series. Quoted content is opaque to the bracket and newline transitions. Processing is synchronous with no shared mutable state.

The model checks up to twelve tokens. It explores quoted payloads, individual bracket pairs, statement boundaries and a mixture of axis and series statements. It checks the resulting token mode against the statement and bracket scope. It abstracts the byte scanner and omits malformed syntax, whitespace, comments and accessibility directives.

Running `node_modules/.bin/everystate -json verification/XyTokens.tla` exhausted 101 distinct states at depth 13. The negative control with `-config verification/XyTokensBroken.cfg` returned exit 12 at depth 5. Closing a quote inside a category list restored axis mode, so a subsequent numeric category would become a range number.

An independent set of 24 native probes found a separate end-of-input mismatch. After `xychart-beta` and `line [1,2]`, Pele accepted a trailing `accDescr {never closed` and emitted no description. The lexer now follows that terminal transition. A native property checks both this case and a closed multiline description. The bounded model does not cover that case.
