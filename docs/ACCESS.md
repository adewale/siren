# Using Siren from a shell or an agent

Siren turns one Mermaid document into SVG. Use the installed `siren` command for a single file or a validation step. For a folder of diagrams, import `render` once and reuse the process.

## Edit a diagram

Use [Blood By Example’s Mermaid workbench](https://blood-by-example.annualclock32.chatgpt.site/workbench/#siren) to preview Mermaid and export SVG. Choose **Open .mmd** to load a UTF-8 file. The workbench renders locally in a worker. It accepts up to 32,768 UTF-16 code units and 500 edges. Keep the original `.mmd` for further edits.

## Start with a local archive

Download `ade_oshineye-siren-0.0.2.tgz` from the [0.0.2 preview release](https://github.com/adewale/siren/releases/tag/v0.0.2) to skip the build. Building the archive from source requires Node 24.4 or newer in the 24 series and the [other build tools](USAGE.md). Run these commands in a Siren checkout.

```sh
npm ci --ignore-scripts
npm run upstream
npm run build:web
npm pack --ignore-scripts
```

Copy `ade_oshineye-siren-0.0.2.tgz` into your application directory. Pick **one** installation method there. The examples use a POSIX shell and a project with a `package.json`. The installed package needs neither Blood nor a Pele installation.

We tested the installed CLI and JavaScript entry points on Linux with Node 22.23.4 and 24.19.0. The CLI and README example also ran with Bun 1.4.2. The Node 24.4 requirement applies to building and testing from source.

**Node and npm**

```sh
npm install --ignore-scripts ./ade_oshineye-siren-0.0.2.tgz
printf 'flowchart LR\n  A --> B\n' > chart.mmd
./node_modules/.bin/siren --json chart.mmd -o chart.svg
```

**Bun**

```sh
bun add --ignore-scripts ./ade_oshineye-siren-0.0.2.tgz
printf 'flowchart LR\n  A --> B\n' > chart.mmd
bun --bun ./node_modules/.bin/siren --json chart.mmd -o chart.svg
```

`--bun` forces the Bun runtime even though the executable has a Node shebang. The Bun installation, file render, check and JS import also ran with only Bun on PATH. In npm scripts the local executable is available as `siren`. Avoid `npx siren` and `bunx siren` on a fresh machine. They can fetch an unrelated unscoped package. Use `./-name.mmd` for filenames beginning with a dash.

Use `./node_modules/.bin/siren --version --json` to check the installed version and `--help` to list options. Development archives may share a version. Compare their SHA-256 digests to identify the exact file.

Both rendering examples validate the input and save the drawing in one render. On success they print this record.

```json
{"ok":true,"type":"flowchart","mermaidType":"flowchart-v2","width":160,"height":64,"output":"chart.svg"}
```

## Script the command

For rendering and validation, omit the input path or pass `-` to read one UTF-8 document from stdin. Run `./node_modules/.bin/siren --help` for all flags.

| Options | Successful stdout | File created |
| --- | --- | --- |
| None | SVG | None |
| `--check` | Empty | None |
| `--json` | One object with `ok`, `svg`, `links`, type names and dimensions | None |
| `--check --json` | Metadata as above, without SVG and links | None |
| `-o image.svg` | Empty | `image.svg` |
| `-o image.svg --json` | Metadata plus `output` | `image.svg` |

Use `--check` only when you want validation without SVG. It performs a full render and discards the drawing. A separate check before saving would render twice. A positive `--max-width` adds `fits` to JSON results. A successful render can report `fits: false`. Use `--no-responsive` for print. Gantt uses the host's local calendar and current time. Pin both for repeatable builds.

```sh
printf 'pie\n"Read": 3\n"Write": 1\n' |
  TZ=UTC ./node_modules/.bin/siren --now 1768478400000 --no-links --no-images > pie.svg
```

Use `-o` to protect existing files. It validates before exclusive creation. A disk error or interruption can still leave an incomplete new file. Shell redirection can truncate an existing file before the command starts.

For discovery, use `./node_modules/.bin/siren --capabilities --json` or `bun --bun ./node_modules/.bin/siren --capabilities --json`. The executable prints all 33 families with their public model fields, comment handling and unsupported-edit error code. The fields describe JavaScript model edits. An empty list means the caller should edit the source. Discovery reads the [checked descriptor](data/model-capabilities.json) without starting WebAssembly or consuming stdin.

For agents, follow the [CLI contract](AGENTS.md), also installed as `node_modules/@ade_oshineye/siren/docs/AGENTS.md`. Keep the Mermaid source and use `--json` for structured results. Read stdout on exit 0 and stderr on a failure. Exit 1 covers bad numeric values, input, render and I/O failures. Exit 2 covers command usage errors such as `--check` with `-o`. With `--json`, failures emit one `{ok:false,error:{code,message,...}}` record. Branch on `code` and use `line`, `column` and `snippet` when present. Human wording can vary across runtimes. File errors include codes such as `ENOENT` and `EEXIST`.

The CLI accepts at most 50,000 UTF-16 code units and limits SVG output to 4,000,000. For untrusted diagrams, disable external references, bound the process resources and sanitize the SVG before display. Diagnostic text can include the input.

### Render several files

Save this as `check.mjs` in the installed project. Use `node check.mjs chart.mmd` or `bun check.mjs chart.mmd`.

```js
import { readFileSync } from 'node:fs'
import { render } from '@ade_oshineye/siren/node'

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
| Siren | Local npm archive with CLI, Node and browser modules, WebAssembly and types. No runtime npm dependencies. [Native Linux, WASI, per-family subset and Linux addon](USAGE.md#choose-a-build) require separate builds. | Validate and render SVG offline or integrate a Blood renderer. The CLI reports metadata. It does not serialize model edits or serve MCP. See [supported model fields](data/model-capabilities.json). |

For example, a Pele host can call `render(text)` from `pele`. After a local Agentic Mermaid install, `npx --no-install agentic-mermaid capabilities --summary` lists supported edits. In Siren, edit the source and check it again when changing a graph’s topology.

The standalone Blood binary `./siren` is a separate stdin tool. It offers family detection, [JSON geometry, terminal and static profiles for flowcharts](USAGE.md#native-flowchart-tools), and checked rendering. Its `--scene` describes placed nodes and paths. The npm CLI’s `--json` returns metadata and optionally the drawing. File and output-path options belong to the npm CLI. The npm package's Node entry uses a nearby WebAssembly file. Keep the archive's directory structure intact.

Use `parse` and `render` from the same module instance. Each registry owns its models. Pass the Mermaid source across entry points and parse it again in the destination.

## Reproduce the runtime checks

Run `npm run test:preview` to build the web module, pack it under `dist/` and run both installation and runtime checks. After a fresh `npm test`, use `bash tools/test-archive.sh` to reuse the checked build.

`npm pack` rebuilds the web bundle before packaging. `npm pack --ignore-scripts` skips that step, so run it only after an explicit build. To check the exact bytes you plan to share, set `SIREN_TARBALL` to the archive path. Both checks below require a byte-for-byte match with a new pack of the current build outputs before installing. Use a clean build to establish that those outputs reflect the source. Neither publishes the archive.

```sh
export SIREN_TARBALL="$PWD/$(npm pack --ignore-scripts --silent)"
npm run test:access
node evaluation/access.mjs --check
```

From a built checkout with Bun on PATH and [Chromium configured](USAGE.md#browser-and-node), run `npm run test:access`. This tests isolated npm and Bun installs, command output, failure channels, size limits and competing file writers. The [bounded writer model](../verification/CliOutput.md) covers exclusive creation.

To test the installed CLI, README example, JS imports and model edits under a different Node executable, keep the harness on Node 24 and pass the path to the consumer runtime. The TypeScript and Chromium checks continue to use the build tools.

```sh
SIREN_CONSUMER_NODE=/path/to/node22/bin/node node tests/package.mjs
```

The [runtime probe](../evaluation/access.mjs) installs the packed build in a fresh consumer. Run `node evaluation/access.mjs --check` for compatibility only or `node evaluation/access.mjs` on an idle machine to include timings. The latter writes `dist/access.json` with input and artifact hashes, versions and individual samples.

- **Compatibility.** On Linux with Node 24.19.0 and Bun 1.4.2, both `@ade_oshineye/siren/node` and `@ade_oshineye/siren` agreed on all 7,915 decisions across the documentation, Trident, drawing, Mermaid 13 and upstream fixtures. All 7,146 successful result objects including SVG matched when serialized. Of 769 rejections, one had different message text.
- **Process latency.** `cliMs` measures ten fresh processes per runtime with alternating order, from launch through stdin, SVG delivery and exit on [one flowchart](examples/review.mmd).
- **Repeated rendering.** `batchMs` measures a pass over 522 documentation inputs. Each runtime and entry gets two fresh workers in opposite order, with three warm-ups then five timed passes per worker. This includes the installed embedded and Node entries and the pinned Pele reference. Import time and output hashing sit outside the timer. All runs use UTC and a fixed clock.

To see the message difference, run the following commands in the installed application. Both intentionally exit 1 with `syntax` on line 2, column 25. [Pele uses the host JSON parser's message](https://github.com/obsidianmd/pele/blob/3a2f075ee0c3d914f0fad3545fc0f193693975ac/src/diagrams/usecase/json.ts#L215-L242). The probe reproduces both messages in Pele before classifying the difference. From the checkout, use `node evaluation/access.mjs --check --strict` to fail on any wording difference too.

```sh
printf '%s\n' 'usecase-beta' 'json P@{"a":"#35;", "b":}' | ./node_modules/.bin/siren --check --json
printf '%s\n' 'usecase-beta' 'json P@{"a":"#35;", "b":}' | bun --bun ./node_modules/.bin/siren --check --json
```

The [latest timings](PERFORMANCE.md#bun-and-node) favor Bun for launching one command and Node for sustained rendering. Cross-runtime agreement does not establish full Pele compatibility. Before release, check the intended archive's hashes and licenses, rerun the [reviewed and strict comparisons](RELEASE.md), inspect remaining drawing differences and explicitly decide the public version and registry destination. Publication is a separate decision.
