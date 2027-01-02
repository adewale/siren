# Local release checks

Use Blood 0.0.30, Clang and LLD with the native and WebAssembly targets available. For package and editor tests use Node 24, npm, Bun, Chromium and Python 3.12 or later. Set `BUN` and `CHROMIUM` if the executables are outside PATH. All commands run from the repository root.

## Library and native command

```sh
blood check
blood test --engine native
python3 -B tools/archive-library.py
python3 -B tools/archive-cli.py
mkdir -p dist
blood build siren_cli.main --release -o dist/siren
python3 -B tests/cli.py
```

The first archive contains just the Blood package, documentation and licenses. The second script exercises a separate capability-free consumer, builds the command in an isolated workspace and tests the extracted executable with an empty PATH. Build a separate archive on each target platform. Keep the SHA-256 files with the archives.

## npm and GitHub Pages

```sh
npm ci --ignore-scripts
npm run build:web
npm run test:npm
version=$(node -p "require('./package.json').version")
export SIREN_TARBALL="$PWD/dist/ade_oshineye-siren-$version.tgz"
npm run test:site
npm run build:wasi
npm run test:hosts
npm run test:state
```

The npm checks compare embedded bytes to the compiled module, audit files and imports, type-check the package and exercise clean offline installs. The editor build checks the same tarball digest, bundles the worker using its installed public import and writes local assets to `dist/site/`. The preview tests run at `/siren/`. Keep `.nojekyll` in the site archive.

The [three finite models](../tests/state.mjs) check exclusive file creation, preview freshness and shared render counters. Broken configurations must produce the expected counterexample. See [CliOutput](../verification/CliOutput.md), [EditorPreview](../verification/EditorPreview.md) and [RenderWork](../verification/RenderWork.md) for bounds, assumptions and limits of these checks.

## Investigate differences

Run [differential testing](../reference/README.md) and [the native peer comparison](../evaluation/README.md) separately. Keep input hashes, host versions, results and failures. Compare performance on quiet hardware. Relative speed is informational for this release.

## Publication

Verification is local. Registry publication and deployment are separate release decisions. Publish the tested archive by filename to the intended npm tag. Deploy the matching static directory from a clean, reviewed source revision. The repository's `site:publish` script pushes to `gh-pages` and must only be invoked for a requested deployment.
