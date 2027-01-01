# Using Siren from a shell or an agent

Siren turns one Mermaid document into SVG. Use the installed `siren` command for a single file or a validation step. For a folder of diagrams, import `render` once and reuse the process.

## Try Siren without installing anything

Open a prepared `siren.html` in a browser with JavaScript and WebAssembly. Try the approval flow, cache lookup or power grid, then edit the source or paste a diagram. **Save .mmd** keeps the editable text, including invalid drafts, even when WebAssembly fails to start. **Save SVG** becomes available once the preview has loaded. Save before leaving the page. Drafts live in memory, and edits never change the original file.

### Create a page

With the [local package installed](#start-with-a-local-archive), choose one command.

```sh
./node_modules/.bin/siren --editor
./node_modules/.bin/siren --editor diagram.mmd -o review.html
printf 'flowchart LR\n  Read --> Ship\n' | ./node_modules/.bin/siren --editor - -o handoff.html
```

The first command creates `siren.html` with the examples. A filename or explicit `-` adds **Your draft** and selects it. Without `-`, editor mode never reads stdin. Creating a page embeds the text without validating it. For validation, use [`--check --json`](#script-the-command). Editor mode accepts `-o` and `--json` and refuses to replace existing files. It prints a local file URL or a single record such as `{"ok":true,"format":"html","output":"review.html"}`.

From a built checkout run `npm run editor` to regenerate `dist/siren.html`. Give a recipient just the HTML file. It embeds the browser module, three examples, notices and any supplied draft. Check the source before sharing it. The page makes no uploads and disables links and external images. Use trusted inputs because rendering runs on the main thread. The [workbench comparison](EDITOR.md) covers persistent drafts, highlighting and zoom.

### If the browser cannot open a local file

Where local web servers are permitted, serve only the generated file from a new directory. From the folder containing `siren.html`, use Python 3 on a POSIX shell.

```sh
mkdir siren-preview && cp siren.html siren-preview/ &&
  python3 -m http.server 8765 --bind 127.0.0.1 --directory siren-preview
```

Open `http://127.0.0.1:8765/siren.html` on the same computer. Press Ctrl+C to stop serving. The directory contains a copy of any embedded draft. Remove it when finished.

The [offline Chromium test](../tests/offline.mjs) loads the generated HTML into an offline context and checks downloads, edits and error recovery. Where local file navigation is permitted, run `node tests/offline.mjs --file` after regenerating the page to exercise a local file URL too.

## Start with a local archive

`@adewale/siren` is private and unpublished. There is no GitHub release download yet. If you already have a trusted tarball, skip the build. Otherwise follow the [build prerequisites](USAGE.md) in a Siren checkout and run the following commands.

```sh
npm ci --ignore-scripts
npm run upstream
npm run build:web
npm pack --ignore-scripts
```

Copy `adewale-siren-0.1.0-dev.0.tgz` into your application directory. Pick **one** installation method there. The examples use a POSIX shell and a project with a `package.json`. The installed package needs neither Blood nor a Pele installation.

**Node and npm**

```sh
npm install --ignore-scripts ./adewale-siren-0.1.0-dev.0.tgz
printf 'flowchart LR\n  A --> B\n' > chart.mmd
./node_modules/.bin/siren chart.mmd -o chart.svg
./node_modules/.bin/siren --check --json chart.mmd
```

**Bun**

```sh
bun add --ignore-scripts ./adewale-siren-0.1.0-dev.0.tgz
printf 'flowchart LR\n  A --> B\n' > chart.mmd
bun --bun ./node_modules/.bin/siren chart.mmd -o chart.svg
bun --bun ./node_modules/.bin/siren --check --json chart.mmd
```

`--bun` forces the Bun runtime even though the executable has a Node shebang. The Bun installation, file render, check and JS import also ran with only Bun on PATH. In npm scripts the local executable is available as `siren`. Avoid `npx siren` and `bunx siren` on a fresh machine. They can fetch an unrelated unscoped package. Use `./-name.mmd` for filenames beginning with a dash.

Use `./node_modules/.bin/siren --version --json` to check the installed npm version and `--help` to check for `--editor`. Earlier development archives may share a version. Compare their SHA-256 digests to identify the exact file. If editor mode is absent, use a freshly built archive.

Both checks print the following record on the tested build.

```json
{"ok":true,"type":"flowchart","mermaidType":"flowchart-v2","width":160,"height":64}
```

## Script the command

For rendering and validation, omit the input path or pass `-` to read one UTF-8 document from stdin. Run `./node_modules/.bin/siren --help` for all flags. The older `siren-compile` name invokes the [same implementation](../js/compile.mjs).

| Options | Successful stdout | File created |
| --- | --- | --- |
| None | SVG | None |
| `--check` | Empty | None |
| `--json` | One object with `ok`, `svg`, `links`, type names and dimensions | None |
| `--check --json` | Metadata as above, without SVG and links | None |
| `-o image.svg` | Empty | `image.svg` |
| `-o image.svg --json` | Metadata plus `output` | `image.svg` |

`--check` performs a full render. A positive `--max-width` adds `fits` to JSON results. A successful render can report `fits: false`. Use `--no-responsive` for print. Gantt uses the host's local calendar and current time. Pin both for repeatable builds.

```sh
printf 'pie\n"Read": 3\n"Write": 1\n' |
  TZ=UTC ./node_modules/.bin/siren --now 1768478400000 --no-links --no-images > pie.svg
```

Use `-o` to protect existing files. It validates before exclusive creation. A disk error or interruption can still leave an incomplete new file. Shell redirection can truncate an existing file before the command starts.

For discovery, use `./node_modules/.bin/siren --capabilities --json` or `bun --bun ./node_modules/.bin/siren --capabilities --json`. The executable prints all 33 families with their public model fields, comment handling and unsupported-edit error code. The fields describe JavaScript model edits. An empty list means the caller should edit the source. Discovery reads the [checked descriptor](data/model-capabilities.json) without starting WebAssembly or consuming stdin.

For agents, follow the [CLI contract](AGENTS.md), also installed as `node_modules/@adewale/siren/docs/AGENTS.md`. Keep the Mermaid source and run `--check --json` after each edit. Read stdout on exit 0 and stderr on a failure. Exit 1 covers bad numeric values, input, render and I/O failures. Exit 2 covers command usage errors such as `--check` with `-o`. With `--json`, failures emit one `{ok:false,error:{code,message,...}}` record. Branch on `code` and use `line`, `column` and `snippet` when present. Human wording can vary across runtimes. File errors include codes such as `ENOENT` and `EEXIST`.

The CLI accepts at most 50,000 UTF-16 code units and limits SVG output to 4,000,000. For untrusted diagrams, disable external references, bound the process resources and sanitize the SVG before display. Diagnostic text can include the input.

### Render several files

Save this as `check.mjs` in the installed project. Use `node check.mjs chart.mmd` or `bun check.mjs chart.mmd`.

```js
import { readFileSync } from 'node:fs'
import { render } from '@adewale/siren/node'

for (const path of process.argv.slice(2)) {
  const source = readFileSync(path, 'utf8')
  const { type, width, height } = render(source, { links: false, images: false })
  console.log(JSON.stringify({ path, type, width, height }))
}
```

## Choosing a tool

The comparison below describes the linked versions' interfaces. It makes no speed or compatibility claim about Agentic Mermaid.

| Tool | Distribution | Good fit |
| --- | --- | --- |
| [Pele 1.13.0](https://github.com/obsidianmd/pele/blob/3a2f075ee0c3d914f0fad3545fc0f193693975ac/README.md#L9-L58) | `npm install pele@1.13.0`, browser global via CDN, per-family registration or lazy imports. [No runtime dependencies or package CLI](https://github.com/obsidianmd/pele/blob/3a2f075ee0c3d914f0fad3545fc0f193693975ac/package.json). | A web application that wants SVG, responsive mounting and the reference parser. |
| [Agentic Mermaid](https://github.com/adewale/agentic-mermaid/blob/78dc5748747a2edad6675e96896144525a37ed7a/README.md#L43-L68) | `npm install agentic-mermaid` or `bun add agentic-mermaid`. Its guide specifies Node 22+ or Bun 1.4.0+. [Six direct dependencies](https://github.com/adewale/agentic-mermaid/blob/78dc5748747a2edad6675e96896144525a37ed7a/package.json#L273-L280) include `@resvg/resvg-js`. | [Discover edits, mutate, verify and serialize](https://github.com/adewale/agentic-mermaid/blob/78dc5748747a2edad6675e96896144525a37ed7a/README.md#L125-L157) via CLI, JS or MCP. Output includes PNG, ASCII, Unicode and JSON layout as well as SVG. |
| Siren | Local npm archive with CLI, standalone editor generator, Node and browser modules, WebAssembly and types. No runtime npm dependencies. [Native Linux, WASI, per-family subset and Linux addon](USAGE.md#choose-a-build) require separate builds. | Validate and render SVG offline or integrate a Blood renderer. The CLI reports metadata. It does not serialize model edits or serve MCP. See [supported model fields](data/model-capabilities.json). |

For example, a Pele host can call `render(text)` from `pele`. After a local Agentic Mermaid install, `npx --no-install agentic-mermaid capabilities --summary` lists supported edits. In Siren, edit the source and check it again when changing a graph’s topology.

The standalone Blood binary `./siren` is a separate stdin tool. It offers family detection, [JSON geometry, terminal and static profiles for flowcharts](USAGE.md#native-flowchart-tools), and checked rendering. Its `--scene` describes placed nodes and paths. The npm CLI’s `--json` returns metadata and optionally the drawing. File and output-path options belong to the npm CLI. The npm package's Node entry uses a nearby WebAssembly file. Keep the archive's directory structure intact.

Use `parse` and `render` from the same module instance. Each registry owns its models. Pass the Mermaid source across entry points and parse it again in the destination.

## Reproduce the runtime checks

`npm pack` rebuilds the web bundle before packaging. `npm pack --ignore-scripts` skips that step, so run it only after an explicit build. To check the exact bytes you plan to share, set `SIREN_TARBALL` to the archive path. Both checks below require a byte-for-byte match with a new pack of the current build outputs before installing. Use a clean build to establish that those outputs reflect the source. Neither publishes the archive.

```sh
export SIREN_TARBALL="$PWD/$(npm pack --ignore-scripts --silent)"
npm run test:access
node evaluation/access.mjs --check
```

From a built checkout with Bun on PATH and [Chromium configured](USAGE.md#browser-and-node), run `npm run test:access`. This tests isolated npm and Bun installs, command output, failure channels, size limits and competing file writers. The [bounded writer model](../verification/CliOutput.md) covers exclusive creation.

The [runtime probe](../evaluation/access.mjs) installs the packed build in a fresh consumer. Run `node evaluation/access.mjs --check` for compatibility only or `node evaluation/access.mjs` on an idle machine to include timings. The latter writes `dist/access.json` with input and artifact hashes, versions and individual samples.

- **Compatibility.** On Linux with Node 24.19.0 and Bun 1.4.2, both `@adewale/siren/node` and `@adewale/siren` agreed on all 7,915 decisions across the documentation, Trident, drawing, Mermaid 13 and upstream fixtures. All 7,146 successful result objects including SVG matched when serialized. Of 769 rejections, one had different message text.
- **Process latency.** `cliMs` measures ten fresh processes per runtime with alternating order, from launch through stdin, SVG delivery and exit on [one flowchart](examples/review.mmd).
- **Repeated rendering.** `batchMs` measures a pass over 522 documentation inputs. Each runtime and entry gets two fresh workers in opposite order, with three warm-ups then five timed passes per worker. This includes the installed embedded and Node entries and the pinned Pele reference. Import time and output hashing sit outside the timer. All runs use UTC and a fixed clock.

To see the message difference, run the following commands in the installed application. Both intentionally exit 1 with `syntax` on line 2, column 25. [Pele uses the host JSON parser's message](https://github.com/obsidianmd/pele/blob/3a2f075ee0c3d914f0fad3545fc0f193693975ac/src/diagrams/usecase/json.ts#L215-L242). The probe reproduces both messages in Pele before classifying the difference. From the checkout, use `node evaluation/access.mjs --check --strict` to fail on any wording difference too.

```sh
printf '%s\n' 'usecase-beta' 'json P@{"a":"#35;", "b":}' | ./node_modules/.bin/siren --check --json
printf '%s\n' 'usecase-beta' 'json P@{"a":"#35;", "b":}' | bun --bun ./node_modules/.bin/siren --check --json
```

The [latest timings](PERFORMANCE.md#bun-and-node) favor Bun for launching one command and Node for sustained rendering. Cross-runtime agreement does not establish full Pele compatibility. Before release, check the intended archive's hashes and licenses, rerun the [reviewed and strict comparisons](RELEASE.md), inspect remaining drawing differences and explicitly decide the public version and registry destination. Publication is a separate decision.
