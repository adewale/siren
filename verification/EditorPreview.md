# Ownership of the editor preview

The [hosted editor](../site/editor.js) keeps the last good drawing on screen while a worker renders the next edit and the browser decodes it. Either can finish after a newer edit. Without a check, a late image could replace a newer one or become exportable after its deadline.

- An edit or retry disables SVG export at once and revokes the pending image. The last good image stays visible and is marked as stale. Switching or resetting a sample clears it.
- Decoding can finish in any order, even after its 15-second deadline. Only the current candidate can publish an image or report a failure. `FreshPreview` checks the displayed, pending and exportable images against the expected generation and phase.
- Each download owns a temporary URL. `SavedSnapshot` checks that its contents survive a later edit and the expiry of other downloads. The source can always be downloaded, even when it contains an error.

[EditorPreview](EditorPreview.tla) covers three generations and two downloads. The checker exhausted 1,300 states. The broken configuration removes the candidate check and violates `FreshPreview` at depth four, where a render times out and its late image is then published.

Each browser event runs atomically up to an asynchronous boundary. The model assumes that request IDs and deadlines discard old worker replies, and treats rejected input, renderer errors and worker timeouts as one rejection. It omits page teardown, SVG bytes and the browser’s own download handling. [The browser tests](../tests/site.mjs) hold back real worker replies and image decodes to exercise the same orders in the controller.
