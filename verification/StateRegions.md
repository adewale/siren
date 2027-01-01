# State region numbering

The state parser discards comments and keeps multiline notes opaque. A
composite can contain several independent regions separated by a double
hyphen. The first part of `state_regions` associates each explicit separator
with the region that precedes it. Separators claim IDs in source order.
The next pass assigns the trailing regions IDs in enclosing-state order.
The renderer then uses those IDs to qualify initial and final pseudostates.
All counters are local to one render. The observed problem was an ordering
error, with no cross-render race or lost write.

Reproduce with two sibling composite states, each containing two regions
beginning at an initial pseudostate. Pele gives the first composite IDs 1
and 3 and the second 2 and 4. Assigning an ID at the first closing brace
changes the first pair to 1 and 2, silently moving the second explicit
separator from ID 2 to 3. The native property
`state explicit dividers are numbered before final regions` checks the
expanded state text and SVG IDs for two through five composites.

The finite model covers three successive sibling composites with exactly
one divider and two nonempty regions each. It checks that IDs stay distinct,
contiguous and within range and that every explicit ID precedes every
generated suffix. It abstracts out nesting, malformed inputs, multiple
dividers in one state and all geometry. The deferred version exhausts ten
states at depth ten. The broken control allocates trailing IDs at closing
braces and violates ExplicitFirst at depth four with exit 12.

Run from the repository root.

```sh
node_modules/.bin/everystate -json verification/StateRegions.tla
node_modules/.bin/everystate -json -config verification/StateRegionsBroken.cfg verification/StateRegions.tla
```
