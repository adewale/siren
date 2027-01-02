# Siren CLI contract for agents

Use the installed package in the project directory. Keep Mermaid source as the editable artifact. Siren produces SVG and diagnostics. It does not rewrite Mermaid source or run an MCP server.

## Discover the installed build

```sh
siren=./node_modules/.bin/siren
"$siren" --version --json
"$siren" --help --json
"$siren" --capabilities --json
```

Check the flags in this build before using them. Development archives can share a version. Pin the exact tarball digest for repeatable runs. Install the published preview with `npm install @ade_oshineye/siren@next`. Avoid fetching the unrelated unscoped `siren` package.

The capability record has a `commit` identifying the Pele source, an `unsupportedEdit` error code and a `families` array. Each family's `editable` fields refer to models returned by the JavaScript API. If the array is empty or a change affects topology, edit the Mermaid source and render it again.

## Render once

Every render validates its input. To save a diagram and get its dimensions, use one command.

```sh
export TZ=UTC
printf 'flowchart LR\n  A --> B\n' |
  "$siren" --json --no-links --no-images - -o chart.svg
```

```json
{"ok":true,"type":"flowchart","mermaidType":"flowchart-v2","width":160,"height":64,"output":"chart.svg"}
```

Replace `-` with a file path to read from disk. The `-o` flag creates a new file and refuses to overwrite it. Shell redirection can truncate an existing file before Siren starts. Omit `-o` to get the SVG and links in the JSON.

Use `"$siren" --check --json diagram.mmd` when you only need validation. It performs the same render, discards the SVG and returns metadata without `output`. It cannot be combined with `-o`.

- On exit **0**, read one JSON object from stdout. With `--max-width PX`, inspect `fits` too. A successful render can exceed the requested width.
- On exit **1**, read the JSON record on stderr with `ok: false` and an `error` object. Branch on `error.code`. For `syntax`, use the optional one-based `line` and `column` to correct the source. For `EEXIST`, keep the existing file and choose another output. Diagnostic snippets may disclose source text.
- On exit **2**, correct command usage before retrying. Treat an interrupted process, malformed response or missing record as a failed operation. A partial new file may remain after an I/O failure.

Supply UTF-8 input of at most 50,000 UTF-16 code units. The SVG limit is 4,000,000 units. Use argument arrays for paths, prefix names beginning with a dash with `./`, and enforce a process timeout. For Gantt, pin the local timezone and use `--now` with integer Unix milliseconds. Sanitize SVG before embedding it in an active document.

## Hand off to a person

Give the recipient the `.mmd` source and the rendered `.svg`. They can edit the source in [Blood By Example’s Mermaid workbench](https://blood-by-example.annualclock32.chatgpt.site/workbench/#siren). Check what may be shared before distributing either file.
