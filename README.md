# Siren

Render Mermaid diagrams as SVG from the command line, Node.js or a browser. Siren is a [Blood](https://github.com/anomalyco/blood) port of [Pele](https://pele.run) with native, WASI and synchronous JavaScript builds.

![An approval flow. Approved drafts go to publication and rejected drafts return for revision.](docs/examples/review.svg)

## Try it

From a checkout with [Blood 0.0.29](https://github.com/anomalyco/blood/releases/tag/v0.0.29) and Clang 16+ on your path, render the [flowchart above](docs/examples/review.mmd).

```sh
blood build siren.main -o siren
./siren < docs/examples/review.mmd > review.svg
```

For JavaScript, add Node 24.4+, Git and LLD with `wasm-ld`. Build the unpublished module locally.

```sh
npm ci --ignore-scripts
npm run upstream
npm run build:web
```

```js
import { render } from './dist/index.js'

const { svg } = render('flowchart LR\n  Draft --> Review --> Publish')
```

[Usage and options](docs/USAGE.md) · [Browser controls](docs/USAGE.md#interactive-diagrams) · [Static sites](docs/USAGE.md#static-pages-and-streaming)

![Power from wind, solar and hydro flows through the grid and a battery to homes, industry and transit.](docs/examples/power.svg)

[Power diagram source](docs/examples/power.mmd) · [Cache sequence](docs/examples/cache.svg) · [Rebuild these illustrations](evaluation/readme.mjs)

## Compatibility

Siren renders all [522 examples](COMPATIBILITY.md) from [Pele 1.13.0](upstream.lock). In Node, 520 SVGs match byte for byte. Two reserve more room for emoji. Across [2,125 additional inputs](tests/corpora/README.md#pele-render-tests), both renderers accept 1,512 and reject 613. One SVG differs because Siren reroutes two connections around services.

[Bug fixes](docs/PORTS.md#visual-review) change some drawings. On [Trident](docs/TRIDENT.md), Siren passed 126 of 127 label checks. ZenUML is unsupported. See [verification and model editing limits](docs/verification.md). Run `npm run verify:fixes` locally. `npm run verify` flags every difference from Pele.

## Benchmarks

Median time for 522 diagrams on Linux x64. Both engines saw the same inputs.

| Warm batch | Pele 1.13.0 | Siren |
| --- | ---: | ---: |
| Node 24, repeated inputs | 118 ms | 90 ms |
| Node 24, custom parser limit | 115 ms | 147 ms |
| Chromium 154, repeated inputs | 127 ms | 121 ms |

Siren reuses successful validation on repeated inputs with default limits. Each draw still runs in Blood. Pele starts faster and ships a smaller module than the default Siren build. [Methods and memory](docs/BENCHMARKS.md) · [Trident benchmarks against three peers](docs/TRIDENT.md#davebench)

[Porting with AI agents](PORTING.md) · [Tracking Pele](docs/USAGE.md#track-pele) · [Dependencies and other ports](docs/PORTS.md) · [Pele license](LICENSE.pele)
