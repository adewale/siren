# Ordered spatial index

The C4 caption and architecture route queries own one append-only collection
per draw. A claim records its ID in each intersecting strip in insertion
order. A claim covering too many strips permanently disables that index.
Subsequent queries then scan the source collection. Writers never yield
between registering a rectangle and appending it to the source collection.

The finite model uses four claims and three strips. It expands the real
24-strip difference limit down to one. A claim covering all three strips
must trigger direct lookup. Everystate exhausted 781 states. The broken
configuration retains the index after skipping an oversized claim and
violates `Complete` after a single claim. This is a negative control.
No lost candidate or concurrent writer was found in the implementation.

The model assumes finite coordinates, valid ordered extents and unique
monotone IDs. It checks insertion order and membership after expansion.
The Blood properties in `src/layout/spatial_rows.blood`, `c4_render.blood`
and `architecture_tests.blood` also check coordinate mapping, fallback,
and equality against direct overlap or segment checks.

Run `node tools/models.mjs` for both configurations. For the isolated
model use `node_modules/.bin/everystate -json -config verification/SpatialRows.cfg verification/SpatialRows.tla`.
The corresponding `SpatialRowsBroken.cfg` run must exit 12.
