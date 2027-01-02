# Render a diagram

Already have the npm tarball? Use the [installed CLI, Bun and agent guide](ACCESS.md) to start without the compiler. We tested consumers on Linux with Node 22.23.4, Node 24.19.0 and Bun 1.4.2.

Use Blood 0.0.30 with Clang 16+ on Linux x86-64. Non-Windows arm64 targets require Clang 18+ or Apple Clang 17+. For the JavaScript module add LLD (including `wasm-ld`), Git and Node 24.4 or newer in the Node 24 series. Install [Blood v0.0.30](https://github.com/anomalyco/blood/releases/tag/v0.0.30) and put its extracted directory on PATH. The SHA-256 for `blood-0.0.30-linux-x86_64.tar.gz` is `634709a5df3dcea0b6922ad6d48c426cfe92987f1457c4a13e678ab4915cf1ab`. Generated files are checked in. Native builds do not require Node or a Pele checkout.

```sh
blood build siren.main -o siren
printf 'flowchart LR\n A[Source] --> B[SVG]\n' | ./siren > diagram.svg
printf 'graph LR\n A --> B\n' | ./siren --detect
./siren --no-responsive --max-width 800 < docs/examples/review.mmd > print.svg
```

The native CLI reads one UTF-8 diagram on stdin. Both the native command and the npm command `siren` accept `--no-responsive`, `--max-width PX` and `--direction-breakpoint PX`. Use `--no-responsive` to omit the responsive CSS when printing. For Gantt charts, `./siren --now 1768478400000` reproduces the test clock in epoch milliseconds. The native program without that flag, the Blood convenience method and the stream-only WASI program use the Unix epoch. The lower-level Blood method `siren.render_at(text, seconds)` takes seconds. Gantt dates use UTC in the standalone tools and local calendar time in the JS package. The JS package defaults to the current instant and accepts `now` in milliseconds or as a Date. The installed CLI follows the JS clock. Use `TZ=UTC ./node_modules/.bin/siren --now 1768478400000` to match the native test clock. A failed render exits nonzero and emits diagnostics on stderr. Native `--detect` prints the family and Mermaid type separated by a tab. In Blood, `siren.render(text)` returns SVG or fails with `RenderError`. Use `siren.detect(text)` for the two type names.

## Native flowchart tools

Build the native executable above. These commands read the same Mermaid input. Normal rendering remains the default.

```sh
./siren --scene < docs/examples/review.mmd
./siren --text --columns 72 --rows 12 < docs/examples/review.mmd
./siren --ascii < docs/examples/review.mmd
./siren --static < docs/examples/review.mmd > schematic.svg
```

* `--scene` exports the positioned compound flowchart as JSON. Coordinates are pixels in the final view box. Nodes have centers, extents and optional parent indices. Edges have endpoint indices, label positions, marker vectors and path commands. Invisible links retain captions. Use normal SVG for fallback layouts or other families.
* `--text` prints one line per visible connection followed by isolated nodes. `--ascii` replaces non-ASCII graphemes with `?`. Defaults are 80 columns and 24 rows. Bounds are 1–512 columns and 1–256 rows. A clipped line or omitted row ends in `…` or `~`. Terminal widths use Blood’s grapheme rules. This is a connectivity preview without spatial layout.
* `--static` paints the same paths on white using neutral boxes and literal colors. It drops links, CSS, assets and custom shapes. Only escaped text can contain author data. The [output test](../tests/scene.mjs) checks elements and attributes on all 114 documentation flowcharts.

## Checked rendering

```sh
printf 'flowchart LR\nA --> B\n' | ./siren --checked --max-edges 0
```

A render failure exits 1 with no SVG and a JSON object on stderr. It contains `code`, `resource`, `limit`, `location`, `line` and `column`. Invalid flags, I/O and UTF-8 errors occur before rendering. Locations count UTF-16 units from one. Layout diagnostics identify the diagram header when there is no token cursor.

The CLI can lower `--max-input` (50,000 UTF-16 units), `--max-output` (4,000,000) and `--max-edges` (5,000 expanded flowchart or swimlane edges). Optional `--max-layout` and `--max-routing` charge shared work across nested layouts and retries in flowcharts, swimlanes, agent flows, sequence, state, class, ER and use case diagrams. Counts reflect instrumented operations such as rank expansion and crossing probes. They are implementation-dependent and cannot enforce process memory or wall time. Some older parser guards still return syntax failures. See the [budget model](../verification/RenderWork.md).

## Blood workspace library

Run `npm run build:pure` with Node and Blood 0.0.30. The script copies the renderer sources without command or ABI adapters. Both the dependency and its [test consumer](../tests/pure.blood.in) declare `caps: []`. Copy `dist/pure/siren` into your workspace, add `"siren"` to `members` and `Dep { name: "siren" }` to the consumer’s `deps`. See `dist/pure/workspace.blood` for a working example.

```blood
let graph=siren.layout_scene("flowchart LR\nA-->B")?
let preview=siren.scene_text(graph,80,24,false)?
let schematic=siren.scene_static_svg(graph)
```

Ordinary rendering uses `siren.render`. For explicit quotas, call `siren.render_checked(source,siren.RenderLimits {edges:100})` and handle `siren.RenderDiagnostic`. The Blood API can select a different source limit. The CLI keeps its standard input ceiling.

## Choose a build

The npm archive contains the JavaScript entry points, the browser WebAssembly binary, types, contrast stylesheet, compiler script and notices. It runs without installing Pele or Blood. Use a local build for the native CLI, WASI command or Node addon.

| Target | What to deploy | How to use it |
| --- | --- | --- |
| Native Linux CLI | `siren` and applicable notices | Build for the target with Blood and Clang. Pipe UTF-8 input to stdin. |
| WASI preview 1 | `dist/siren.wasm` and notices | Run `npm run wasm` after the native build. This command uses stdin and stdout. |
| Node | The installed archive | Import `@ade_oshineye/siren/node`. Keep its adjacent `siren-web.wasm` file. The declarations work without the DOM type library. |
| Static SVG | Only the generated image | Run `siren` from an npm script during your site build. |
| Browser, one file | `dist/index.js` | Use `@ade_oshineye/siren` with a bundler or copy the self-contained module. |
| Browser, streaming | `dist/browser.js` and `dist/siren-web.wasm` side by side | Import `@ade_oshineye/siren/browser`. Serve the binary as `application/wasm`. |
| Raw WebAssembly | `@ade_oshineye/siren/factory` and the `@ade_oshineye/siren/siren.wasm` package export | Load the browser binary with your own host. It is distinct from the WASI command. |
| Linux Node addon | `dist/native.js` and its matching hashed `.node` and `.wasm` files | Build locally for the target machine using the instructions below. |

### Supported environments

| Use | Requirement |
| --- | --- |
| `import` in Node | Node 18 or later |
| The `siren` command | Node 18.3 or later. `package.json` declares this minimum. |
| `require()` from CommonJS | Node 20.19 or later in the 20 series, or Node 22.12 or later |
| TypeScript | `moduleResolution` set to `node16`, `nodenext` or `bundler` |
| Building from source | Node 24.4 or later in the 24 series |

The package contains only ES modules. In CommonJS on an older Node, use `const { render } = await import('@ade_oshineye/siren/node')`. The `/browser` entry uses top-level `await`, so `require()` cannot load it in any version. TypeScript's older `node10` resolution ignores the package's `exports` and cannot find the types.

Importing an entry changes nothing else on the page or in the process. Bundlers can drop Siren when its exports are unused. They keep `contrast.css`.

Keep the [Siren MIT license](../LICENSE), [Pele](../LICENSE.pele), [Blood](../LICENSE.blood.txt) and [Unicode](../UNICODE-LICENSE.txt) notices alongside redistributed code. The embedded build includes the [zstddec and Zstandard notices](../LICENSE.zstddec). The [dependency review](PORTS.md) describes the generated source and test dependencies.

## Browser and Node

From a checkout, install the locked test dependencies and build the self-contained ES module.

```sh
npm ci --ignore-scripts
npm run upstream
npm run build:web
npm pack --ignore-scripts
```

Use `npm run build` followed by `npm run web` to include the native comparison and offline browser tests. Those tests require Chromium at `/usr/bin/chromium` or `CHROMIUM` set to its executable. Run `node evaluation/readme.mjs --write` to regenerate the themed README illustrations.

Run `node tests/package.mjs` after building the web module to pack a temporary copy and install it offline in an isolated application. This runs the installed README example, compiler, Node entry points, factory and streamed browser module. It compiles strict TypeScript consumers with and without DOM types and checks notices and dependencies. Set `CHROMIUM` as above if needed. With Bun on PATH, `npm run test:access` also installs the archive in a separate Bun application and exercises both command names.

Install the resulting local tarball in a consumer with `npm install /path/to/ade_oshineye-siren-0.0.2.tgz`. The [0.0.2 preview release](https://github.com/adewale/siren/releases/tag/v0.0.2) uses the same filename. Build from `main` for changes since that release, including [cache controls](#cache-controls). Alternatively, import `./dist/index.js` directly.

```js
import { render, detectType, supports } from '@ade_oshineye/siren'

const source = 'pie\n"Read": 3\n"Write": 1'
if (supports(source)) {
  const { svg, width, height } = render(source, { responsive: false })
  console.log(detectType(source), width, height, svg)
}
```

`supports` checks the diagram header. Invalid syntax may still fail to render. `detectType` returns the family or `null`. `render` returns `{svg, width, height, type, mermaidType, links}`, including HTTP(S) links and a subset of relative, email and phone links. As in Pele, a nonnumeric port can remain in an inert anchor and a brace in a scheme name can produce a relative path. Validate destinations before using them for navigation. Use `links: false` and `images: false` to suppress external references. Embedded images can cause requests when a host displays the SVG. `SirenError.code` is `unsupported-diagram`, `syntax`, `semantic` or `limit`. Limits are 50,000 UTF-16 code units in and 4,000,000 out. Use `limit` and `outputLimit` to raise or lower these defaults in the JS binding. The default flowchart `maxEdges` is 5,000 expanded edges. The ABI can encode a raised budget up to 8,388,607. Parsed models keep their input and edge budgets. The output budget applies anew on every draw. Use `responsive: false` to omit responsive CSS. Hostile input still warrants host-side resource limits and an SVG sanitizer.

### Width, small pie slices and themes

With a positive `maxWidth`, built-in diagrams return a `fits` boolean. This extra field is specific to Siren. Flowcharts can turn to fit a wide print column as well as a narrow phone screen. Set `autoDirection: false` to preserve direction or `directionBreakpoint: 640` to restrict turning to widths below 640 px. A long unbreakable label can still overflow.

```js
const chart = render(source, { maxWidth: 800, responsive: false })
if (!chart.fits) console.warn('Scale this SVG to the page width', chart.width)

const pie = render('pie\n"Main": 900\n"Small": 5', {
  config: { pie: { drawSmallSlices: true } }
})
```

`drawSmallSlices` keeps positive wedges below 1% while hiding their percentage labels. By default Siren follows Pele’s 1% cutoff for both. Mounted Gantt charts follow the note width unless `config.gantt.useWidth` is set. Use `config.theme: 'forest'` or a color such as `config.themeVariables.taskBkgColor: '#287344'` on a Gantt chart. For native, WASI and raw WASM calls, put the settings in the diagram’s YAML front matter. See [label contrast](contrast.md) for optional inline SVG styles.

### Custom rendering

`measurer.width` overrides font advances. `monospace` can select tree files, class members, ER attributes and sequence messages. `icons` resolves named icons. The `math` callback can return dimensions with SVG or HTML for rich labels such as flowchart nodes. Use only trusted markup providers. The inline callbacks do not apply to every family or text position. `linkSchemes` and `imageSchemes` can narrow the built-in URI policy. `linkRel` controls the relation on links.

All 23 option names have a working example in the [API checks](../tests/features.mjs). Font size, padding, direction changes and constrained layouts have different coverage across families. See the [option measurements](verification.md) before relying on a non-default setting.

### Interactive diagrams

`mount(element, text, options)` displays and updates a drawing. Use `update`, `refresh` and `destroy` on the returned handle. `enableZoom` also works independently. The binding reuses the upstream window and element lifecycle code with a Blood-backed render adapter. The public module exposes `parse(text, options)`, `register(...diagrams)` and `registered(type)`. Calling `render(parse(text), options)` keeps the selected provider across later overrides. Blood re-parses the retained source when drawing. Edits include pie sections, multiline pie and info titles, direction, title, node captions and individual edge captions in flowcharts and swimlanes. The [machine-readable descriptors](data/model-capabilities.json) list editable fields for every family. Other structural edits raise a semantic error. Edges retain their original positions in the parsed array. Reparse edited source when changing topology, reordering edges, or changing fields outside this set. Plugins receive their own live model and own their output. Register trusted plugins only.

```js
import { parse, registered, render } from '@ade_oshineye/siren'
const graph = parse('graph LR\nA-->B')
graph.edges[0].text = 'Collect feedback'
if (registered(graph.type)) console.log(render(graph).svg)
```

Use `render(text)` for a one-off drawing. For [simple forms](../js/registry.mjs) of flowcharts, sequences, pies, timelines, journeys, packets, Git histories and ER diagrams, Siren can validate the source and send it directly to Blood. Uncertain syntax goes through the full parser. There is no switch to set. The [source audit](CACHE-BENCHMARK.md#what-changed) compares the named-shape, Git and ER shortcuts with the full parser while caching is disabled.

Use `parse(text)` when you need an editable JS model. For flowcharts the binding snapshots ordered graph fields from that model. Blood uses those fields for layout and applies supported edits before measuring. When the model loses a distinction in the source, Blood reparses the original text.

The JS build shares grammar, preprocessing and model constructors with the pinned Pele source. It checks the dependency graph and rejects renderer code. Blood handles layout and SVG generation for built-in diagrams. The [raw factory](#static-pages-and-streaming) omits the public grammar and model layer. It can report different errors on malformed input. Run `npm run upstream` before a standalone `npm run web` to obtain the pinned source.

### Cache controls

These controls are available when building from the current checkout. Each of the embedded, Node and browser entry points owns an independent cache. Each instance from `createSiren` or `loadSiren` has the same methods and its own policy. The raw factory does not include the public grammar or enable source previews. The native Blood library has no persistent request cache.

```js
import { render, configureCache, cacheStats, clearCache } from '@ade_oshineye/siren/node'

configureCache({ maxBytes: 2 * 1024 * 1024 })
const source = 'flowchart LR\nDraft --> Review'
render(source)
render(source)
console.log(cacheStats().drawings.hits) // 1
clearCache()                            // keep the budget, drop entries and counters
configureCache({ enabled: false })       // bypass all four layers
render(source)
console.log(cacheStats().bytes)         // 0
configureCache({ enabled: true })
```

The default budget is 16 MiB. A policy change clears entries and counters. Omitted options keep their values. A zero budget disables reuse even if `enabled` is true. A reset during a drawing allows that call to finish and prevents stale cache writes. [The state model](../verification/CacheBudget.md) covers this case. Set policy once per worker. It applies to every caller of that module, including concurrent requests.

`cacheStats()` returns a snapshot. `hits`, `misses` and `bypasses` at the top level refer to raw drawing lookups. A bypass skips the lookup, for instance on a first draw with explicit options. With `{now}`, an eligible first draw establishes validation, a second can store a raw result and the third can hit. A hit still applies link policy, responsive sizing and output limits. A lookup can therefore count even when the call later throws. `entries`, `bytes` and `evictions` sum the layers. Inspect `validation`, `drawings`, `graphs` and `widths` for independent counts. Evictions include replacements and invalidations.

The shared limit covers charged payloads. Each layer charges two bytes per UTF-16 unit of retained source, serialized graph packet, drawing or width key, with eight additional bytes per measured width. A preview referring to a recurring drawing is counted once. Layers evict their own entries to make room. Existing count and length caps still apply, including 128 prepared graphs and 24,576 packet units. JS metadata, parsed objects, expanded Blood graphs, linear memory capacity, worker startup and caller-owned results are outside the byte count. Use worker or process limits for a hard memory ceiling. Disabling caching also prevents graph retention. Clearing releases the reference to the drawing instance after any active call finishes. Garbage collection controls when memory is reclaimed.

String renders with default parsing limits reuse up to 1,024 successful validations, bounded to 262,144 UTF-16 code units including any private graph data. Registration clears this per-module cache. Supplying a custom configuration or non-default parser budget bypasses it. The validation cache holds no public models or drawings.

The renderer can keep the most recent preview. When a source recurs, it can also admit its raw drawing to a [bounded cache](../verification/Recurring.md) of up to 1,024 entries. Source and result together must fit in 65,536 UTF-16 units per entry and 2,097,152 units across this cache. Each call constructs new result and link objects, applies the current host options and enforces the final output limit. Gantt, edited models, callbacks, custom faces and changing font metrics bypass drawing reuse. Call `forgetTextWidths()` when changing fonts outside the browser font-loading lifecycle.

For fresh draws on a warm engine, disable caching before warm-up and verify that counters show zero retained entries. Keep source and output limits identical across engines. For a first visit, [use a fresh process](../evaluation/visits.mjs) and avoid rendering test inputs during warm-up.

### Loading the renderer

For Node, `import {render} from '@ade_oshineye/siren/node'` loads the local WASM file on first draw. Keep `dist/node.js` and `dist/siren-web.wasm` together. The static compiler uses this path. For browsers that use a known set of diagrams, `npm run build:subset -- flowchart pie` builds a standalone `dist/subset/index.js` containing those families. The detector still recognizes other headers. `supports()` and `registered()` report the selected providers.

For a browser with two same-origin assets, import `@ade_oshineye/siren/browser` or serve `dist/browser.js` beside `dist/siren-web.wasm`. This entry loads its binary with top-level `await`. The public API is synchronous once the import resolves. Serve the WASM with `Content-Type: application/wasm` for streaming compilation, and enable HTTP compression. Other MIME types use buffered compilation. Deploy both files under the same versioned path and configure the bundler to preserve their relative URL.

For a **local Linux** Node build, install a C compiler and Node-API headers. After `npm run build:web`, run the commands below. If `node_api.h` is outside the Node installation, set `NODE_INCLUDE` to its directory first.

```sh
npm run build:addon
node tests/addon.mjs
node -e "import('./dist/native.js').then(m => console.log(m.render('info').svg))"
```

This optional wrapper calls the Blood static library through [Node-API](../js/native.c) for headless rendering. Custom text measurement, Canvas and inline callbacks use the same WebAssembly fallback as the public package. Rebuild both targets after changing Blood sources. Keep the hashed `.node` and `.wasm` files beside `native.js` while any worker can still use them. The npm archive excludes this local build.

The default ES module embeds compressed WebAssembly and initializes it synchronously on the first built-in draw. Parsing alone avoids compilation and linear memory allocation but still transfers the embedded bytes. The factory supplies `env.siren_text_width` for text measurement and `env.siren_inline` for inline content, typography and one-pass overflow delivery. Older WebAssembly binaries retain the resize-and-retry protocol. A browser normally measures on a canvas. Without a canvas, Blood uses the pinned headless metrics with a 1.29 em estimate per emoji cluster. The native and WASI builds have no canvas dependency. Use the lower-level factory for control over binary delivery without the public model grammar.

```js
import { createSiren } from '@ade_oshineye/siren/factory'
const engine = createSiren(await WebAssembly.compileStreaming(fetch('/siren-web.wasm')))
const result = engine.render('graph LR\nA --> B')
```

Call `engine.forgetTextWidths()` after replacing fonts in a custom host. The main package exports `forgetTextWidths()` directly. The standalone WASI preview 1 program in `dist/siren.wasm` reads stdin and writes stdout. Build it with `npm run wasm` after the native build.

## Verify

```sh
npm ci --ignore-scripts
npm run verify:fixes
```

All checks run locally. Install Chromium at `/usr/bin/chromium` or set `CHROMIUM` to its executable for browser checks. See [the macOS notes](verification.md#macos) for a Mac. The first run fetches the pinned Pele commit into a cache keyed by the commit. For a local reference, set `PELE` to a clean checkout at the pinned SHA. The suite regenerates detection, metrics and version constants, checks for source drift, then exercises the native, browser and WASI builds.

- `npm test` runs `npm run verify:fixes`. It checks the [reviewed observations](verification.md#pinned-replay) after a fresh regression run. It fails if a difference appears, disappears or produces a different SVG. It also reproduces the option report, which includes outstanding differences. Use `TZ=UTC node evaluation/feature-matrix.mjs --strict` for an unfiltered option verdict.
- `npm run verify` rebuilds all targets, compares the public API and checks SVG and rejection decisions separately through the native CLI, WASI and raw WASM factory. It writes fresh results to `dist/compatibility.json` and exits nonzero on any difference, including intentional fixes. The [investigation](ROOT-CAUSE.md) explains the old false pass and how to reproduce it.
- `npm run regression` checks the native snapshots and reports the remaining differences in `dist/compatibility.json`. `npm run unit` runs Blood properties, the negative controls, generated comparisons and the [Everystate models](../verification/).
- `blood test --engine native --seeds 64` runs the seeded properties with a larger sample. Run the plain test suite too, since this flag skips unseeded cases.
- `npm run corpus` requires every native SVG to match Pele byte for byte. `node tests/corpus.mjs --report` checks the [reviewed regression baseline](../tests/coverage.json). Details are written to `dist/corpus.json`.
- `MUTATIONS=12000 SEED=424242 node tests/mutations.mjs` mutates real examples and tests recovery after failed renders. The fast-check failure log includes the seed and shrunk example.
- `npm run examples -- examples.json` compares the built module with Pele on a JSON array of `{id, source}` objects. It requires matching results and rejection details and writes `dist/examples.json`. Pass `upstream`, `mermaid13`, `trident` or `drawing` in place of the file to compare [pinned external examples](../tests/corpora/).

## Compare rendering and speed

After verification, run `npm run bench` for the shared-process Node benchmark with caching disabled, or `npm run bench -- --cached` for the repeat workload. Use the [isolated comparisons](CACHE-BENCHMARK.md) for published results, `node evaluation/browser-profile.mjs` for Chromium and `node evaluation/memory.mjs` for first render and memory. See the [measurement guide](../evaluation/README.md) for workload definitions and controls.

Run `npm run visual` with local Chromium to build `dist/comparison.html`, or download the [documentation gallery](comparison.html) and [earlier Trident gallery](drawing-comparison.html). Open the HTML locally to compare source text, zoom in and inspect both SVGs.

Use `npm run plan` to inspect dependencies and `npm run plan -- --complete` to require all recorded tasks to be finished. Run `npm test` for current behavior and `npm run test:reports` in a built checkout for historical tables and illustrations. See the [npm preview](PREVIEW.md) for package checks.

## Check Trident’s documentation corpus locally

Use [Trident at a75ffc7](https://github.com/adewale/trident/tree/a75ffc7679f6c71bbdb69730ec926e495836d421) with its locked dependencies installed by Bun. The extractor checks `corpus`, `fidelity` and `unified` against that revision. The Mermaid checkout needs [commit 370c4af](https://github.com/mermaid-js/mermaid/tree/370c4af57f43cb0bda05f4a9fe2d99c912ba16dd). From Siren, after `npm run verify:fixes`, run this command with the two checkout paths.

```sh
npm run trident -- ../trident ../mermaid
```

This imports Trident’s input extractor and checks each example against the two renderers, including examples rejected by both. The command leaves Trident unchanged. [PR 109](https://github.com/adewale/trident/pull/109) adds a separate opt-in Trident candidate and observer controls. It measures compatibility only. Browser completion and timing are separate DaveBench measurements. See `dist/examples.json` for exact matches and individual error codes. For the [four-engine study](TRIDENT.md), follow the [separate pinned Trident instructions](../evaluation/ports/README.md) instead.

## Build and publish the editor

The [Siren editor](https://adewale.github.io/siren/) is a static page in [`site/`](../site/). It runs the public module from `dist/index.js` in a worker. Build that module first, then build and test the page with Chromium as described above.

```sh
npm run build:web
npm run test:site
```

The build writes `dist/site`. Its addresses are relative, so you can serve that directory from any path.

To publish after a change reaches `main`, run `npm run site:publish` from a clean checkout of the latest `main`. It rebuilds and tests the page, then commits the files to the `gh-pages` branch and pushes it. GitHub Pages serves that branch.

## Track Pele

1. From a clean Siren checkout run `npm ci --ignore-scripts`, then `npm run upstream -- 1.12.0` for a rollback rehearsal, or use a newer stable version. `npm run upstream -- latest` checks the npm release and compares it only when it differs from the pin. The command fetches both Git objects into a disposable checkout, builds the requested release and compiles a fresh Siren CLI. Choose trusted releases because the candidate build and renderer execute locally. Nothing runs on push.
2. Read `dist/candidate.json`. Its `directory` contains the matching `upstream.diff` and `impact.json`. The map lists existing review files and marks unknown paths. Run `node tests/upstream.mjs` to check coverage after porting. The `upgrade` section compares Pele against Pele, including exports, package entry points, drawings, rejection details, limits and selected options. The `records` section compares native Siren against the candidate documentation. Review every changed test manually. Static extraction cannot reproduce every dynamic test or browser interaction. A successful comparison records differences without approving them.
3. To adopt a release, update the tag and commit in `upstream.lock` and use `npm install --save-dev --save-exact --ignore-scripts pele@VERSION`. Regenerate with `npm run upstream`. Port behavior changes in small commits with properties and minimized regressions.
4. Compare old and new documentation IDs, including order, in `tests/coverage.json`. Reconcile changed inputs explicitly. After `node tests/corpus.mjs --report` passes, run `node tools/report.mjs`. Inspect the proposal in `dist/coverage-candidate.json` and the independent [comparison](ACCEPTANCE.md) before changing pins. The generator never edits the baseline.
5. Retain old fixtures for replay. Review the [extractor](../tools/check-upstream-inputs.mjs), update the upstream JSONL and [corpus manifest](../tests/corpora/lock.json) together and cross-check the new extraction. Changes in document order can change both generated ranges. Diff both ordered inputs before updating the two digests in `tests/compatibility.mjs`.
6. Run `npm run regression`. Compare the fresh traces to the stored reports and reproduce each issue against the new reference. Review the commit and hashes in `tests/issue-layouts.json` individually. Update the feature matrix, then run `npm run verify:fixes` and `npm run verify`. Publish both verdicts and the reviewed pin changes.

For changes to stateful code, follow [the independent audit procedure](../AGENTS.md). The bounded models cover specific transitions and invariants. They cannot prove that all possible inputs are handled correctly.

### Upgrade rehearsal

We ran the comparison in both directions between [1.12.0](https://github.com/obsidianmd/pele/tree/8aff183be57021b533f319a29341a529be934b08) and [1.13.0](https://github.com/obsidianmd/pele/tree/3a2f075ee0c3d914f0fad3545fc0f193693975ac). To reproduce the forward direction, prepare a separate Siren checkout with the older Git commit and version in `upstream.lock`, install `pele@1.12.0` as the exact development dependency, then run `npm run upstream -- 1.13.0`. Leave the production pin and recorded inputs alone.

Both directions found six changes across 522 documentation inputs, 13 across 2,178 additional distinct regression inputs and two across 23 option and diagnostic probes. Neither direction changed public export names or kinds. The regression set combines frozen inputs with static render calls and selected corpus sources from both releases, excluding documentation already compared. The clock was fixed at 1768478400000 milliseconds except for explicit clock probes.

Ported code, diagram styling and text metrics retain the [Pele license and notices](../LICENSE.pele).

## Static pages and streaming

For a static page, compile the SVG during the site build and reference the file with an ordinary image tag. This delivers zero bytes of renderer JavaScript or WASM to the reader. Without `-o` it writes SVG to stdout. It creates a new destination only after rendering succeeds. Use `--check` on its own when you only need diagnostics.

```sh
printf 'graph LR\nA-->B\n' | ./node_modules/.bin/siren --no-links --no-images -o static.svg
```

From a built Siren source checkout, use `node js/compile.mjs --no-links --no-images docs/examples/review.mmd -o static.svg` instead. Both commands write a new file.

An interactive app that needs only the Blood renderer can serve the binary separately with `Content-Type: application/wasm` and HTTP compression. The factory also handles a server that sends the wrong MIME type. This route omits public JS model constructors, plugins, the DOM adapter and detailed JS grammar diagnostics.

```js
import { loadSiren } from '@ade_oshineye/siren/factory'
const engine = await loadSiren(fetch('/assets/siren-web.wasm'))
const { svg } = engine.render('graph TD\nA-->B')
```
