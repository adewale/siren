# Siren and Blood’s Mermaid package

Both draw Mermaid diagrams in Blood. Choose [Siren](../README.md) for Pele syntax and API compatibility, editable public models, browser integration or broad diagram coverage. Choose [pkg/mermaid at v0.0.30](https://github.com/anomalyco/blood/tree/v0.0.30/pkg/mermaid) for a capability-free Blood library, terminal output, static drawings or a backend that needs geometry. It is an independent implementation bundled in the Blood source tree. Siren does not depend on it.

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

### Approval loop and cache exchange

Both engines received the same [approval loop](examples/review.mmd) and [cache exchange](examples/cache.mmd). These are the native renderers’ own SVGs. The illustrations are outside the measured set.

| Siren | pkg/mermaid |
| --- | --- |
| ![Siren approval loop](../evaluation/mermaid/siren-review.svg) | ![Blood Mermaid approval loop](../evaluation/mermaid/mermaid-review.svg) |
| ![Siren cache exchange](../evaluation/mermaid/siren-cache.svg) | ![Blood Mermaid cache exchange](../evaluation/mermaid/mermaid-cache.svg) |

Siren uses larger labels and curves the return from Revise to Approved. The Blood package draws heavier arrowheads, uses smaller labels and cuts the stroke around Yes and No. In the sequence diagram, Siren’s solid lifelines stand apart from the dashed replies. The Blood package uses blue participant borders and a finer dash for the lifelines. These are default styles, so a host theme or font change could alter the comparison.

## What rendered

We built both with Blood 0.0.30 on x86-64 Linux. [The probe](../evaluation/mermaid.py) sent identical, unmodified UTF-8 inputs from [Pele 1.13.0](../upstream.lock) to Siren’s native renderer at [16bd565](https://github.com/adewale/siren/tree/16bd565) and the tagged package’s `render_svg(src, Style.light())`. An SVG had to parse as XML and have an SVG root, finite positive dimensions and a valid view box. These checks say nothing about missing labels, layout quality, pixel equality or compatible errors.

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

The [individual results](../evaluation/mermaid/results.json) distinguish unsupported families from syntax coverage. Of 55 rejected flowcharts, 53 contain `@{` attribute blocks. The remaining two use `A e1@--> B`. Every flowchart without either form rendered. For example, the package advertises classic bracket shapes and accepts `A[Design]`. It rejects example 22 with `A@{ shape: rect, label: "This is a process" }`. Counting shapes alone would miss the difference. Class examples include names in backticks and lollipop interfaces. No input here hit a declared resource limit. The sample reflects Pele’s documentation, with many modern flowchart examples.

## Matched native measurements

<!-- blood-times -->
| Native worker | 149 SVGs, ms | Peak MiB | Binary KiB | gzip KiB | SVG bytes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Siren | 6.07 | 3.60 | 4018.7 | 1955.8 | 417,301 |
| pkg/mermaid | 3.35 | 1.74 | 967.6 | 492.9 | 853,466 |
<!-- /blood-times -->

Both native workers consumed the same 149 shared examples. Each worker had to reproduce its own full SVG bytes before timing. The [driver](../evaluation/mermaid-speed.py) uses the same input decoding, clock, three warm-ups and seven timed passes in each of eight fresh processes, alternating engine order within pairs. Time covers rendering to strings and summing byte counts. RSS includes process startup. Size includes a stripped SVG-only worker and excludes the compiler. Different scene contents, text measurement and styling mean the work differs even when the source is identical. These numbers cannot predict performance across the other 373 inputs.

The [eight paired samples](../evaluation/mermaid/timing.json) put the packages in separate ranges. Blood’s package took 2.95–4.09 ms versus Siren’s 5.29–6.74 ms. It used about half the peak memory and emitted twice the SVG bytes. The amount of markup alone cannot explain the gap. Both workers were native, so JavaScript validation and WebAssembly startup played no role.

The strongest next experiment is in the [SVG writer](https://github.com/anomalyco/blood/blob/v0.0.30/pkg/mermaid/svg.blood#L1-L35). [Siren](../src/svg/builder.blood) already appends rounded coordinates directly and reserves space for a complete root. The Blood package goes further inside individual elements. It estimates capacity from scene counts, writes short fragments into reserved space, remembers the last encoded color and transfers the output buffer into a string. A good first target is [sequence layer emission](../src/diagrams/sequence_render.blood#L196-L198), where we build interpolated strings containing whole layers. Try appending those fragments to one reserved destination before replacing the underlying writer. Check every spare buffer bound, as an underestimate can trap. Use exact SVG bytes as the guard, including escaping and numeric rounding. Keep Siren’s precision and font metrics. The package uses 32-bit coordinates and [display cells for text](https://github.com/anomalyco/blood/blob/v0.0.30/pkg/mermaid/measure.blood#L4-L12), which would change many Pele layouts. Only controlled substitutions can assign the speedup to any particular technique.

We also [tested selecting a width before painting](../evaluation/flow-width/README.md). At 304 px, the trial generated 6,922 bytes of complete SVG instead of 9,293. It saved one discarded drawing and returned exactly the same SVG. At 960 px it saved nothing. Native measurement traces agreed at all four widths. The experiment stays separate from the shipped renderer pending browser callback, payload and timing checks.

## What to adopt

| Idea | Application in Siren | Constraint |
| --- | --- | --- |
| [Typed placed graphs](https://github.com/anomalyco/blood/blob/v0.0.30/pkg/mermaid/layout.blood#L149-L170) | Compare dimensions before painting an unsuccessful width or orientation trial. Reuse measurements that have the same font and wrap. | [Siren’s fit order](../src/diagrams/flow_render.blood) and fallbacks are observable. Preserve custom measurement calls and tie behavior. Default unconstrained renders do not retry. |
| [One budget for nested layout](https://github.com/anomalyco/blood/blob/v0.0.30/pkg/mermaid/layout.blood#L318-L357) and [charged obstacle probes](https://github.com/anomalyco/blood/blob/v0.0.30/pkg/mermaid/route/detour.blood) | Pass one remaining-work counter through nested layouts, charge before allocation, retain the last complete legal route on exhaustion. Add generated tests where every child passes its own bound but their sum is too large. | Siren already bounds [individual expansions](../src/layout/layer_graph.blood). Keep Pele’s public limits. Blood’s default 1,500 edges and hard ceiling of 4,000 would reject cases within Pele’s 5,000 default. |
| [Structured limit errors](https://github.com/anomalyco/blood/blob/v0.0.30/pkg/mermaid/types.blood#L285-L326) | Carry the resource, bound, line and column to the host. Separate an incomplete preview, an unsupported family and an exhausted budget. | Some internal Siren sequence limits currently collapse into a generic render failure. Check legacy diagnostics before changing the public code. |
| [Scene and TextMeasure](https://github.com/anomalyco/blood/blob/v0.0.30/pkg/mermaid/mermaid.blood) | Share one measured scene across SVG, accessibility inspection and optional terminal output. Use the scene to test edge clearance independently of SVG serialization. | Start with a single family. Forcing a full scene on every render can increase retained memory. Keep an independent observer of the final SVG. |
| [Bounded text](https://github.com/anomalyco/blood/blob/v0.0.30/pkg/mermaid/text.blood) | Terminal preview for agents with grapheme-aware clipping, explicit cell bounds and an ASCII mode. The pie renderer uses bars, so the text remains legible. | A separate parser could silently lose features. A preview should identify its limitations and preserve the source. |
| [Static SVG policy](https://github.com/anomalyco/blood/blob/v0.0.30/pkg/mermaid/README.md#non-goals) | Offer an explicit output profile for hosts that forbid CSS, links and external assets. Test emitted elements and attributes. | Siren’s `--no-links --no-images` controls cover narrower features. Removing inline CSS, markers or all URL references by default would break Pele styling. |

The package’s [manifest](https://github.com/anomalyco/blood/blob/v0.0.30/pkg/mermaid/package.blood) depends on Blood’s color and XML packages and declares no capabilities. Its public `may_draw` is a streaming hint. Even empty input can return true. It cannot replace parsing or validation. A useful architectural split for Siren would keep the pure renderer separate from its native and WASM exports. The npm package has zero runtime dependencies and includes the generated Pele model grammar.

## Repeat locally

Use a full Siren checkout, the pinned Pele source, Blood 0.0.30, Clang, Python 3.12 and Linux. Set `PELE` to the local checkout path. The scripts read sources from pinned Git objects and build in temporary directories. Run the timed command on a quiet host.

```sh
git clone --depth 1 --branch v0.0.30 https://github.com/anomalyco/blood.git /tmp/blood-30
python3 evaluation/mermaid.py --blood-src /tmp/blood-30 --out /tmp/rendered
cc -O2 evaluation/ports/resources/peak.c -o /tmp/peak
python3 evaluation/mermaid-speed.py --blood-src /tmp/blood-30 --peak /tmp/peak --out /tmp/timing.json
```
