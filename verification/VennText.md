# Venn text ownership

An independent reviewer used the prompt “Find implicit state machines in this codebase. Map their states and transitions, and flag any invalid states, races, or lost updates.”

A set or union establishes the current region for following indented text. Blank lines, comments and bare titles preserve it. A new style line or explicit text statement clears it. Named text can precede the target region. The parser therefore stores assignments until all regions are known and ignores unknown targets. The state belongs to one synchronous parse. The previous implementation retained the current region across style lines and rejected forward references. The native property tests reproduce both conditions and the independent review's indented negative-number case.

The model explores seven statements and three regions, A, B and their intersection. It compares the chosen owner of an indented or explicit text line with the most recently eligible declaration. The abstraction assumes valid statement boundaries and omits lexical errors, the actual strings and geometric rendering. Everystate checked 104 distinct states at depth 8. The negative control retained A after a style line. The next indented statement selected A when it explicitly named B, violating CorrectOwner at depth 4 with exit 12.
