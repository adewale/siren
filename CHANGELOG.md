# Changelog

## 0.1.0-dev.0 · private development candidate

Targets Pele 1.13.0 and uses Blood 0.0.30. No registry release is enabled.

- Draw all 33 pinned families using Blood, with native, WASI, browser and Node entry points. The optional Linux addon is built locally.
- Preserve authored chart text, typed numeric edits, accessibility captions and expanded edge identity. Unsupported structural edits fail explicitly. See [editable fields](docs/data/model-capabilities.json).
- Correct lightning outlines, marker separation, loop captions, obstacle detours, contrast, local calendar ticks and ribbon endpoints. These corrections intentionally change some SVGs. [Strict comparison](docs/verification.md) remains separate from reviewed behavior.
- Keep parser-only clients independent of the renderer. Bound geometry scratch space, share typed paths and index crowded layouts. [Measurement notes](docs/LAYOUT-TRIALS.md) include extra memory costs.
- Ship the installed siren and siren-compile commands with one [CLI implementation](js/compile.mjs), structured diagnostics, offline capability discovery and exclusive file creation. Exercise installed Node and Bun consumers.
- Move interactive Mermaid editing to [Blood By Example](docs/ACCESS.md#edit-a-diagram). The CLI no longer generates HTML. The browser module and editable model API remain available.
- Share packed edge indices, reduce temporary style and metadata allocations, and decode browser frames into WASM memory. Preserve byte-for-byte replay of the reviewed outcomes across compilers.
- Pin complete replay outcomes and test failure recovery, reentry, installation, declarations, browser geometry and upstream upgrade rehearsals. [Run the checks locally](docs/USAGE.md).

Siren’s original code is [MIT licensed](LICENSE). Third-party notices remain in the package. A public release requires a version and an explicit compatibility decision.
