# ER table row boundaries

The native parser in `src/diagrams/schema_tokens.blood` scans complete ER
table rows before parsing field tuples. A double quote starts a field
comment and a backtick starts a quoted identifier. Only the same delimiter
exits each state. Newlines inside these tokens belong to their text.
An unquoted closing brace completes the current record. The next record
may start before the next line break. All state is local to one render.

`SchemaRows.tla` checks up to eight tokens, a single active table at a
time, both quote kinds and repeated tables. A separate grammar supplies
valid token prefixes and counts completed tables. The reader must emit
exactly that many closing braces at each prefix. The abstraction assumes
the lexer has identified table openings and excludes relationship
cardinalities, attribute spelling, and text rendering.

Everystate explored 77 distinct states. The broken configuration clears
the quote on a physical newline. A table opener, comment opener, newline
and literal closing brace then increment the reader's counter while the
grammar still expects comment text. The negative run exits with status 12.

The independent audit reproduced this class of bug on native input with
a brace at the end of a quoted comment line. The seeded regression also
checks that a following table on the same line remains visible.

Run both configurations with `node tools/models.mjs`. Run the parser tests
with `blood test --engine native -k schema --seeds 24`.
