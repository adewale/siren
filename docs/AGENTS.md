# Siren CLI contract for agents

Use the standalone Blood executable. The [CLI guide](CLI.md) covers verification and local builds. The npm package provides a library for applications. Keep the Mermaid document as the editable artifact.

## Discover the build

```sh
siren --version --json
siren --help --json
siren capabilities --json
```

Pin the release archive and verify its checksum before running it. The capability record contains `version` and a `families` array. Each entry advertises a `type` and its available `formats`. SVG is supported for every family. Flowchart, state, class, pie and sequence diagrams also support `scene`, `static`, `text` and `ascii`. If a particular layout rejects a preview with `unsupported-diagram`, try the complete SVG.

## Render once

Render the source and collect metadata in a single operation.

```sh
printf 'flowchart LR\n  A --> B\n' |
  siren render --json --no-links --no-images - -o chart.svg
```

```json
{"ok":true,"type":"flowchart","width":160.0,"height":64.0,"mermaidType":"flowchart-v2","output":"chart.svg"}
```

Use argument arrays for paths. Replace `-` with a regular file path to read from disk. Prefix names beginning with a dash with `./`. The `-o` flag creates a new file and refuses to overwrite it. Shell redirection can truncate a file before Siren starts. Omit `-o` to receive the drawing in the JSON response.

Use `siren check --json diagram.mmd` when you only need validation. It performs the same render once, discards the drawing and returns metadata. It cannot be combined with `-o`.

## Interpret results

- **Exit 0** means success. Read one JSON object from stdout. Compare the returned width to any requested maximum. Some layouts can exceed it.
- **Exit 1** signals a diagram or resource error. Read one JSON object from stderr. Inspect `error.code` and `error.message`. The one-based `line` and `column` use UTF-16 positions. Some errors identify the diagram header. For a limit error, check `resource` and `limit`.
- **Exit 2** covers usage, encoding and I/O failures. Inspect stderr. For an existing destination, keep the file and choose a new name. An interrupted process, malformed response or missing record is a failed operation. A partial new file may remain after an I/O failure.

Supply UTF-8 input of at most 50,000 UTF-16 units. The default drawing limit is 4,000,000 units. Set a process timeout independently of work budgets. For reproducible Gantt dates, pass integer Unix milliseconds to `--now`. Siren uses UTC.

## Hand off to a person

Give the recipient the `.mmd` source and the rendered `.svg`. They can edit the source in the [Siren editor](https://adewale.github.io/siren/). Check what may be shared before distributing either file or any diagnostics. Apply your host's SVG sanitization policy before embedding author content in an active document.
