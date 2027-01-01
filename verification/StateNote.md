# State diagram note isolation

I used the Everystate guide and the prompt “Find implicit state machines in this codebase. Map their states and transitions, and flag any invalid states, races, or lost updates.”

The state parser moves from the header into statements. A group pushes an owner, and a closing brace pops it. A multiline note saves its owner and side, accumulates text until `end note`, then appends one note. These transitions are synchronous. The risk is losing note payload when another pass treats it as structural syntax.

I compared the native lexer under development with pinned Pele using this input.

```
stateDiagram-v2
state Z {
A
note right of A
--
end note
}
```

Pele shows a literal divider. The unguarded region pass instead wrote a closing brace and a generated divider declaration into the note. Two additional checks with `A` at the root found that `hello %% there` lost its suffix, and `A -->` followed by `B` lost the line break. Statement folding, region detection and trailing-comment removal should all preserve note lines.

The model starts in one open group and reads one note with zero to four lines. Each line is text, a divider, a comment-bearing line or an arrow continuation. It checks ordered preservation and successful termination. The abstraction represents a folded continuation as a lost line. It excludes whitespace normalization, entity decoding, rendering, group nesting and invalid note syntax.

Running `node_modules/.bin/everystate -json verification/StateNote.tla` checked 683 distinct states at depth 7. Adding `-config verification/StateNoteBroken.cfg` disabled note protection. A one-line divider note violated `Literal` at depth 4, exit 12. This checks the isolation rule in the model. Native comparisons are needed to verify the implementation.
