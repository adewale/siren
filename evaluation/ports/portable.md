## Released Nimaki and MoonBit artifacts

These are official release builds. Both pin Pele 1.13.0 at `3a2f075ee0c3d914f0fad3545fc0f193693975ac`. Their releases precede the later source snapshots in [the port notes](../../docs/PORT-NOTES.md) by 18 and 23 commits, respectively.

* [Nimaki v0.4.0](https://github.com/pietroppeter/nimaki/releases/tag/v0.4.0) at [a5e6ce6](https://github.com/pietroppeter/nimaki/blob/a5e6ce69459b09a43db644d09d9d2948db3e8d56/reference/PIN#L1-L9). Load the full classic script in a Node VM with URL validation, UTF-8 codecs and base64 helpers, without a canvas. Call `nimaki.render(source, {now})`. Omitting the URL constructor from the host drops links and changes six documentation SVGs.
* [pele.mbt v0.2.0](https://github.com/Omochice/pele.mbt/releases/tag/v0.2.0) at [e15a52b](https://github.com/Omochice/pele.mbt/blob/e15a52b17488e8503b1c2a66a517923442f0c7b8/flake.lock#L116-L131). Instantiate the WebAssembly plugin in Node. Pass the UTF-8 source and JSON options containing only `now` to [`try_render`](https://github.com/Omochice/pele.mbt/blob/e15a52b17488e8503b1c2a66a517923442f0c7b8/typst/package/lib.typ#L88-L101) through its two Typst protocol imports. Compare the returned SVG directly. This bypasses Typst's display theme, image conversion and runtime limits.

Run after `evaluation/ports.mjs` from the Siren root with the same Pele checkout and Node version. Download artifacts into a separate directory. The harness also verifies the extracted `plugin.wasm` digest `4c574ec0cf068db066b8e9b54dc3d8ffac722189654dbb6e43a117a590835974`.

```sh
set -eu
artifacts=$(mktemp -d)
curl -fsSL https://github.com/pietroppeter/nimaki/releases/download/v0.4.0/nimaki.js -o "$artifacts/nimaki.js"
curl -fsSL https://github.com/Omochice/pele.mbt/releases/download/v0.2.0/pele-typst-v0.2.0.zip -o "$artifacts/pele.zip"
(
  cd "$artifacts"
  echo '15d4889f1ceeeb851100da73e243926d95a15c00e3a04cd6a3492f38d0d44b76  nimaki.js' | sha256sum -c -
  echo '45ce882712a94af41f3d4b4bd9f20236ed50eaa9c7b710da14083e0b7029bfd8  pele.zip' | sha256sum -c -
  unzip -p pele.zip plugin.wasm > plugin.wasm
)
TZ=UTC node evaluation/ports/portable.mjs "$artifacts" Nimaki
TZ=UTC node evaluation/ports/portable.mjs "$artifacts" MoonBit
```

The clock is 1768478400000 milliseconds since the epoch. For each input the script checks the case ID and source digest before reading Pele's observation in column three of `dist/ports/*-Siren.json`. A raw SVG must start with `<svg` and match the SHA-256 digest of Pele's UTF-8 bytes. Only `syntax`, `semantic`, `limit` and `unsupported-diagram` count as classified rejections. A trap, protocol error or unrecognized result goes into the faults list with the input ID and sets a failing exit code. A trap discards the plugin instance. The artifact directory receives per-case records and totals in `Nimaki.json` and `MoonBit.json`.

With Node 24.19.0, both releases drew 5,634 diagrams, reproduced all 156 rejection codes and recorded zero faults. MoonBit matched every SVG. Nimaki matched 5,633 SVGs. Its single difference was Mermaid 13 case `git/nightly-check/109-should-render-a-custom-id-shaped-like-the-next-generated-one.mmd`, which rendered at 147 × 91 instead of Pele's 147 × 89.
