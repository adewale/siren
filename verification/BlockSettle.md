# Block label settling

The model follows the proposals in `src/diagrams/block_labels.blood` and the bounded retries in `block_render.blood`. Both stacks use the same measured gap. Applying their requests sequentially must leave the larger proposed gap. The renderer measures the resulting layout again and keeps the extra gap only if the total area of overlapping labels decreases by at least one square pixel. Otherwise it clears the gaps and lays out every ancestor again.

The model checks one shared boundary, two requests per round, up to three rounds, and integer gap deficits and measured overlap scores from zero through two. It assumes a synchronous render, a visible tree and a common parent already located. It abstracts measurement as a nondeterministic score. It does not check floating-point geometry or prove that a better layout always exists.

Run both configurations from the repository root.

    node_modules/.bin/everystate -json -config verification/BlockSettle.cfg verification/BlockSettle.tla
    node_modules/.bin/everystate -json -config verification/BlockSettleBroken.cfg verification/BlockSettle.tla

The first check exhausted 2,055 distinct states at depth 14. The negative control failed `SharedMaximum` at depth 4 with exit 12. Its two requests of one each increased an initially empty gap to two because the second calculation used the first update as its baseline. In the renderer both proposals are staged before either is applied. The native block properties check repeated labels, nested grids and bounds.
