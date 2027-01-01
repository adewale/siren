# Pie parser state audit

After the refactor in e806746, `pie_parse` calls `chart_rows` in `src/diagrams/common/tokens.blood`. That helper waits for a header, reads the body,
enters a multiline description at `accDescr {` and returns to the body
at `}`. Only end of input in the body can publish the model. A missing
header, invalid declaration, invalid number, or unfinished description
rejects it. Title and accessibility setters intentionally replace prior
metadata. A section behaves differently. `pie_section` validates a value
even on repeat visits, then stores and sums only its first occurrence.
The zero value is distinct from an absent label.

Each render owns its parser and drawing. I found no shared writes, race,
or accidental replacement in those transitions. The drawing iterates
accepted labels in insertion order, retaining zero values in the legend.
It skips division for a zero total.

## Model and replay

```sh
node_modules/.bin/everystate -json verification/Pie.tla
node_modules/.bin/everystate -json -config verification/PieBroken.cfg verification/Pie.tla
blood test -k "pie parser validates duplicates"
```

Everystate checked 81 distinct states for two labels, each absent or
assigned 0, 1, or 2, with arbitrary repetitions. The checks cover type
safety, first-value retention, the running sum, complete headers and
descriptions on acceptance, and eventual acceptance or rejection assuming
end of input eventually occurs. The negative control disables duplicate
protection. It exits 12 at `FirstWins` when a second value of 1 replaces
an earlier 0. The Blood duplicate test exercises the actual parser.

The model treats a validated declaration as one synchronous action.
It abstracts string lexing, arithmetic precision and overflow, title
contents, metadata formatting, layout, output limits and SVG rendering.
