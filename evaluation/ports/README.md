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
