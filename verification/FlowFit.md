# Flowchart fitting and rerouting

The layout starts at the requested direction and natural width. When the caller
allows a direction change and a width budget is exceeded, another candidate
may rotate the graph. Compact retries in `flow_wrap_fit` clone the graph, tighten
gaps and lower the node and title wrapping limits, stopping at a fit, the
minimum wrap or four trials. An empty render reports zero width. Comparing it
like a real width would discard a valid drawing. Each trial may replace the
incumbent only when it succeeds and is strictly narrower. The caller
uses the winning retry only if it fits. Otherwise it keeps the original
spacing, even when another oversized layout would be slightly narrower.

The bounded model abstracts the retry stage into two fitting and two
oversized widths plus a failed render. It explores all sequences of up to four
trials, including cases where wrapping increases the width. It checks that
the best candidate is attainable, positive and minimal among tried drawings.
The published width must be attainable and every overflow must keep its
original width.
It does not prove fit for indivisible labels or verify the SVG geometry.
Everystate exhausted 80 distinct states at depth 5 with an empty queue.
Disabling the guard in FlowFitBroken.cfg produces a PreserveBest violation
at depth 2 with exit 12. A failed retry replaces the width-3 incumbent with 0.

The flowchart layout audit also followed input order through ranking, alternate
fan permutations, route selection and final label placement. Each accepted
permutation must restore edge identity before drawing. Group-to-member links
must reach the group boundary even if the original route ends under the child.
Border padding must account for existing port ranks and retain clearance for
incoming markers. Loop and ancestor captions are placed after ranking and can
escape those bounds. The final viewport includes them before centering the
title. These are local, synchronous transitions with no shared writer. Native
properties exercise directions, ordering, ancestor links, port gaps, loop
captions and constrained widths separately from the finite model.
