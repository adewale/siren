# Siren on the command line

The standalone `siren` executable reads one UTF-8 Mermaid document and writes a drawing. It runs without Node.js, npm, a browser or a Blood installation. The examples below assume the binary is on your path.

```sh
siren render diagram.mmd -o diagram.svg
printf 'flowchart LR\nDraft --> Publish\n' | siren render -
siren check diagram.mmd --json
siren render diagram.mmd --format text --columns 80
siren capabilities --json
```

## Input and output

Use a regular file, `-` or no filename for input. Both `-` and an omitted filename select stdin. Put a filename beginning with a dash after `--`. For example, `siren render -- --design.mmd` reads the file named `--design.mmd`.

- `render` sends SVG to stdout by default. For pipelines, running just `siren` also reads stdin and writes SVG.
- `-o FILE` or `--output FILE` creates a new file **after** rendering succeeds. A file that already exists is left alone. Only one concurrent writer can create a given path. An interrupted write or a full disk can leave an incomplete file.
- `check` runs the same SVG render once and discards the drawing. This catches layout and output-limit errors. Success is silent unless `--json` is present.
- `capabilities` lists the diagram families and output formats built into this executable. It reads no input. Use `--version` for the Siren version and `--help` for supported options.

## Formats

Use `render --format FORMAT` to select an output. Every family supports `svg`. Flowcharts, state diagrams, class diagrams, pie charts and sequence diagrams also offer scene, static, text and ASCII output. For a family or layout without a scene, request SVG.

| Format | Output |
| --- | --- |
| `svg` | The complete diagram with accessible titles and descriptions where supplied. |
| `static` | A schematic SVG with neutral boxes and literal colors. It omits links, images and external assets. |
| `scene` | JSON geometry. Node centers, widths, heights and edge paths use pixels in the final view box. |
| `text` | A Unicode terminal diagram bounded to the requested width and height. |
| `ascii` | A terminal diagram using ASCII. Non-ASCII graphemes become `?`. |

A scene is a schematic. Class diagrams retain fields and methods in the labels. Sequence previews show participants in columns and messages in order. Pie previews show a bar for each value. Use the default SVG output for a complete diagram, including pie wedges and other family-specific notation.

Text and ASCII accept `--columns N` (1–512, default 80) and `--rows N` (1–256, default 24). When the drawing cannot fit, Siren falls back to a connection list. An ellipsis or `~` indicates truncation.

## JSON and diagnostics

`--json` prints one JSON object on stdout for success, or one on stderr for failure. A failed render emits no drawing. The exit status is 0 for success, 1 for a diagram or resource error and 2 for usage, encoding or I/O errors.

A successful SVG render includes `ok`, `type`, `mermaidType`, `width`, `height` and `svg`. Projected formats include the diagram family, scene dimensions and `svg`, `text` or `scene`. With `-o`, `output` names the saved file and the drawing is omitted from JSON. With `check`, only the metadata is returned.

On failure `ok` is false. Read `error.code` and `error.message` first. Diagram errors can also identify a one-based line and UTF-16 column in the input, a location, and the resource and limit involved. Failures without a precise token position can point to the diagram header.

## Rendering controls

For SVG, `--max-width PX` requests a fit. Add `--direction-breakpoint PX` to allow direction changes below the chosen width. Use `--no-responsive` for fixed sizing. `--no-links` disables hyperlinks and `--no-images` disables image references. The Gantt clock defaults to the Unix epoch in UTC. Set a different instant in integer epoch milliseconds with `--now MS`.

The command checks resource limits on both `render` and `check`.

| Flag | Meaning | Default |
| --- | --- | ---: |
| `--max-input` | UTF-16 units in the source | 50,000 |
| `--max-output` | UTF-16 units in the drawing before the JSON wrapper | 4,000,000 |
| `--max-edges` | Expanded links in flowcharts, swimlanes, state and class diagrams, or messages in sequence diagrams. Projected formats count scene edges, which include sequence notes. | 5,000 |
| `--max-layout` | Instrumented layout operations | Unlimited |
| `--max-routing` | Instrumented routing operations | Unlimited |

Use nonnegative integers. Input, output and edge limits may be lowered. Layout and routing count work at instrumented sites, including retries. They cannot enforce a process-wide time or memory bound.

## Build and verify from source

Use Blood 0.0.30 and Clang for your host. In the repository root run

```sh
blood check
blood test consumer --engine native
blood test siren_cli --engine native
mkdir -p dist
blood build siren_cli.main --release -o dist/siren
python3 -B tests/cli.py
```

The Python standard-library tests launch the native binary with an empty PATH. They cover open pipes, files, invalid input, JSON, projections, exact limit boundaries and competing writers. The library and native command themselves build and run with no Python dependency.

## Release archives

Run `python3 -B tools/archive-cli.py` on each target machine to build and test a release archive for that host. The script uses the Python 3.12 standard library. It checks a clean consumer of the Blood library, builds an optimized command, stages the binary with its notices and this guide, and runs the executable tests on the archive contents. The files in `dist/` include a platform-named gzip tarball and a SHA-256 sidecar. An archive built on one host does not establish support for another OS or CPU.

Before installing, verify the archive against the checksum from the release page, then extract the archive. For a Linux x86-64 release, for example, run

```sh
sha256sum -c siren-0.1.0-linux-x86_64.tar.gz.sha256
tar -xzf siren-0.1.0-linux-x86_64.tar.gz
./siren-0.1.0-linux-x86_64/siren --version
```

Packaging only writes local files. Release publication is separate.
