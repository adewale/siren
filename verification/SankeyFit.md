# Sankey fit retries

SankeyFit mirrors the finite measure, check, publish or retry loop in sankey_prefixed. It considers one graph with natural widths one through six, a minimum of two or the natural width if smaller, available widths zero through eight, and a measured overflow outside the plot between zero and four. Zero available means unconstrained. Each fresh call may reduce plot width up to three times. Columns represents the number of times topology has been appended to the current trial graph. The model assumes synchronous single-owner evaluation and abstracts real-valued geometry, labels, gradients, colors and input validity.

The normal check explored 1,454 distinct states, exhausted at depth nine. With graph reuse enabled in the mutant, the second measurement appends another column set without clearing the first. The NoStale invariant fails at depth four, exit 12. In the renderer a new clone of the parsed graph starts each trial. These model traces test the guard against stale state, with native width properties and differential controls covering actual output.

    ../node_modules/.bin/everystate -json -config SankeyFit.cfg SankeyFit.tla
    ../node_modules/.bin/everystate -json -config SankeyFitBroken.cfg SankeyFit.tla
