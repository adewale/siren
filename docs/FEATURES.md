# Siren feature guide

Siren draws SVG from Mermaid text. **Keep the `.mmd` file** so you can revise, review and regenerate the diagram. Blood handles layout and drawing for all 33 built-in families. The [compatibility target](../upstream.lock) is Pele 1.13.0. [Some drawings differ](verification.md#what-makes-strict-comparison-fail), including fixes for label clearance, routing and contrast.

## Choose how to use Siren

| Who | Start here | What it gives you |
| --- | --- | --- |
| Writers and reviewers | [Siren editor](ACCESS.md#edit-a-diagram) | Open a local `.mmd`, edit, preview and export SVG in a browser. The hosted editor runs a worker locally and has its own size limits. |
| Documentation and site builders | [Installed `siren` command](ACCESS.md#start-with-a-local-archive) | Turn a UTF-8 file or stdin into SVG at build time. Static pages can ship just the drawing. |
| Agents and automation authors | [CLI contract](AGENTS.md) | Discover supported features, capture dimensions and handle failures using JSON. |
| Node and Bun developers | `@ade_oshineye/siren/node` | Process multiple inputs in one process. Keep the adjacent WebAssembly file. TypeScript declarations work without DOM types. |
| Browser and app developers | `@ade_oshineye/siren` or `@ade_oshineye/siren/browser` | The root module embeds WebAssembly in one file. The browser entry streams a separate binary for independent caching. Both include interactive controls. |
| Blood developers and systems integrators | [Source builds](USAGE.md) | Render with a native executable, a library with no declared capabilities, or a WASI command. |

Install the [npm preview](PREVIEW.md) with `npm install @ade_oshineye/siren@next` or [build a local archive](ACCESS.md#start-with-a-local-archive). It includes the CLI, JavaScript modules, types and web binary, with no runtime npm dependencies. Avoid the unrelated unscoped `siren` package.

## Choose a diagram

Use the **family** in API results and the **header** in Mermaid source. Each row shows one accepted spelling. See the [detector](../src/detect.blood) for variants and the [example results](../COMPATIBILITY.md) for coverage.

| Family | Header | Typical users | What the drawing explains |
| --- | --- | --- | --- |
| `agentflow` | `agentflow-beta` | AI application developers | Which agent calls a tool, makes a decision or hands off a task |
| `architecture` | `architecture-beta` | Platform engineers | How services connect across infrastructure groups |
| `block` | `block` | Technical illustrators | Where components belong in an explicitly arranged grid |
| `c4` | `C4Context` | Software architects | How users and systems interact, with container, component, dynamic and deployment views available |
| `class` | `classDiagram` | Software developers | Which types own members, inherit behavior or depend on one another |
| `cynefin` | `cynefin-beta` | Incident leads | Which problems call for routine action, analysis or experimentation |
| `er` | `erDiagram` | Data modelers | How entities, attributes, keys and cardinalities fit together |
| `eventmodeling` | `eventmodeling` | Domain designers | How screens, commands and events relate over time |
| `flowchart` | `flowchart` | Process owners | Where decisions, branches, loops and grouped steps lead |
| `gantt` | `gantt` | Project managers | When tasks run, overlap or depend on earlier work |
| `gitGraph` | `gitGraph` | Release engineers | How commits diverge across branches and merge |
| `info` | `info` | Integration testers | Which Pele version Siren targets |
| `ishikawa` | `ishikawa-beta` | Quality engineers | Which groups of possible causes contribute to one outcome |
| `journey` | `journey` | UX researchers | Who takes each step and where satisfaction drops |
| `kanban` | `kanban` | Delivery teams | Which tasks sit in each stage of work |
| `mindmap` | `mindmap` | Facilitators | How ideas branch from a central topic |
| `packet` | `packet` | Protocol designers | How bit ranges divide a message into fields |
| `pie` | `pie` | Report authors | How categories contribute to a total |
| `quadrantChart` | `quadrantChart` | Product managers | Which proposals combine high impact with low effort |
| `radar` | `radar-beta` | Evaluators | How options compare across several criteria |
| `railroad` | `railroad-ebnf-beta` | Language designers | Which grammar paths allow choices or repetition, including EBNF, ABNF and PEG variants |
| `requirement` | `requirementDiagram` | Systems engineers | Which elements satisfy or verify a requirement |
| `sankey` | `sankey` | Energy and finance analysts | How much of a quantity flows from each source to each destination |
| `sequence` | `sequenceDiagram` | API designers | Who sends each message and when participants are active |
| `state` | `stateDiagram-v2` | Application developers | Which events move an object between states |
| `swimlane` | `swimlane-beta` | Operations teams | Who owns each step and where responsibility changes |
| `timeline` | `timeline` | Historians and project teams | Which events occurred during each period |
| `treeView` | `treeView-beta` | Repository maintainers | How files and folders are nested |
| `treemap` | `treemap-beta` | Capacity planners | Which branches of a hierarchy account for the most usage |
| `usecase` | `usecase-beta` | Business analysts | Which goals each actor can achieve through a system |
| `venn` | `venn-beta` | Researchers | Where sets overlap or remain distinct |
| `wardley` | `wardley-beta` | Technology strategists | How dependencies support user needs at different stages of maturity |
| `xychart` | `xychart` | Data analysts | How values trend or compare through bars and lines |

## Installed CLI

Run one command per diagram. Both `siren` and the compatibility alias `siren-compile` invoke the [same program](../js/compile.mjs).

```sh
./node_modules/.bin/siren --json diagram.mmd -o diagram.svg
```

| Who | Task | Flags and behavior |
| --- | --- | --- |
| Shell users | Save or pipe a drawing | Omit the input or use `-` for stdin. SVG goes to stdout by default. `-o` or `--output` creates a new file and refuses overwrites. |
| Authors and reviewers | Get diagnostics alone | **Opt in with `--check`**. Ordinary rendering already validates the input. Check mode renders once, discards SVG and excludes `-o`. |
| Agents and scripts | Automate a pipeline | `--json` includes SVG and links for stdout rendering, or metadata for file output and checks. Read success on stdout and errors on stderr. Exit codes are 0 for success, 1 for processing failures and 2 for usage errors. |
| Tool integrators | Discover a build | `--help`, `--version` and `--capabilities` also accept `--json`. The version identifies Siren. Capabilities include the JS model fields you can edit. |
| Documentation teams | Prepare for publication | `--no-responsive` omits responsive CSS. `--max-width` requests a width and `--direction-breakpoint` limits turning. `--no-links` and `--no-images` suppress references. `--now` fixes the Gantt clock in Unix milliseconds. |

## JavaScript and TypeScript

The [public API](../js/node.d.ts) supports synchronous draws and typed models. The [browser controls](../js/index.d.ts) require a DOM.

| Who | Feature | Why and when to use it |
| --- | --- | --- |
| Editors | `detectType`, `supports`, `registered` | Identify the family or check provider availability before offering a preview. A recognized header can still have an invalid body. |
| Applications | `render(text, options)` | Get `svg`, `type`, `mermaidType`, `width`, `height` and `links`. Handle `SirenError` (a subclass of `PeleError`) by code — `unsupported-diagram`, `syntax`, `semantic` or `limit`. |
| Inspectors and editors | `parse(text, options)`, `render(model, options)` | Inspect a fresh model and draw it in the same registry. The model retains its parse-time configuration and budgets for input and edges. Rendering can surface additional errors. |
| Bundle authors | [Parser-only imports](../tests/parse-only.mjs) | Import only the registry and parsing functions from the root entry so a tree-shaking bundler can omit the renderer. Useful for search indexes and source inspection. |
| Plugin authors | `register(...diagrams)` | Install trusted providers in this registry. Existing parsed models retain their provider. Plugins control their own output. |
| Interactive readers | `mount`, `enableZoom` | Fit to a container, pan and zoom. A mount exposes source, result, error and zoom. Use `update`, `refresh` and `destroy` to manage it. A rejected update can leave the last good image visible. |
| Frontend developers | `onRender`, `onError`, `sanitize`, `zoom` | Observe updates, supply a sanitizing DOM conversion, and configure controls, labels and maximum scale. Zoom also works separately with `zoomBy`, `zoomTo`, `reset`, `refresh` and `destroy`. |

**Editable models.** Flowcharts and swimlanes support titles, direction, node and edge text and label types. Pie and info support titles and accessibility captions. Pie also supports sections and `showData`. For topology changes, reordered edges and other families, edit the source and parse again. Unsupported structural edits raise a semantic error. See the [field list](data/model-capabilities.json).

**Repeated work.** The root and Node entries defer renderer startup until the first built-in draw. Keep one module instance for repeated previews. Siren can reuse successful checks, measured text, eligible flowchart graphs and raw drawings. On `main`, [cache controls](USAGE.md#cache-controls) let long-lived services inspect hit counts, set a byte budget, clear retained data or turn off reuse. They postdate 0.0.2. [Simple source renders](../tests/public-source.mjs) can skip building a public model.

### Render options

Use the [typed options](../js/siren.d.mts) and [working examples](../tests/features.mjs). Family and label coverage varies.

| Who | Options | Purpose and boundaries |
| --- | --- | --- |
| Designers | `config`, `idPrefix` | Set themes, colors and family preferences, or separate IDs across inline drawings. Source configuration takes precedence. For example, `config.pie.drawSmallSlices` keeps tiny positive wedges without percentage labels. |
| Page designers | `padding`, `responsive`, `maxWidth`, `autoDirection`, `directionBreakpoint` | Control spacing, CSS sizing and layout retries. Check `fits` on built-in results with positive `maxWidth`. Long labels can overflow. |
| Typography specialists | `fontFamily`, `fontFamilyMono`, `fontSize`, `monospace`, `measurer` | Set fonts or override text advances. Select `members`, `attributes`, `messages` or `files` for fixed-width text. Use `forgetTextWidths()` after font changes. Canvas and headless metrics can differ. |
| Technical authors | `icons`, `math` | Supply trusted named icons and measured formula markup in supported rich labels. |
| Site operators | `links`, `images`, `linkSchemes`, `imageSchemes`, `linkRel` | Suppress references, narrow allowed schemes or set link relations. Validate destinations and sanitize untrusted SVG before display. |
| Service owners | `limit`, `outputLimit`, `maxEdges` | Defaults are 50,000 UTF-16 units in, 4,000,000 out and 5,000 expanded flowchart edges. Each draw checks its output budget. Enforce process limits separately. |
| Report builders | `now` | Set a Date or Unix milliseconds for Gantt. JS uses local calendar time and defaults to the current instant. Pin the timezone for repeatable reports. |

For accessible inline diagrams, use source titles and descriptions where supported. The optional [contrast stylesheet](contrast.md) improves label visibility on selected colored shapes. Page CSS cannot reach SVG embedded as an image.

## Blood and optional builds

Build these targets from a [source checkout](USAGE.md#choose-a-build) with Blood 0.0.30 unless marked as packed.

| Who | Entry point | Purpose and scope |
| --- | --- | --- |
| Shell users | `blood build siren.main -o siren` | Pipe stdin to `./siren` for SVG or use `--detect` for both type names. Supports width, breakpoint, responsive and clock flags. Native Gantt uses UTC and defaults to the Unix epoch. |
| Memory-constrained hosts | `npm run build:small` | Compile the native CLI with `--release --opt s`. This can reduce the working set at a cost in throughput. |
| Service operators | [Native `--checked`](USAGE.md#checked-rendering) | Put it first. Success returns SVG. Render failures give JSON diagnostics. Lower `--max-input`, `--max-output` and `--max-edges` or set `--max-layout` and `--max-routing` to count work in instrumented families. Enforce timeouts separately. |
| Terminal and geometry tools | [Native flowchart modes](USAGE.md#native-flowchart-tools) | `--scene` emits positioned geometry as JSON. `--text` and `--ascii` summarize connections within `--columns` and `--rows`. `--static` draws a simplified SVG without links, assets or custom shapes. These require a supported compound flowchart layout. |
| Blood applications | [`npm run build:pure`](USAGE.md#blood-workspace-library) | Use `detect`, `render`, `render_at` with seconds, or `render_checked` with `RenderLimits` and `RenderDiagnostic`. Reuse `layout_scene` through `scene_text` and `scene_static_svg`. |
| Sandbox hosts | `npm run wasm` | Run `dist/siren.wasm` as a WASI preview 1 command over stdin and stdout. |
| Custom web hosts | Packed `@ade_oshineye/siren/factory` and `@ade_oshineye/siren/siren.wasm` | Use `createSiren` or `loadSiren` for direct text rendering, detection and font resets. This binary needs browser host imports. The factory omits the public model grammar. |
| Native integrators | [Buffer exports](../src/exports.blood) | Detect, count expanded edges and render into caller-owned memory. Pair the adapter with its matching build. |
| Deployment teams | `npm run build:subset -- flowchart pie` or `npm run build:speed` | Build a standalone module with selected providers or a speed-oriented all-family build. Check availability with `supports` on subsets. |
| Bandwidth-constrained sites | `npm run build:web:small` | Write the all-family module to `dist/small/index.js` using full link-time optimization. It saves transfer bytes but can slow down rendering. |
| Linux Node services | `npm run build:addon` | Use local `dist/native.js` for headless draws. Keep its matching hashed native and WebAssembly files for workers and callback fallback. |

## Maintenance and scope

- **Port maintainers** use [upstream tracking](USAGE.md#track-pele) to pin and check Pele, property tests and [bounded state models](../verification/) to exercise failure paths, and [Trident](TRIDENT.md) to compare drawings independently.
- **Release reviewers** run `npm test` for reviewed behavior and `npm run verify` for strict comparison, which flags intentional differences too. [Archive checks](PREVIEW.md#reproduce-locally) exercise installed consumers. These are local development tools.
- **Editor users** can open their source in the [hosted editor](ACCESS.md#edit-a-diagram). Siren retired the `--editor` HTML generator.
- **Integration boundaries.** Siren has no Mermaid source serializer, MCP server, built-in PNG exporter or ZenUML renderer. [PNG measurements](PNG.md) include browser conversion by Trident.
