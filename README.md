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

## How Siren compares

The [12-engine study](docs/PORTS.md) uses the same 5,790 inputs. Pele drew 5,634. Exact counts compare raw SVG bytes. A different CSS prefix alone can take that count to zero. [Trident](docs/TRIDENT.md) separately checks visible labels on 127 diagrams and times 1,342 browser exports. Times are three-run medians. A dash means unmeasured.

| Renderer | Drawn | Exact SVG | Labels | SVG | PNG |
| --- | ---: | ---: | ---: | ---: | ---: |
| **Siren** | 5,634 | 5,545 | **126** | 799 ms | 10.85 s |
| Pele 1.13 | 5,634 | 5,634 | 125 | 873 ms | 11.05 s |
| Ondine | 5,634 | 0 | 124 | 402 ms | 10.22 s |
| Bezel | 5,634 | 0 | 125 | 509 ms | 10.06 s |
| pele.mbt | 5,634 | 5,634 | — | — | — |
| Nimaki | 5,634 | 5,633 | — | — | — |
| pele-go | 5,634 | 5,276 | — | — | — |
| Pelers | 5,634 | 0 | — | — | — |
| pele-rs (Hexuria) | 5,631 | 5,564 | — | — | — |
| pele_dart | 5,626 | 5,622 | — | — | — |
| Pelago, themeable | 5,258 | 5,255 | — | — | — |
| pele-rs (autistic-computer) | 2,731 | 0 | — | — | — |

All four timed engines completed the same 1,306 exports. On 522 repeated inputs in Node 24, Siren’s optional [Linux binding](docs/USAGE.md) took **42.8 ms**, Ondine 48.3 ms, standard Siren 80.0 ms and Pele 111.9 ms. Pele starts faster and ships a smaller browser module than standard Siren.

[Benchmarks and memory](docs/BENCHMARKS.md) · [Gallery](docs/PORTS.md#visual-review) · [Versions and methods](evaluation/ports/README.md)

## Ideas we borrowed

| From | What changed in Siren |
| --- | --- |
| Ondine | Ship only the diagram families a page needs. Return large SVGs without running layout twice. |
| Bezel | Skip markup processing for plain labels. |
| Pelers | Write coordinates directly into the SVG buffer. Offer a native Node binding. |
| Nimaki | Change one byte and check that the comparison catches it. |
| pele-go and pele_dart | Pin upstream, freeze the clock and replay edits through both engines. |
| [Agentic Mermaid’s Basalt branch](docs/BASALT.md) | Reuse a preview only when the source, options and font state allow it. |

[Porting with AI agents](Porting_lessons.md) · [Tracking Pele](docs/USAGE.md#track-pele) · [Dependencies and other ports](docs/PORTS.md) · [Pele license](LICENSE.pele)
