# Repeating a source render

Each public module owns a FIFO map of successful built-in source validations.
Reusing an entry skips the public grammar pass. A second successful draw can admit a raw
result to the separate [recurring preview cache](Recurring.md). Every
call still checks the final output. Structural validation only applies
to the original restricted options, even after a successful draw.
A parsed model has separate identity and never enters the map. Registration
clears the map before any subsequent call can look up a replacement provider.

The [audit](../AGENTS.md) followed a default call, repeated call, replacement,
eviction, custom budget and a call through a retained model. The independent
review found no lost provider update. It did reproduce stale font widths when
a face was replaced without changing the face count. The separate font cache
now tracks loading events and status. Call `forgetTextWidths()` when changing
fonts without an observable face count, load event or status change.

The [model](Validation.tla) checks dispatch for one source, one built-in and
one replacement. A default call may populate or reuse the map. Overrides are
independent. Registration and eviction may occur between calls. It assumes a
synchronous lookup and no calls into plugins while admitting an entry. It
does not model GC, font metrics or individual grammar rules. Everystate
exhausted six states at depth three. With invalidation disabled, a draw,
replacement and repeated draw violate Current at depth four. The regression
in [models.mjs](../tests/models.mjs) also checks budget changes, FIFO pressure,
mutable model isolation and a retained model after replacement.
