# Quoted Kanban descriptions

An independent reviewer used “Find implicit state machines in this codebase. Map their states and transitions, and flag any invalid states, races, or lost updates.”

The scanner enters a quoted description at the opening quote and returns on its matching close. A metadata opener within the description is literal text. The old scanner could take that opener as the start of card metadata and read on into following rows. The Blood property tests use both an embedded opener alone and an embedded opener followed by a genuine assignment. This is a local synchronous scan without shared mutable state.

The model explores eight normalized events, each a boundary quote, metadata opener or other text. It assumes escaped HTML quotes have been normalized and checks that the scanner selects the first opener outside the label. It omits YAML values and card placement. Everystate checked 81 distinct states at depth 9. With Protect disabled, a quote followed by an opener violates OutsideLabel at depth 3 (exit 12).
