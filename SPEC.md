# Siren rendering contract

## Ownership

The `siren` workspace member in [package.blood](package.blood) is the product implementation. It has an empty capability list. A call to [render](src/core.blood) consumes Mermaid text and options, runs preprocessing, family parsing, layout and drawing, and returns one owned `Drawing` or a typed `Error`. A retry can reuse the parsed data and debits the same budget. Each invocation starts with a fresh budget. The library has no registry of mutable diagrams.

[consumer](consumer/) depends on the package directly. [cli](cli/) is the native Blood command. [wasi](wasi/) provides a stream command. [web](web/) implements the WebAssembly adapter. Only the adapter has the synchronous string-copy import. The JavaScript module instantiates one WASM image, validates host argument types, copies results and maps failures. It drops a trapped instance. Family detection, syntax decisions and all rendering belong to Blood. The editor worker is a consumer of the packed npm module.

The authoritative public entry points are `render`, `detect`, `families`, `supports_scene`, `layout_scene`, `scene_static_svg`, `scene_terminal`, `scene_text` and `diagnostic_json`. Header detection is a hint. Never equate detection with successful rendering.

## Inputs and outputs

| Blood | npm | Meaning |
| --- | --- | --- |
| `Options.now` | `now` | UTC instant for date calculations. Seconds in Blood, milliseconds in the CLI and JS. Defaults to Unix epoch. |
| `font_size`, `padding` | `fontSize`, `padding` | Base text size in pixels, default 16. A padding of −1 selects each family's default. Families may use specialized typography and spacing. |
| `max_width`, `auto_direction` | `maxWidth`, `autoDirection` | A positive width requests fitting. The default is unconstrained. Supported layouts may change direction when enabled below the breakpoint, 640 by default. Fitting is best effort. |
| `links`, `images`, `responsive` | same | Default true. False suppresses generated anchors, image elements or the responsive sizing rule respectively. |
| `limits.input`, `limits.output` | `limit`, `outputLimit` | Inclusive UTF-16 units. Defaults 50,000 and 4,000,000. |
| `limits.edges` | `maxEdges` | Default 5,000. Bounds expanded flowchart and swimlane links, class and ER relations, state transitions and sequence messages. |
| `limits.layout`, `limits.routing` | `maxLayout`, `maxRouting` | Optional cumulative work quotas for instrumented layout and routing operations. These count algorithmic work, not milliseconds. |

`Drawing.kind` is the canonical family, `mermaid_type` identifies the Mermaid form, `width` and `height` describe the SVG viewport. The JavaScript equivalents are `type` and `mermaidType`. [TypeScript declarations](js/index.d.ts) define the npm surface. The underlying ABI is private. There are no model constructors, edit commands or parser plugins.

`Error` includes `code`, `message`, `location`, `line`, `column`, `resource` and `limit`. Codes are `unsupported-diagram`, `syntax`, `semantic`, `invalid-option` and `limit`. Logical lines and UTF-16 columns start at one. The parser reports positions for input overflow, pie sections and selected statement errors. Errors without a precise cursor point to the document header. Some family-specific semantic failures are still classified as syntax. A rejected render never publishes a partial drawing.

## Output profiles

Siren draws themed SVG with escaped text and presentation attributes. SVG bytes, class names and identifiers may evolve. Use an isolated image context for user-supplied content. Output limits are checked before returning the finished SVG, so callers must still bound memory, execution time and concurrency independently.

Flowchart scenes reuse positioned boxes and clipped edge routes. Class and state schematics use the parsed graphs and a neutral box layout. Sequence schematics keep participants and ordered messages. Pie schematics present a proportional legend with numeric values. These optional projections omit some details of the themed drawings. An optional pure width callback can reserve text space in a scene. Static SVG uses a restricted painter without links, styles or external assets. Text output is bounded by display cells and rows, with a connection list fallback when routing cannot fit. For details, see the [CLI guide](docs/CLI.md).

## Evidence

- [Native regression and property tests](src/) and the [consumer](consumer/test.blood) exercise the library without JavaScript.
- [Host checks](tests/hosts.mjs) render a document from every supported family through three separate front ends.
- [Geometry controls](tests/geometry.mjs) check bidirectional and reverse arrow tips and containment of uneven Sankey ribbons.
- [State checks](tests/state.mjs) run the preview, exclusive file creation and shared work models with negative controls. Each model documents its finite bounds in [verification](verification/).
- [Comparisons](COMPATIBILITY.md) investigate differences. A reference change alone cannot change a production artifact.
