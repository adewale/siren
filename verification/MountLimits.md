# Mounted diagrams and changing limits

A visible mount shows a diagram with one edge. Its owner can hide the element, request a one- or two-edge diagram with a budget of zero, one or two edges, and reveal it at either of two widths. Repeating those actions explores 54 states. A mount keeps its text, so an update while hidden is checked when the element is shown. On rejection the only text available for refresh must be the last drawing, and that drawing must fit the new width.

The [broken control](MountLimitsBroken.cfg) keeps the earlier fit after a rejection. Hide the diagram, update it with a zero budget and reveal it at the other width. The last good drawing returns at its old width, and nothing later asks for another fit. The [Chromium regression](../tests/dom.mjs) reproduced this for a syntax error and a Sankey cycle on the previous build. It also checks the SVG, the render callback, the error and recovery using a single mutable options object.

The model assumes synchronous updates, pure option reads, a copy of the limits and configuration at each update and successful layout for accepted inputs. It excludes reentrant callbacks, destruction, font changes, DOM errors and a last drawing that its own options reject at the new width. Browser tests exercise actual limits and the generated [host patch](../tools/browser-zoom.patch).
