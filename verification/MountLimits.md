# Mounted diagrams and changing limits

A visible mount shows a diagram with one edge. Its owner can hide the element, request a one- or two-edge diagram with a budget of zero, one or two edges, and reveal it. Repeating those actions explores 33 states. A pending model can be published only while the latest request is valid. On rejection the only model available for refresh must be the last drawing.

The [broken control](MountLimitsBroken.cfg) leaves a pending model in place. Hide the first diagram, queue a larger diagram and reject the next update with a zero budget. The queued drawing now differs from the last visible one. Revealing the mount could display an unapproved draft. The [Chromium regression](../tests/dom.mjs) checks the SVG, the render callback, the error and recovery using a single mutable options object.

The model assumes synchronous updates, pure option reads, a snapshot of the latest successful parse budget and successful layout for accepted inputs. It excludes reentrant callbacks, destruction, font changes, DOM errors and independent config mutations. Browser tests exercise actual parse limits and the generated [host patch](../tools/browser-zoom.patch).
