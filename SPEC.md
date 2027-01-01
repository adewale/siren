# Siren rendering specification

Siren is a Blood implementation of the [Pele](https://pele.run) text-to-SVG rendering path. The behavioral reference is the exact release and Git object in [upstream.lock](upstream.lock). The name of the project and executable is Siren. Generated CSS and accessibility identifiers retain the Pele vocabulary for host compatibility.

## Contract

1. Accept one UTF-8 Mermaid document on stdin, preserve significant indentation and Unicode, normalize line endings, process front matter and comments, and identify both the engine family and Mermaid syntax name. Cover all 33 families in the pinned release. Distinguish unrecognized headers, bad input and limits. Return either one SVG or an error without partial markup.
2. Parse and lay out diagrams in Blood. Share native implementations of measuring, escaping, tokenization, geometry, date arithmetic, graph layout and serialization when Blood lacks a library. Never call a JS renderer, look up examples by content or embed reference SVGs in a runtime. Keep the oracle exclusively in development.
3. Target Pele's default styles, arrow directions, node identities, labels, spacing, grouping, palette, accessibility metadata and source order. Preserve the intent of edges, annotations and cardinalities. Track omissions and layout changes as differences even when the SVG is well formed.
4. Expose a native CLI, WASI streams and a self-contained Node/browser module with typed `render`, `detectType` and `supports` exports. The last two test the header only. The SVG result includes dimensions and both type names. Enforce the input and output budgets in [README.md](README.md) and keep per-call state isolated.
5. The browser must recover after rejected input, resize output buffers without truncation and discard trapped instances. Web references must be validated and hosts can disable them. Check the mount and zoom lifecycle against the pinned host in Chromium. Measure labels with the host canvas where available, and compare real browser outputs separately from headless results. Extension registration, editable parse trees, custom measurer injection, and full Pele configuration are outside the currently implemented rendering API. Do not infer general compatibility from the documentation corpus.

## Verification and comparison

- Run all checks locally. No GitHub Actions or hosted jobs. Keep incremental commits and push reviewed milestones to `adewale/siren`. Treat upstream releases as explicit review decisions. Regenerate derived code, compare both releases on the union of their examples and review changed paths and regressions before changing the pin.
- Use native property tests and seeded fast-check values, including malformed and multilingual inputs. Exercise at least 6,000 edits of real examples. Check well-formed XML, finite positive dimensions, deterministic results, encoding, bounded failure and recovery. Preserve every prior exact match in the reviewed corpus, check every family and guard every accepted case.
- Have independent agents use the audit prompt and [Everystate](https://github.com/mattzcarey/everystate) procedure in [AGENTS.md](AGENTS.md). Require a passing finite model and a failing negative control for each modeled invariant. Keep bounds, counterexamples and native tests together. A model is an abstraction of the code.
- Compare the same inputs in both engines, with the same time and timezone. Report acceptance, detection, dimensions, byte equality, matched raster output, label retention, module sizes and warm latency. Separate browser completion from visual correctness. Report limitations, failing families and counterexamples.
- Compare every documentation example visually in the same browser at a common scale. Review representative pairs for legibility, hierarchy, routing, crowding and style. Provide side-by-side renderings with source text and zoom. Pixel differences measure similarity, not beauty.
- Validate the packed build as a Trident candidate after the local gates pass. Keep candidate results independent of Pele's scores. Leave release rankings unchanged and deliver a patch for Trident while its push workflow is enabled.

## Release decision

A development build must reproduce from a clean clone, pass native and browser checks and disclose remaining discrepancies. A compatibility release additionally requires full comparison of native and web results across the pinned, Trident, Mermaid 13 and generated suites, equivalent rejections and direct review of public API behavior. Do not promote a development build automatically. See the [work plan](PLAN.md) for dependencies, evidence and status.
