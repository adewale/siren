# Changelog

## 0.0.1 · Unreleased preview

Siren renders Mermaid diagrams as SVG. This preview targets [Pele 1.13.0](upstream.lock) and was tested on 2 January 2027 on Linux and [macOS](docs/verification.md#macos). `@adewale/siren` is unpublished. The unscoped `siren` package on npm is unrelated.

### Installation

If you have a trusted copy of `adewale-siren-0.0.1.tgz`, skip the build. Otherwise, run these commands in a Siren checkout with [Blood 0.0.30, Clang, LLD, Git and Node 24.4 or later in the 24 series](docs/USAGE.md) on your path.

```sh
npm ci --ignore-scripts
npm run upstream
npm run build:web
npm pack --ignore-scripts
```

Copy `adewale-siren-0.0.1.tgz` from the checkout root into a project with a `package.json`. In that project, install the archive and render a diagram to a new file.

```sh
npm install --ignore-scripts ./adewale-siren-0.0.1.tgz
printf 'flowchart LR\n  Draft --> Review --> Publish\n' | ./node_modules/.bin/siren -o chart.svg
```

Open `chart.svg` in a browser. The CLI refuses to overwrite existing files. The installed package has no runtime npm dependencies and needs no Blood compiler. See [Bun installation](docs/ACCESS.md#start-with-a-local-archive) and [JavaScript examples](README.md#use-the-local-npm-package).

### Highlights

- Render [all 33 diagram families](docs/FEATURES.md#choose-a-diagram) from the CLI, Node.js, Bun or a browser. Native Blood and WASI builds are available separately.
- Read a file or stdin with `siren`. Use `--json` for automation, `--capabilities` for discovery and `--check` for diagnostics alone. Normal rendering already validates the input. The `siren-compile` alias still works.
- Parse typed models, mount interactive diagrams and enable pan and zoom. The CLI no longer generates a standalone HTML editor. Open a Mermaid file in [Blood By Example](docs/ACCESS.md#edit-a-diagram) to edit it interactively.
- Improve label clearance, connector routing, contrast and Sankey ribbon alignment. Reuse eligible flowchart graphs and text measurements, and load individual parsers on demand. [Performance measurements](docs/OPTIMISATIONS.md) cover the speed and size tradeoffs.

### Fixes since the last candidate

- Recover when the first diagram of a family runs out of stack. Later valid diagrams of that family no longer fail with “Diagram is nested too deeply.”
- Keep a timeline period named `LR` or `TD` on its own line. Accept the header direction in any case, as in `timeline td`.
- Report a rejected browser update once. Resizing no longer shows a drawing abandoned by an update made inside `sanitize`.

### Known limitations

- **Pele compatibility** — All 113,532 accept or reject decisions agreed across 43 suites. Of 66,804 successful renders, 65,548 (98.12%) matched byte for byte. [Drawing differences](docs/verification.md#what-makes-strict-comparison-fail) include extra space for emoji and routing corrections. In a separate [render option comparison](docs/verification.md#feature-coverage), 50 of 4,698 results differed.
- **ZenUML** — This syntax is unsupported. It accounts for the one remaining failure in [Trident’s 127 drawing checks](docs/OPTIMISATIONS.md#correctness-and-trident).
- **Model editing** — Only selected fields in flowchart, swimlane, pie and info models are editable. Keep the original Mermaid source and reparse it for structural changes. See [editable fields](docs/data/model-capabilities.json).
- **Export** — Siren outputs SVG. PNG export requires a separate conversion step.

Siren is [MIT licensed](LICENSE). Keep the [third-party notices](docs/USAGE.md#choose-a-build) with redistributed code.
