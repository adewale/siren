# Treemap section stack

An independent reviewer used the prompt “Find implicit state machines in this codebase. Map their states and transitions, and flag any invalid states, races, or lost updates.”

A row removes sections with equal or greater indentation. The closest surviving section owns the new row. Only a section may join the stack. The native parser previously allowed leaves to enter the stack and rejected deeper rows attached to them. The Mermaid 13 example with entries named Mid and Under leaf reproduced that rejection. The updated parser and Pele both keep the two as siblings. The treemap property tests vary the indentation jump and check parent IDs and totals. The parser runs synchronously and each call owns its stack.

The model compresses the stack into three indentation levels. It checks every sequence of up to six section or leaf declarations against a separate map of the expected parent at each depth. It assumes tokenized valid rows and omits numeric aggregation, whitespace scanning, style assignment and layout.

Everystate checked 140 distinct states at depth 7. The negative control pushes each leaf. A first leaf followed by a deeper row selects parent 1 instead of the root. NearestSection failed at depth 3 with exit 12.
