# Sequence lexer and event ordering audit

The independent audit used the Everystate guide and the prompt “Find implicit state machines in this codebase. Map their states and transitions, and flag any invalid states, races, or lost updates.”

After the diagram header, a statement starts in initial mode. A participant declaration reads an ID, then optionally a configuration object and an alias. The first closing brace returns control to the outer statement. Physical newlines inside the object belong to the metadata. A hash can start a comment outside an object, subject to the participant ID and entity rules. A newline ends that comment. A semicolon or newline terminates an ordinary statement. Only a complete statement may append events. The later lifetime pass checks event ordering against actor creation, activation and destruction. These passes run synchronously over private data.

I compared 23 probes with pinned Pele. The old whole-line check for an opening brace could start pending metadata inside an alias or comment. This swallowed subsequent messages and rejected valid input. A hash after metadata could also reject a valid participant. Semicolon-separated messages were merged into a single message. These were state and ordering errors with no concurrent writer.

The following input reproduced the alias issue. The first line after the header declares a literal alias. Pele draws both messages in order.

    sequenceDiagram
    actor A as Joe @{ literal
    A->>B: first;B->>A: second

The revised parser checks the declaration prefix before entering configuration mode. The probes now agree with Pele, including metadata with embedded separators, tab-delimited declarations and a following alias. Native properties exercise these cases and check event order. Pele rejects an invalid statement following a semicolon in a color declaration, so the tests separately check that rejection and safe rendering of a disallowed color value.

The model explores streams of up to ten abstract tokens. It checks configuration origin, inert payloads and strictly increasing message positions. It abstracts the ID/hash distinction, JSON validation, rendering, EOF flushing and actor lifetimes. Everystate exhausted 1,421 states at depth 11. The negative control enters configuration from an alias after reading an ID, violating ConfigOrigin at depth 4 with exit code 12.

Run the checks from the repository root.

    node_modules/.bin/everystate -json verification/SequenceTokens.tla
    node_modules/.bin/everystate -json -config verification/SequenceTokensBroken.cfg verification/SequenceTokens.tla
