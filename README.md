# Siren

Siren renders Mermaid text to SVG. It is a [Blood](https://github.com/anomalyco/blood) port of [Pele](https://pele.run), pinned to [Pele 1.13.0](upstream.lock). The same implementation builds as a native command, a WASI program and a synchronous browser or Node module. Blood implements the parsers, text metrics, layout algorithms and SVG generation. The default JS module also includes the public model grammar, model constructors, DOM and zoom adapters generated from pinned MIT sources. The raw WASM factory, native command and WASI have independent Blood parsers. The finished module has no package dependency on Pele.

**Development build.** Siren renders all 522 Pele documentation examples. The [open-issue fixes](docs/UPSTREAM-ISSUES.md) change some drawings. Without a canvas, 520 of those 522 SVGs match Pele byte for byte. Two reserve more space for emoji. Additional tests still find missing links, dropped nodes and valid diagrams that Siren rejects.

[Render a diagram](#render-a-diagram) · [Benchmarks](#benchmarks) · [Verification and scope](docs/verification.md) · [Port comparison and dependencies](docs/PORTS.md) · [Why the old gate passed](docs/ROOT-CAUSE.md) · [Rendering specification](SPEC.md) · [Dependency plan](PLAN.md) · [Audit reports](verification/)

## Benchmarks

[Siren 9134a70](https://github.com/adewale/siren/tree/9134a70) used less JavaScript heap than Pele 1.13.0, but its compressed module was 3.34× as large and its peak process memory was slightly higher. Pele was faster in every paired Chromium round. Node results depended on how the benchmarks ran.

### Rendering time and footprint

We measured the public JavaScript APIs on Linux x64 (Xeon Platinum 8573C) with Node 24.19.0 and Chromium 154. Each warm batch rendered the same 522 documentation examples in a shuffled order. Times are medians unless marked p95. The first render includes module import and excludes Node startup.

| Measurement | Pele 1.13.0 | Siren |
| --- | ---: | ---: |
| [Node, first render](docs/data/matched/memory.json) | 50.75 ms | 101.16 ms |
| [Node, warm batch in separate processes](docs/data/benchmark-review.json) | 113.41 ms | 137.17 ms |
| [Node, warm batch in one shared process](docs/data/matched/timing.json) | 155.91 ms | 146.21 ms |
| [Node, single call in the shared process](docs/data/matched/timing.json) | 199 µs | 216 µs |
| [Node, single call p95 in the shared process](docs/data/matched/timing.json) | 903 µs | 696 µs |
| [Chromium, warm batch](docs/data/matched/browser-profile.json) | 108.15 ms | 201.50 ms |
| [Trident DaveBench, SVG export of 1,342 inputs](docs/data/matched/trident-time.json) | 897.0 ms | 1,075.4 ms |
| [Full JS module, gzip level 9](docs/data/matched/timing.json) | 276,067 B | 922,038 B |
| [Retained JS heap increase](docs/data/matched/memory.json) | 13.66 MiB | 7.20 MiB |
| [Peak Node process RSS](docs/data/matched/memory.json) | 93.66 MiB | 95.69 MiB |

Siren was faster in 6 of 10 shared-process rounds, which timed individual calls as well as batches. Pele was faster in all six pairs when each engine ran in a fresh process and we timed only whole batches. For that experiment, we took the median of seven batches after four warm-ups in each process, then the median across processes.

DaveBench measured three complete passes per engine. Both engines completed 1,306 SVGs per pass and failed on the same 36 inputs.

Siren’s full module includes WebAssembly. Its memory use extends beyond the JS heap. For [static pages](#static-pages-and-streaming), precompile the SVG to avoid shipping a renderer.

### Compatibility and visual results

In the [current comparison](docs/UPSTREAM-ISSUES.md#verification), both engines accepted and rejected the same inputs across all 31 suites. Of 64,782 comparisons, 64,091 matched and 691 changed SVG layout or paint. The [full report](docs/data/issue-fixes.json) keeps these differences visible.

Before the open-issue fixes, the [31 pinned suites](docs/data/matched/compatibility.json) recorded 44,652 byte-identical SVGs and 20,130 matching rejections across 10,577 distinct source texts. Chromium produced identical pixels for [522 documentation pairs](docs/data/matched/visual.json) and [126 Trident drawing pairs](docs/data/matched/drawing-visual.json). Both engines rejected the remaining Trident drawing.

The [follow-up review](docs/data/benchmark-review.json) found differences outside those suites on that earlier build. Counts below are per interface. The same failure can occur on several interfaces.

| Additional inputs | Public JS disagreements | CLI, WASI or raw WASM disagreements |
| --- | ---: | ---: |
| 2,125 distinct sources from Pele’s own tests | 146 | 158 |
| Generated edits 6,001–12,000, seed `424242` | 77 | 111 |

On that build, Siren rejected 76 of the 1,512 additional upstream inputs Pele rendered and drew 40 differently. The [latest replay](docs/UPSTREAM-ISSUES.md#verification) reduced those counts to 70 and 37. The JS package shares Pele’s grammar, and its tests compare detailed errors. The CLI, WASI and raw factory use independent Blood parsers. Their tests compare SVG output or rejection.

On [Trident Mermaid Fidelity](docs/data/benchmark-review.json), both engines passed 3,287 of 3,496 scored callbacks. The [official scoring step](https://github.com/adewale/trident/blob/48e9604/results/release/README.md#L124-L125) excluded 1,348 of the 4,844 callbacks in the initial report. Each engine had 85 failures, 120 unsupported cases and 4 blocked by Trident.

### Other Pele ports

Pele rendered 5,634 of [5,790 inputs](docs/data/matched/ports.json). The table covers those 5,634 successful renders. Styling and serialization affect byte equality, so use the [gallery](docs/ports.html) to judge appearance.

| Port | Rendered out of 5,634 | Byte-identical SVGs |
| --- | ---: | ---: |
| Siren | 5,634 | 5,634 |
| Ondine 0.0.3 | 5,634 | 0 |
| pele-go | 5,634 | 5,276 |
| pele_dart | 5,626 | 5,622 |
| pele-rs | 2,729 | 0 |

Ondine uses its own visual style, Go targets Pele 1.10.0, Dart ran in CSS variable mode and Rust supports eight families. See the [six-engine comparison](docs/PORTS.md) for versions and examples.

## Render a diagram

Use Blood 0.0.29 with Clang and LLD (including `wasm-ld`), Git and Node 24. Install [Blood v0.0.29](https://github.com/anomalyco/blood/releases/tag/v0.0.29) and put its extracted directory on PATH. The SHA-256 for `blood-0.0.29-linux-x86_64.tar.gz` is `9b79537d6096747979ea1d63d92a14aacd4a041ab8e1b4c6e8e74329ab421083`. Generated files are checked in, so the native executable can be built with the Blood toolchain alone.

```sh
blood build siren.main -o siren
printf 'flowchart LR\n A[Source] --> B[SVG]\n' | ./siren > diagram.svg
printf 'graph LR\n A --> B\n' | ./siren --detect
./siren --no-responsive --max-width 800 < chart.mmd > print.svg
```

The CLI reads one UTF-8 diagram on stdin. Both the native command and `siren-compile` accept `--no-responsive`, `--max-width PX` and `--direction-breakpoint PX`. Use `--no-responsive` to omit the responsive CSS when printing. For Gantt charts, pass `--now 1768478400000` to reproduce the test clock in epoch milliseconds. The CLI without that flag, the Blood convenience method and the stream-only WASI program use the Unix epoch. The lower-level Blood method `siren.render_at(text, seconds)` takes seconds. The JS package defaults to the current instant and accepts `now` in milliseconds or as a Date. A failed render exits nonzero and emits diagnostics on stderr. Detection prints the family and Mermaid type separated by a tab. In Blood, `siren.render(text)` returns SVG or fails with `RenderError`. Use `siren.detect(text)` for the two type names.

## Browser and Node

From a checkout, install the locked test dependencies and build the self-contained ES module.

```sh
npm ci --ignore-scripts
npm run upstream
npm run build
npm run web
npm pack --ignore-scripts
```

Install the resulting local tarball in a consumer with `npm install /path/to/adewale-siren-0.1.0-dev.0.tgz`. This package is private and unpublished. Alternatively, import `./dist/index.js` directly.

```js
import { render, detectType, supports } from '@adewale/siren'

const source = 'pie\n"Read": 3\n"Write": 1'
if (supports(source)) {
  const { svg, width, height } = render(source, { responsive: false })
  console.log(detectType(source), width, height, svg)
}
```

`supports` checks the diagram header. Invalid syntax may still fail to render. `detectType` returns the family or `null`. `render` returns `{svg, width, height, type, mermaidType, links}`, including HTTP(S) links and a subset of relative, email and phone links. As in Pele, a nonnumeric port can remain in an inert anchor and a brace in a scheme name can produce a relative path. Validate destinations before using them for navigation. Use `links: false` and `images: false` to suppress external references. Embedded images can cause requests when a host displays the SVG. `SirenError.code` is `unsupported-diagram`, `syntax`, `semantic` or `limit`. Limits are 50,000 UTF-16 code units in and 4,000,000 out. The options `limit` and `outputLimit` can lower those bounds. The binding also supports `responsive: false` and a lower `maxEdges` limit on flowcharts. Hostile input still warrants host-side resource limits and an SVG sanitizer.

### Width, small pie slices and themes

With a positive `maxWidth`, built-in diagrams return a `fits` boolean. Flowcharts can turn to fit a wide print column as well as a narrow phone screen. Set `autoDirection: false` to preserve direction or `directionBreakpoint: 640` to restrict turning to widths below 640 px. A long unbreakable label can still overflow.

```js
const chart = render(source, { maxWidth: 800, responsive: false })
if (!chart.fits) console.warn('Scale this SVG to the page width', chart.width)

const pie = render('pie\n"Main": 900\n"Small": 5', {
  config: { pie: { drawSmallSlices: true } }
})
```

`drawSmallSlices` keeps positive wedges below 1% while hiding their percentage labels. By default Siren follows Pele’s 1% cutoff for both. Mounted Gantt charts follow the note width unless `config.gantt.useWidth` is set. Use `config.theme: 'forest'` or a color such as `config.themeVariables.taskBkgColor: '#287344'` on a Gantt chart. For native, WASI and raw WASM calls, put the settings in the diagram’s YAML front matter. See [label contrast](docs/contrast.md) for optional inline SVG styles.

### Interactive diagrams

`mount(element, text, options)` displays and updates a drawing. Use `update`, `refresh` and `destroy` on the returned handle. `enableZoom` also works independently. The binding reuses the upstream window and element lifecycle code with a Blood-backed render adapter. The public module exposes `parse(text, options)`, `register(...diagrams)` and `registered(type)`. Calling `render(parse(text), options)` keeps the selected provider across later overrides. Blood re-parses the retained source when drawing. Model editing currently covers pie and info fields, flowchart direction and ordinary node captions. For other edits change the source and parse again. Plugins receive their own live model and own their output. Register trusted plugins only.

```js
import { parse, registered, render } from '@adewale/siren'
const graph = parse('graph LR\nA-->B')
if (registered(graph.type)) console.log(render(graph).svg)
```

The default ESM API validates source and creates JS objects with a generated syntax binding. The build takes only the public grammar, preprocessing and model constructors from the pinned source, verifies the dependency graph and rejects renderer code. This shares code with the reference in parser comparisons. Built-in SVG generation and layout always run in Blood. Use `@adewale/siren/factory` with `siren-web.wasm` for rendering without this JS model layer. Run `npm run upstream` before a standalone `npm run web` to obtain the pinned source.

The ES module embeds compressed WebAssembly and initializes it synchronously on the first built-in draw. Parsing alone avoids compilation and linear memory allocation but still transfers the embedded bytes. It supplies one host function, `env.siren_text_width`, to measure browser text on a canvas. Without a canvas, Blood uses the pinned headless metrics with a 1.29 em estimate per emoji cluster. The native and WASI builds have no canvas dependency. Prefer the factory if the server can stream the separate binary with `Content-Type: application/wasm` and HTTP compression.

```js
import { createSiren } from '@adewale/siren/factory'
const engine = createSiren(await WebAssembly.compileStreaming(fetch('/siren-web.wasm')))
const result = engine.render('graph LR\nA --> B')
```

Call `engine.forgetTextWidths()` after replacing fonts in a custom host. The main package exports `forgetTextWidths()` directly. The standalone WASI preview 1 program in `dist/siren.wasm` reads stdin and writes stdout. Build it with `npm run wasm` after the native build.

## Verify

```sh
npm ci --ignore-scripts
npm run verify:fixes
```

All checks run locally. Install Chromium at `/usr/bin/chromium` or set `CHROMIUM` to its executable for browser checks. The first run fetches the pinned Pele commit into a cache keyed by the commit. For a local reference, set `PELE` to a clean checkout at the pinned SHA. The suite regenerates detection, metrics and version constants, checks for source drift, then exercises the native, browser and WASI builds.

- `npm run verify:fixes` checks the [reviewed rendering differences](docs/UPSTREAM-ISSUES.md#verification) after a fresh regression run. It fails if a difference appears, disappears or produces a different SVG.
- `npm test` and `npm run verify` require public parity and separately compare every accepted SVG and rejection decision through the native CLI and raw WASM factory. They write fresh results in `dist/compatibility.json` and exit nonzero on any difference, including intentional fixes. The [investigation](docs/ROOT-CAUSE.md) explains the old false pass and how to reproduce it.
- `npm run regression` checks the native snapshots and reports the remaining differences in `dist/compatibility.json`. `npm run unit` runs Blood properties, the negative controls, generated comparisons and the [Everystate models](verification/).
- `blood test --engine native --seeds 64` runs the seeded properties with a larger sample. Run the plain test suite too, since this flag skips unseeded cases.
- `npm run corpus` requires every native SVG to match Pele byte for byte. `node tests/corpus.mjs --report` checks the [reviewed regression baseline](tests/coverage.json). Details are written to `dist/corpus.json`.
- `MUTATIONS=6000 SEED=424242 node tests/mutations.mjs` mutates real examples and tests recovery after failed renders. The fast-check failure log includes the seed and shrunk example.
- `npm run examples -- examples.json` compares the built module with Pele on a JSON array of `{id, source}` objects. It requires matching results and rejection details and writes `dist/examples.json`. Pass `mermaid13`, `trident` or `drawing` in place of the file to compare [pinned external examples](tests/corpora/).

## Compare rendering and speed

After verification, run `npm run bench` for the shared-process Node benchmark and module sizes, `node evaluation/browser-profile.mjs` for Chromium and `node evaluation/memory.mjs` for first render and memory. See the [measurement guide](evaluation/README.md) for workload definitions and controls.

Run `npm run visual` with local Chromium to build `dist/comparison.html`, or download the [documentation gallery](docs/comparison.html) and [Trident gallery](docs/drawing-comparison.html). Open the HTML locally to compare source text, zoom in and inspect both SVGs.

Use `npm run plan` to see dependencies and `npm run plan -- --complete` to check final evidence.

## Check Trident’s documentation corpus locally

With [Trident](https://github.com/adewale/trident) and Mermaid checked out, install Trident’s locked dependencies with Bun. The Mermaid checkout must contain the commit pinned by Trident’s DaveBench extractor. From Siren, after `npm run verify`, run this command with the two checkout paths.

```sh
npm run trident -- ../trident ../mermaid
```

This imports Trident’s input extractor and checks each example against the two renderers, including examples rejected by both. The command leaves Trident unchanged. [PR 109](https://github.com/adewale/trident/pull/109) adds a separate opt-in Trident candidate and observer controls. It measures compatibility only. Browser completion and timing are separate DaveBench measurements. See `dist/examples.json` for exact matches and individual error codes.

## Track Pele

1. Start by saving the current regression and compatibility reports. For a trial comparison, run `npm run upstream -- 1.12.0` or substitute a newer stable release number. This builds the candidate in a separate checkout and compares the union of the two documentation corpora. Run `npm run upstream -- latest` locally to check for a newer npm release and compare it if the version differs. Nothing runs on a schedule or on push.
2. Review `dist/upstream.diff`, `dist/impact.json` and `dist/candidate.json`. They list changed files, likely Blood modules to inspect and per-example output hashes. The impact map is a starting point. Review shared code, changed tests and new syntax manually.
3. To adopt a release, update the tag and commit in `upstream.lock` and use `npm install --save-dev --save-exact --ignore-scripts pele@VERSION`. Regenerate with `npm run upstream`. Port behavior changes in small commits with properties and minimized regressions.
4. Rebuild, compare the old and new reports and investigate losses. Review changed identifiers and non-exact hashes individually. Run `node tests/corpus.mjs --report` then `node tools/report.mjs --promote` to promote newly exact examples. Inspect the baseline diff, commit it alongside the pin and rerun `npm run verify`. A candidate comparison cannot replace the pinned baseline.

For changes to stateful code, follow [the independent audit procedure](AGENTS.md). The bounded models cover specific transitions and invariants. They cannot prove that all possible inputs are handled correctly.

Ported code, diagram styling and text metrics retain the [Pele license and notices](LICENSE.pele).

## Static pages and streaming

For a static page, compile the SVG during the site build and reference the file with an ordinary image tag. This delivers zero bytes of renderer JavaScript or WASM to the reader. The package includes the `siren-compile` executable. Without `-o` it writes SVG to stdout. It refuses to overwrite a destination and validates before creating one.

```sh
siren-compile --no-links --no-images diagram.mmd -o diagram.svg
```

An interactive app that needs only the Blood renderer can serve the binary separately with `Content-Type: application/wasm` and HTTP compression. The factory also handles a server that sends the wrong MIME type. This route omits public JS model constructors, plugins, the DOM adapter and detailed JS grammar diagnostics.

```js
import { loadSiren } from '@adewale/siren/factory'
const engine = await loadSiren(fetch('/assets/siren-web.wasm'))
const { svg } = engine.render('graph TD\nA-->B')
```
