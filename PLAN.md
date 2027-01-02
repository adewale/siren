# Siren after the 0.1.0 architecture change

See [the rendering contract](SPEC.md) and [release workflow](docs/RELEASE.md). Blood is the single implementation. Native programs, npm and the editor share the same syntax and rendering decisions. Keep editable Mermaid source outside the renderer.

## Ongoing work

1. Improve diagnostics a family at a time. Carry precise token locations across multiline metadata, malformed declarations and semantic failures. Add minimized examples and generated Unicode cases.
2. Measure more of each family's work. Extend early limits on nesting, expanded labels, canvas extent and output allocation. Retain retry accounting and recovery tests.
3. Grow independent semantic and geometry checks. Compare message activations, class compartments, overlapping labels and routed connectors on the same samples. Expand Mermaid's original executable tests beyond the reserved-word controls and source corpora.
4. Improve the optional schematics and text metrics. Check dense layouts and Unicode at small terminal widths. Measure cold start, steady-state rendering and memory on the frozen native panel. Speed is tracked separately from correctness.
5. Keep the [editor](site/README.md), [library](README.md), [CLI](docs/CLI.md) and [reference project](reference/) independently reproducible. Keep the npm dependency graph free of other Mermaid implementations.

The [earlier port plan](https://github.com/adewale/siren/blob/8d352de134c65ef95a4d63594e98f416e9b2c3fc/PLAN.md) records the historical API compatibility effort.
