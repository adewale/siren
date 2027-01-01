# Siren

Render Mermaid diagrams as SVG from the command line, Node.js or a browser. Siren is a [Blood](https://github.com/anomalyco/blood) port of [Pele](https://pele.run) with native, WASI and synchronous JavaScript builds.

![An approval flow. Approved drafts go to publication and rejected drafts return for revision.](docs/examples/review.svg)

## Try it

From a checkout with [Blood 0.0.29](https://github.com/anomalyco/blood/releases/tag/v0.0.29) on your path, render the [flowchart above](docs/examples/review.mmd).

```sh
blood build siren.main -o siren
./siren < docs/examples/review.mmd > review.svg
```

For JavaScript, build the local module with Node 24, Git, Clang and LLD including `wasm-ld`. The package is unpublished.

```sh
npm ci --ignore-scripts
npm run upstream
npm run build
npm run web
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

Some [bug fixes](docs/UPSTREAM-ISSUES.md) deliberately change output. Non-default sizing and editing parsed models have [limits](docs/verification.md). Run `npm run verify:fixes` locally with Chromium installed. `npm run verify` flags every difference, including the fixes.

## Benchmarks

Median time to render 522 examples on Linux x64. These are [measurements of Siren 9134a70](docs/BENCHMARKS.md), before the latest fixes.

| Warm batch | Pele 1.13.0 | Siren |
| --- | ---: | ---: |
| Node 24, separate processes | 113 ms | 137 ms |
| Chromium 154 | 108 ms | 202 ms |

[Porting with AI agents](PORTING.md) · [Tracking Pele](docs/USAGE.md#track-pele) · [Dependencies and other ports](docs/PORTS.md) · [Pele license](LICENSE.pele)
