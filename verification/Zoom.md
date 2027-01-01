# Zoom interaction audit

The browser host is generated from the pinned Pele sources plus
[the local patch](../tools/browser-zoom.patch). Reapply with `npm run upstream`.
A patch conflict is a signal to compare the next Pele implementation and
remove any hunks that upstream has fixed.

[Zoom.tla](Zoom.tla) models one live control bar at fit, an intermediate
zoom or maximum zoom. A keyboard action may move focus to another control.
Press, drag and release track one contact. Replacing the SVG drops the old
contact. The mounted control subscribes to viewport movement while enlarged
and unsubscribes when reset or destroyed. Destruction is terminal.

The checks require that focus names an enabled control or is outside the
bar, that the subscription matches the zoom state and that a discarded
drawing cannot have a pending contact. Everystate visited 13 distinct states
and exhausted the queue. [The negative control](ZoomBroken.cfg) disables
focus transfer. After Zoom in and Zoom out, the model leaves focus assigned
to the disabled Zoom out button. Chromium drops that focus to the page in
the unpatched build.

The model assumes sequential event callbacks, three representative scale
levels and default controls. It excludes pinch geometry, layout, DOM event
retargeting and arbitrary application callbacks. [The browser tests](../tests/dom-zoom.mjs)
exercise those control transitions plus real mouse and touch dispatch,
a dragged link, short containers with scrollbars enabled, tall drawings,
padding and note-width changes. In particular, revealing Reset used to
trigger a scrollbar, then an observer-driven redraw that lost the user's
zoom. The compact toolbar prevents the width change at its source.
