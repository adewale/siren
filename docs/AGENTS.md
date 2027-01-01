# Siren CLI contract for agents

Use the installed package in the project directory. Keep Mermaid source as the editable artifact. Siren produces SVG and diagnostics. It does not rewrite Mermaid source or run an MCP server.

## Discover the installed build

```sh
siren=./node_modules/.bin/siren
"$siren" --version --json
"$siren" --help --json
"$siren" --capabilities --json
```

Check the flags in this build before using them. Development archives can share a version. Pin the exact tarball digest for repeatable runs. The public npm registry has no supported installation path yet. Avoid fetching the unrelated unscoped `siren` package.

The capability record has a `commit` identifying the Pele source, an `unsupportedEdit` error code and a `families` array. Each family's `editable` fields refer to models returned by the JavaScript API. If the array is empty or a change affects topology, edit the Mermaid source and render it again.

## Check, then save

```sh
export TZ=UTC
printf 'flowchart LR\n  A --> B\n' |
  "$siren" --check --json --no-links --no-images -
```

```json
{"ok":true,"type":"flowchart","mermaidType":"flowchart-v2","width":160,"height":64}
```

For a real file use `"$siren" --json --no-links --no-images diagram.mmd -o diagram.svg`. This renders once, creates the SVG exclusively and returns metadata with `output`. Skip a separate check when the only goal is to create the drawing. Omit `-o` to get the SVG and links in the JSON. Shell redirection to a file can truncate it before Siren starts.

- On exit **0**, read one JSON object from stdout. With `--max-width PX`, inspect `fits` too. A successful render can exceed the requested width.
- On exit **1**, read the JSON record on stderr with `ok: false` and an `error` object. Branch on `error.code`. For `syntax`, use the optional one-based `line` and `column` to correct the source. For `EEXIST`, keep the existing file and choose another output. Diagnostic snippets may disclose source text.
- On exit **2**, correct command usage before retrying. Treat an interrupted process, malformed response or missing record as a failed operation. A partial new file may remain after an I/O failure.

Supply UTF-8 input of at most 50,000 UTF-16 code units. The SVG limit is 4,000,000 units. Use argument arrays for paths, prefix names beginning with a dash with `./`, and enforce a process timeout. For Gantt, pin the local timezone and use `--now` with integer Unix milliseconds. Sanitize SVG before embedding it in an active document.

## Hand off to a person

Use `"$siren" --editor diagram.mmd -o review.html --json` for a trusted diagram. Success means the page was created. A syntax error in the embedded draft can be corrected when the page opens. The HTML contains a copy of the source. Check what may be shared before distributing it.
