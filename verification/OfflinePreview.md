# Offline preview ownership

The [offline editor](../tools/offline.html) clears the visible drawing and
disables SVG saving synchronously on edits and example switches. A queued
render can be replaced. A started image decode can still finish after its
preview URL has been revoked. Both the success and failure handlers compare
the candidate Blob with the current one before changing the preview.
Downloads use a fresh URL for the Blob selected at click time. Replacing
the preview must leave that URL usable until its own cleanup.

[The model](OfflinePreview.tla) allows three draft generations and two
downloads. Each generation stands for one possible new Blob identity,
including a return to identical text. Edits can skip the waiting draft.
An empty input or synchronous render failure leaves no preview. Pending
decodes can succeed or fail in any order. An independent latest-draft
oracle checks the current Blob and the Blob available to Save SVG.
Source downloads are allowed in any phase. The two temporary download
URLs may expire in either order and must retain their click-time snapshots
until then.

Everystate exhausted 629 distinct states. Disabling the identity check
violates FreshPreview at depth four. Draft one starts decoding, an edit
clears it, then its stale completion enables saving draft one while draft
two is waiting. This is a counterexample in the broken model. The check
abstracts away startup, debounce duration, actual bytes, browser download
completion and the 30-second cleanup delay. It makes no liveness claim.

Run the two checks from the repository root. Expected exit codes are 0 and 12.

    node_modules/.bin/everystate -json -config verification/OfflinePreview.cfg verification/OfflinePreview.tla
    node_modules/.bin/everystate -json -config verification/OfflinePreviewBroken.cfg verification/OfflinePreview.tla
