# Siren and Blood’s Mermaid package

[Siren](../README.md) and [Blood Mermaid v0.0.30](https://github.com/anomalyco/blood/tree/v0.0.30/pkg/mermaid) are independent Blood implementations. Siren targets Pele’s 33 families, browser integration and editable public models. Blood Mermaid has a smaller native worker and a multi-family scene interface. Both offer a capability-free Blood dependency. Siren’s new [geometry, schematic and terminal modes](USAGE.md#native-flowchart-tools) start with flowcharts. Neither renderer needs the other at runtime.

## Same source

```text
flowchart LR
  A[Design] --> B[Review] --> C[Ship]
```

| Siren | pkg/mermaid |
| --- | --- |
| ![Siren SVG](../evaluation/mermaid/siren.svg) | ![Blood Mermaid light SVG](../evaluation/mermaid/mermaid.svg) |

The light theme in pkg/mermaid encodes colors on individual elements. Siren emits Pele’s CSS variables and classes so a host can retheme a drawing. The Blood package also produced this Unicode rendering directly.

```text
┌─────────┐     ┌─────────┐     ┌───────┐
│ Design  ├────▶│ Review  ├────▶│ Ship  │
└─────────┘     └─────────┘     └───────┘
```

Siren’s native `--text` shows the connections directly. `--ascii` uses ASCII connectors and substitutes non-ASCII clusters. The source is unchanged.

```text
[Design] ──▶ [Review]
[Review] ──▶ [Ship]
```

### Approval loop and cache exchange

Both engines received the same [approval loop](examples/review.mmd) and [cache exchange](examples/cache.mmd). These are the native renderers’ own SVGs. The illustrations are outside the measured set.

| Siren | pkg/mermaid |
| --- | --- |
| ![Siren approval loop](../evaluation/mermaid/siren-review.svg) | ![Blood Mermaid approval loop](../evaluation/mermaid/mermaid-review.svg) |
| ![Siren cache exchange](../evaluation/mermaid/siren-cache.svg) | ![Blood Mermaid cache exchange](../evaluation/mermaid/mermaid-cache.svg) |

Siren uses larger labels and curves the return from Revise to Approved. The Blood package draws heavier arrowheads, uses smaller labels and cuts the stroke around Yes and No. In the sequence diagram, Siren’s solid lifelines stand apart from the dashed replies. The Blood package uses blue participant borders and a finer dash for the lifelines. These are default styles, so a host theme or font change could alter the comparison.

## What rendered

We built both with Blood 0.0.30 on x86-64 Linux. [The probe](../evaluation/mermaid.py) sent identical, unmodified UTF-8 inputs from [Pele 1.13.0](../upstream.lock) to Siren’s native renderer at [cdfb11e](https://github.com/adewale/siren/tree/cdfb11e) and the tagged package’s `render_svg(src, Style.light())`. An SVG had to parse as XML and have an SVG root, finite positive dimensions and a valid view box. These checks say nothing about missing labels, layout quality, pixel equality or compatible errors.

| Pele documentation family | Examples | Siren SVG | pkg/mermaid SVG | Syntax | Unsupported |
| --- | ---: | ---: | ---: | ---: | ---: |
| Flowchart | 114 | 114 | 59 | 55 | 0 |
| Sequence | 38 | 38 | 36 | 2 | 0 |
| Class | 38 | 38 | 31 | 7 | 0 |
| State | 22 | 22 | 21 | 1 | 0 |
| Pie | 2 | 2 | 2 | 0 | 0 |
| **Five documented families** | **214** | **214** | **149** | **65** | **0** |
| Other 28 families | 308 | 308 | 0 | 0 | 308 |
| **All families** | **522** | **522** | **149** | **65** | **308** |

The [individual results](data/performance/seven/blood-peer.json) distinguish unsupported families from syntax coverage. Of 55 rejected flowcharts, 53 contain `@{` attribute blocks. The remaining two use `A e1@--> B`. Every flowchart without either form rendered. For example, the package advertises classic bracket shapes and accepts `A[Design]`. It rejects example 22 with `A@{ shape: rect, label: "This is a process" }`. Counting shapes alone would miss the difference. Class examples include names in backticks and lollipop interfaces. No input here hit a declared resource limit. The sample reflects Pele’s documentation, with many modern flowchart examples.

## Matched native measurements

<!-- blood-times -->
| Native worker | 149 SVGs, ms | Peak MiB | Binary KiB | gzip KiB | SVG bytes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Siren | 5.69 | 3.53 | 3995.6 | 1947.0 | 417,301 |
| pkg/mermaid | 3.15 | 1.74 | 967.6 | 492.9 | 853,466 |
<!-- /blood-times -->

Both native workers consumed the same 149 shared examples. Each worker had to reproduce its own full SVG bytes before timing. The [driver](../evaluation/mermaid-speed.py) uses the same input decoding, clock, three warm-ups and seven timed passes in each of eight fresh processes, alternating engine order within pairs. Time covers rendering to strings and summing byte counts. RSS includes process startup. Size includes a stripped SVG-only worker and excludes the compiler. Different scene contents, text measurement and styling mean the work differs even when the source is identical. These numbers cannot predict performance across the other 373 inputs.

Blood Mermaid ran 1.81 times as fast on the shared batch and used about half the peak memory. It emitted more than twice as many SVG bytes. The [paired samples](data/performance/seven/blood-timing.json) measure different native SVG policies. Neither JavaScript validation nor WebAssembly startup contributes to the difference. The [first comparison](PERFORMANCE-16bd565.md#archived-readme-and-native-peer-tables) used the same paired inputs and 16bd565.

## What to adopt

| Lesson | What changed | Remaining boundary |
| --- | --- | --- |
| [Select a positioned graph](https://github.com/anomalyco/blood/blob/v0.0.30/pkg/mermaid/layout.blood#L149-L170) | [Fit before painting](../src/diagrams/flow_fit.blood) for eligible flowcharts. Capture measurements, shape bounds and marker reach together. | Inline callbacks, collapsed groups and legacy fallbacks keep their eager order. [Browser controls](../tests/flow-callbacks.mjs) compare callback arguments, errors and retries. An unconstrained drawing has no width retries to save. |
| [Reserve writer capacity](https://github.com/anomalyco/blood/blob/v0.0.30/pkg/mermaid/svg.blood#L1-L35) | [Stream sequence layers and shared groups](../evaluation/output-allocations/README.md) into growable buffers. The three writer patches cut 522-example heap allocations by 7.8% and sequence allocations by 64.9%. | These are cumulative isolated counts. Measure elapsed time and peak RSS independently. |
| [Shared budgets](https://github.com/anomalyco/blood/blob/v0.0.30/pkg/mermaid/route/detour.blood) | [Charge cumulative work](../src/limits.blood) across nested groups, obstacles, rank expansion and retries. [Test the model](../verification/RenderWork.md) with deliberately reset counters. | Eight layout families are instrumented. An exhausted checked call fails atomically. Keep Pele’s public defaults. |
| [Structured errors](https://github.com/anomalyco/blood/blob/v0.0.30/pkg/mermaid/types.blood#L285-L326) | [Checked rendering](USAGE.md#checked-rendering) reports the operation, resource, bound and source location through Blood and the native CLI. | Some legacy parser guards still look like syntax errors. Layout has a header location, not a token cursor. |
| [Share measured geometry](https://github.com/anomalyco/blood/blob/v0.0.30/pkg/mermaid/mermaid.blood) | [Project the SVG layout](../src/scene/scene.blood) into typed nodes, clipped commands, marker vectors and visible captions without reparsing SVG. | Normal SVG requests do not retain a second public scene. The extra projection supports compound flowchart layouts. |
| [Bounded text](https://github.com/anomalyco/blood/blob/v0.0.30/pkg/mermaid/text.blood) | [Clip on whole graphemes](../src/scene/text.blood), limit rows and columns, replace controls. | Connectivity view only. No original wrapping, spacing or colors. |
| [Static output](https://github.com/anomalyco/blood/blob/v0.0.30/pkg/mermaid/README.md#non-goals) | [Separate allowlist painter](../src/scene/static.blood) with literal colors and escaped text, checked against [all 114 flowcharts](../tests/scene.mjs). | Simplified boxes, no links, CSS or external assets. The ordinary SVG profile remains available. |

The [generated Blood library](../tools/pure.mjs) isolates the CLI, WASI entry and exported buffers from the rendering sources. Both dependency and [consumer](../tests/pure.blood.in) declare `caps: []`. The new API has no extra runtime dependency.

## Repeat locally

Use a full Siren checkout, the pinned Pele source, Blood 0.0.30, Clang, Python 3.12 and Linux. Set `PELE` to the local checkout path. The scripts read sources from pinned Git objects and build in temporary directories. Run the timed command on a quiet host.

```sh
git clone --depth 1 --branch v0.0.30 https://github.com/anomalyco/blood.git /tmp/blood-30
npm run test:mermaid -- --blood-src /tmp/blood-30
cc -O2 evaluation/ports/resources/peak.c -o /tmp/peak
python3 evaluation/mermaid-speed.py --blood-src /tmp/blood-30 --results dist/blood-peer/results.json --peak /tmp/peak --out /tmp/timing.json
```
