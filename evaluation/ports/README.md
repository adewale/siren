# Reproduce the cross-port SVG comparison

Use the pinned Siren build, Pele source checkout and Node version described in the main README. Generate the 522-document corpus and web module with `npm run verify`. Keep the strict verdict, including any remaining differences. The optional comparison below reads the local fixture files directly and has no effect on that verdict.

The external toolchains are for this study only. Start with an empty scratch directory P and read-only source checkouts GO_PORT, DART_PORT and RUST_PORT at the following revisions.

| Port | Checkout or distribution | Probe |
| --- | --- | --- |
| [Ondine](https://github.com/wevm/ondine/tree/51ba8db369fd8b355ba30fe517ce9e345c427a21) | npm ondine 0.0.3, compiler entry point | Node |
| [pele-go](https://github.com/Broderick-Westrope/pele-go/tree/8e1d852eb7d9a613601558e7cc08b83fa7ebbbb0) | 8e1d852eb7d9a613601558e7cc08b83fa7ebbbb0 | Go 1.27.3 |
| [pele_dart](https://github.com/tkinnis/pele_dart/tree/43a312718460dedb2f4ec9323917d7e1ecefd254) | 43a312718460dedb2f4ec9323917d7e1ecefd254 | Dart 3.13.7, CSS variables |
| [pele-rs](https://github.com/autistic-computer/pele-rs/tree/2be4e4a50ef557b8dd76f5cc1d005ee14e1ebf93) | 2be4e4a50ef557b8dd76f5cc1d005ee14e1ebf93 | Rust 1.99.1, static CLI |

Run from the Siren root, using absolute paths. The probes read JSON lines from stdin and write one record per input. The scripts do not run repository workflows. Install each compiler and its package manager separately.

```sh
set -eu
export TZ=UTC
S=$PWD
mkdir -p "$P/dart"
npm install --prefix "$P" --ignore-scripts --no-fund --no-audit --save-exact ondine@0.0.3
(cd "$GO_PORT" && go build -o "$P/go" "$S/evaluation/ports/go.go")
cp evaluation/ports/dart.dart "$P/dart/"
cat > "$P/dart/pubspec.yaml" <<YAML
name: siren_comparison
environment:
  sdk: ^3.13.0
dependencies:
  pele_dart:
    path: "$DART_PORT"
YAML
(cd "$P/dart" && dart pub get && dart compile exe dart.dart -o ../dart-reader)
(cd "$RUST_PORT" && CARGO_TARGET_DIR="$P/rust" cargo build --locked --bin pele)
node evaluation/ports.mjs "$P"
node evaluation/ports/check.mjs
```

Compare `dist/ports/summary.json` and each port's case arrays. Every tuple contains the fixture ID, source SHA-256, Pele SVG SHA-256 or error code, and the port's SVG SHA-256, error code or fault. Cases appear in source order and repeated sources count separately. Keep environment time in UTC and pass noon UTC on 15 January 2026 as the reference instant. The Rust probe targets a subset of diagram kinds and uses a debug build. These probes compare outputs only. Do not infer speed from their process times.

The single-file gallery includes eight inputs. Each engine receives the original text. Each card displays an SVG in an image element, preventing the SVG from running page scripts. The policy limits images to data URLs. The Chromium check exercises the selector and enlarged views, waits for all images to decode, and captures five screenshots. A rejected case displays its error.

## Prepare Bezel and the four Trident engines

Start in a clean, built Siren checkout. Set `T` to [Trident at 48e9604](https://github.com/adewale/trident/tree/48e9604f91ea99b296dce11acb1d8a0a6d36d927), `M` to a Mermaid checkout containing `370c4af57f43cb0bda05f4a9fe2d99c912ba16dd` and `R` to a new results directory. Use absolute paths, Bash, Bun 1.4.2, Rust 1.99.1 with the `wasm32-unknown-unknown` target, and wasm-bindgen-cli 0.2.104. Follow Trident's Chromium setup and use the same browser for all four projects.

The frozen catalog selects Pele 1.13.0, Ondine 0.0.3 and [bezel-mermaid 0.2.26](https://static.crates.io/crates/bezel-mermaid/bezel-mermaid-0.2.26.crate). Trident verifies the crate checksum and builds its wrapper at [the crate's Git revision](https://github.com/crabtalk/bezel/tree/79a1913fdc479ad5628f32c7f233675992347c21). The catalog's repository head differs. The wrapper calls `mermaid::render(source, &Options::default(), &Metrics).svg` with release optimization level 3, LTO and one codegen unit.

```bash
set -euo pipefail
export TZ=UTC MERMAID_REFERENCE_DIR="$R/reference"
S=$PWD
mkdir -p "$R"
revision=$(git rev-parse HEAD)
archive=$(npm pack --ignore-scripts --silent --pack-destination "$R")
cd "$T"
bun install --frozen-lockfile
node commands.ts mermaid:install --dir "$MERMAID_REFERENCE_DIR"
catalog="$T/docs/evidence/benchmark-campaign-2026-11-14/catalog.json"
bun commands.ts prepare --catalog "$catalog" --out "$R/releases" \
  --projects obsidianmd/pele,wevm/ondine,crabtalk/bezel
bun scripts/prepare-siren.ts --revision "$revision" --tarball "$R/$archive" --out "$R/selection"
BEZEL=$(node - "$R/releases/community-browser-prepared.json" <<'JS'
const assert = require('node:assert/strict');
const peers = require(process.argv[2]);
for (const p of peers) assert.equal(p.browserStatus, 'prepared', p.node.id);
const a = peers.find(p => p.node.id === 'crabtalk/bezel').artifact;
assert.equal(a.version, '0.2.26');
assert.equal(a.revision, '79a1913fdc479ad5628f32c7f233675992347c21');
assert.equal(a.files.find(f => f.path.endsWith('.crate')).sha256,
  '852acc744af1250025cc6f343fb03c081a6dba40120deec5848e832c50c965a1');
console.log(a.module);
JS
)
cd "$S"
```

To include Bezel in the SVG comparison above, run `node evaluation/ports.mjs "$P" "$BEZEL"` and repeat the gallery check. The adapter throws messages without structured error codes.

The recorded build used Trident's wrapper on a sparse checkout matching the published crate. Excluding the tests skipped fixture generation. The bundle SHA-256 was `5a2ea66dc75db98c34d9075b73d76955475caeadf67d01b01d84adbfc3009055`. Absolute compiler paths and Cargo dependency resolution can change binary hashes. For a different build, verify its source, Cargo lock, compiler versions and bundle against the adjacent `manifest.json`. Supply the independently verified digest with `node evaluation/ports.mjs "$P" "$BEZEL" "$verified_sha256"`. An alternate binary constitutes a new study.

## Run the four-engine comparison

Continue in the same shell. Keep the machine idle and run each campaign serially. Retain the selection, prepared manifests and output directories. DaveBench records project versions, while the drawing plans also identify the artifacts.

```bash
cd "$T"
for project in obsidianmd/pele adewale/siren wevm/ondine crabtalk/bezel; do
  out="$R/${project#*/}"
  artifacts="$R/releases"
  selection="$catalog"
  if [[ $project == adewale/siren ]]; then
    artifacts="$R/selection/artifacts"
    selection="$R/selection/catalog.json"
  fi
  args=(--projects "$project" --catalog "$selection" --prepared "$artifacts/community-browser-prepared.json")
  bun commands.ts drawing:correctness "${args[@]}" --formats svg \
    --terminal-prepared "$artifacts/community-prepared.json" --out "$out/draw"
  bun commands.ts davebench "${args[@]}" --upstream "$M" --out "$out/time"
done
cd "$S"
node evaluation/trident-ports.mjs "$R/pele" "$R/siren" "$R/ondine" "$R/bezel" "$T"
```

The final argument selects Trident’s own ranking function after a source digest check. Omit it to report raw times without ranks. Inspect `dist/trident-ports.json`. Drawing Correctness checks visible labels and syntax leakage on 127 cases. DaveBench measures three repeats of 1,342 documentation occurrences, including failed calls. Four occurrences were rejected by the reference. Check `failureDifferences` and completion counts before comparing median times. Each report describes its recorded build and host. A fresh run does not update previously published measurements.

## Five additional ports

Run [Nimaki and MoonBit](portable.md) and the [Rust readers](extra-README.md) after generating the four Siren reports. From the Siren root, run `node evaluation/ports/combine.mjs "$artifacts" "$rust_scratch"` with the two output directories. This verifies the ID, source hash and Pele observation on every row and recomputes the [published totals](../../docs/data/performance/extra-ports.json). Compare the row hashes for reproducibility. Native executable hashes may vary with build paths.

From the Siren root, run `node evaluation/check-readme.mjs` to check the 12 published rows and Node medians against the committed reports. This needs no external ports or browser.

For the shared headless workloads, see the [resource probe instructions](resources/README.md). They cover render time, peak process RSS and the size of each runnable build.
