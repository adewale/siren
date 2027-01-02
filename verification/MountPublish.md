# Nested browser callbacks

One outer draw can trigger one synchronous callback before the host commits its DOM fragment. It either returns, replaces the mount, updates the same handle or submits a rejected update. The model tracks display ownership, request generation and one cached width. Each branch ends with a resize. The expected drawing comes from the callback outcome, independently of the publication guard.

[The checker](MountPublish.tla) explores 14 states. In the [broken control](MountPublishBroken.cfg), a rejected nested update stops the outer DOM insertion but leaves its natural SVG available to resize. The fifth state exposes that discarded drawing. [The Chromium regression](../tests/mount-sanitize.mjs) observed that sequence on the previous build. It also checks transient DOM insertions, render callbacks, replacement ownership and a later successful update.

The model assumes one element and a successful first drawing. It omits arbitrary recursion, asynchronous hooks, font changes and failures outside the nested update. The browser regression also exercises replacement during the first drawing.
