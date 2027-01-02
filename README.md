# Siren

Render Mermaid diagrams with Blood. Siren turns a UTF-8 document into SVG or a structured diagnostic. It supports 33 diagram families and uses the same parser, layout and SVG writer in a native program, the command line, Node, Bun and the browser.

[Open the editor](https://adewale.github.io/siren/) · [npm package](https://www.npmjs.com/package/@ade_oshineye/siren) · [CLI guide](docs/CLI.md) · [Rendering contract](SPEC.md)

This branch describes **0.1.0**, a breaking release candidate. The public npm tags and deployed editor may still point to the previous release.

## Blood library

Use Blood 0.0.30. Place this repository's `package.blood` and `src/` in a workspace member named `siren`. Declare `Dep { name: "siren" }` in your package. See [the consumer](consumer/) for a working example with no capabilities.

```blood
namespace example

pub fn diagram() -> str fails { siren.Error } {
    let drawing=siren.render("flowchart LR\nDraft --> Publish")?
    drawing.svg
}
```

The core requires no services, network, clock, native addon or JavaScript. It owns the drawing and releases parser and layout state after each call. Pass `siren.Options` for limits, explicit time, sizing, links or images. A drawing contains `svg`, `kind`, `mermaid_type`, `width` and `height`.

```sh
blood check
blood test --engine native
mkdir -p dist
blood build siren_cli.main --release -o dist/siren
printf 'flowchart LR\nDraft --> Publish\n' | dist/siren render - > diagram.svg
dist/siren check docs/examples/review.mmd --json
dist/siren capabilities --json
```

The [native command](docs/CLI.md) reads files and pipes and creates new output files exclusively. It runs without a Blood installation. Flowcharts, class diagrams, state diagrams, sequences and pies also support read-only scene geometry, a static SVG schematic and bounded Unicode or ASCII previews.

## JavaScript and TypeScript

Install the candidate with `npm install ./ade_oshineye-siren-0.1.0.tgz`. After publication the package name is `@ade_oshineye/siren`. Use the same ESM import in Node, Bun, a browser or a Web Worker.

```js
import { render, SirenError } from '@ade_oshineye/siren'

try {
  const drawing = render('flowchart LR\nDraft --> Publish', {
    maxWidth: 800, links: false, images: false
  })
  console.log(drawing.type, drawing.width, drawing.height, drawing.svg)
} catch (error) {
  if (!(error instanceof SirenError)) throw error
  console.error(error.code, error.line, error.column, error.message)
}
```

The synchronous module embeds one compiled Blood WebAssembly module. It has no runtime package dependencies or install scripts. `detectType(source)` returns the family or null. `supports(source)` checks the header. Use `render` for full validation. See [all options and result fields](js/index.d.ts).

To edit a drawing, change its Mermaid source and render it again. The former JavaScript parser, editable models, providers, command aliases and separate host exports have been removed. Generated SVG uses `siren-` classes and `--siren-` theme variables. Treat untrusted diagrams as untrusted content. Prefer an image context, disable external assets and links, and run the renderer in a worker with a deadline.

## Supported diagrams

| | Families |
| --- | --- |
| Graphs and software | flowchart, sequence, class, state, er, architecture, c4, block, requirement, usecase, gitGraph, packet, railroad |
| Charts | pie, sankey, xychart, quadrantChart, radar, treemap, venn, cynefin, wardley |
| Work and documentation | agentflow, eventmodeling, gantt, info, ishikawa, journey, kanban, mindmap, swimlane, timeline, treeView |

[Runnable examples](tests/families.json) cover the 33 families. Support for a family does not imply every Mermaid language feature or identical styling to another renderer.

## Build and verify

The native commands above require only the pinned Blood toolchain and its native linker. The distribution checks use Node 24, npm, Bun, Chromium and Python. Run from the repository root.

```sh
npm ci
npm test
npm run build:wasi
npm run test:hosts
npm run test:state
npm pack --ignore-scripts --pack-destination dist
```

Set `CHROMIUM` and `BUN` to the executable paths if needed. The [editor](site/README.md) builds from a clean installation of the tarball and works at the project subpath `/siren/`. Tests and packaging do not publish anything. See [release checks](docs/RELEASE.md).

Siren owns its syntax decisions and test expectations. The [separate comparison project](reference/) pins Pele to measure differences. Neither a Pele checkout nor its npm dependency is needed to build, test or distribute Siren. See [comparison methodology](COMPATIBILITY.md) and [Blood Mermaid benchmarks](evaluation/README.md).

## Credits

Siren is MIT licensed. Parts of the rendering and layout code derive from [Pele](https://github.com/obsidianmd/pele). See [Pele's license](LICENSE.pele), [Blood's license](LICENSE.blood.txt), the [Zstandard decoder's license](LICENSE.zstddec) and [Unicode terms](UNICODE-LICENSE.txt).
