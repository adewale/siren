# Which Siren editor should I use?

**Share [Siren’s standalone page](ACCESS.md#try-siren-without-installing-anything) for a quick offline edit.** Run `./node_modules/.bin/siren --editor` after [installing the local archive](ACCESS.md#start-with-a-local-archive). A recipient needs only the resulting HTML file and a browser with WebAssembly. Use [Blood By Example’s workbench](https://github.com/adewale/bloodbyexample/tree/ab3062be6d3bf2eefc1b92c83c5b84ac61db7192) for longer sessions, especially when drafts need to survive a reload.

| When you… | Standalone Siren | Blood By Example |
|---|---|---|
| Start editing | Three examples, optional starting file, plain text and in-memory drafts | [Nine samples](https://github.com/adewale/bloodbyexample/blob/ab3062be6d3bf2eefc1b92c83c5b84ac61db7192/site/siren-panel.js#L2-L11), [CodeMirror highlighting](https://github.com/adewale/bloodbyexample/blob/ab3062be6d3bf2eefc1b92c83c5b84ac61db7192/site/editor.js#L284-L308), browser storage, reset and zoom |
| Submit a costly diagram | Rendering occupies the main thread. Use trusted inputs. | A [module worker](https://github.com/adewale/bloodbyexample/blob/ab3062be6d3bf2eefc1b92c83c5b84ac61db7192/site/siren-worker.js#L1-L14) handles layout. The page sets a 15-second deadline when posting a job. |
| Make a syntax error | The [preview clears](../tools/offline.html#L88-L127) immediately. | The [last valid drawing](https://github.com/adewale/bloodbyexample/blob/ab3062be6d3bf2eefc1b92c83c5b84ac61db7192/site/siren.js#L19-L34) stays visible, marked stale. |
| Save | The source remains available during errors. SVG saving requires a current decoded image. | Same rule. The [workbench](https://github.com/adewale/bloodbyexample/blob/ab3062be6d3bf2eefc1b92c83c5b84ac61db7192/site/siren.js#L46-L90) also filters and recolors the SVG before preview and export. |

The [standalone build](../tools/offline.mjs) embeds the package’s browser entry. The [reviewed workbench bundle](https://github.com/adewale/bloodbyexample/blob/ab3062be6d3bf2eefc1b92c83c5b84ac61db7192/runtime/siren/README.md#L13-L27) uses Siren’s older `16bd565` factory and Blood parser without the public JavaScript model grammar. Expect differences in diagnostics, spacing and exported bytes.

## What to share

Keep the one-file demo small. Leave the full editing experience in Blood By Example and share regression cases across the two projects.

- **Worker lifetime.** Test a stalled render followed by an empty or overlong edit. The [workbench queue](https://github.com/adewale/bloodbyexample/blob/ab3062be6d3bf2eefc1b92c83c5b84ac61db7192/site/siren.js#L92-L114) clears the old deadline before rejecting that edit. The earlier worker can keep running. Keep its deadline until it finishes or terminate it and verify that retry starts a fresh worker.
- **Stale results.** Delay both a success and a failure until after a sample switch. Neither may change the current preview or re-enable export for an older draft.
- **Downloads.** Edit immediately after clicking Save. The downloaded bytes should match the preview at click time, even after its URL is revoked. Invalid source should still download intact.

This assessment reviewed [Siren’s Chromium tests](../tests/offline.mjs), its [bounded preview model](../verification/OfflinePreview.md) and the [workbench tests](https://github.com/adewale/bloodbyexample/blob/ab3062be6d3bf2eefc1b92c83c5b84ac61db7192/tests/siren.py#L58-L151). Siren’s Chromium suite passed. For Blood By Example, the [controller probe](../evaluation/editor-worker.mjs) ran the pinned controller in Chromium with a simulated worker that never replied. After 16 seconds on a controlled clock, the normal timeout had terminated the worker. Following either a blank edit or a 32,769-character edit, the worker had received no termination call. Export stayed disabled in all three cases. This isolates the controller’s deadline handling. It does not establish how often real renders stall.

Run the same probe with `node evaluation/editor-worker.mjs /path/to/bloodbyexample/site/siren.js` at the linked revision.
