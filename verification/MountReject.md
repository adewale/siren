# Rejected browser updates

A rejected update keeps the last good drawing. It is reported once. The request can arrive inside a sanitizer, after an outer draw has replaced the cached sizing but before its SVG reaches the page. The rejected options stand, so they may also be too strict to draw the last good diagram again.

[The checker](MountReject.tla) explores 10 states with at most two rejections and one outer draw. In the [broken control](MountRejectBroken.cfg), a rejection marks the mount stale instead of restoring the committed sizing. The redraw then fails its own budget, clears the mark and leaves the abandoned sizing behind. The fifth state shows the abandoned drawing after a resize. Without any nesting, the same control reports one rejection twice.

[The Chromium regression](../tests/mount-sanitize.mjs) reproduced both on the previous build. `mount` now restores the committed sizing when a draw is abandoned or an update is rejected. [MountPublish](MountPublish.md) describes the earlier rule, which marked the mount stale.

The model assumes one element with a successful first drawing. It omits font changes and hidden drafts. A hidden draft followed by a rejected update can still be reported twice, as in Pele.
