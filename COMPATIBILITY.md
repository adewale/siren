# What Siren supports

Siren implements the Mermaid text formats listed in the [README](README.md). [The 33 runnable examples](tests/families.json) and the [rendering contract](SPEC.md) are the starting points for compatibility. The native library owns layout, text measurement, validation and diagnostics. Source is the editable format.

## Comparisons

The [reference workspace](reference/) is a development dependency only for differential runs. Its separate lock pins Pele. Compare acceptance, family, accessibility, geometry, visible text, links and SVG separately. Preserve raw outputs and report normalized namespace changes independently. Investigate a disagreement with the language examples and a minimized test. Never copy a reference failure into product expectations automatically.

The [input corpora](tests/corpora/) include Mermaid documentation, Trident drawing cases, Mermaid 13 and additional upstream fixtures. They contain both valid and invalid inputs. Identical decisions on these samples do not establish identical parsing for every input. Browser text metrics can also change layout independently of acceptance.

The [native comparison](evaluation/README.md) pins Blood Mermaid v0.0.30. It evaluates all 522 examples, the overlapping families, a frozen common set and an additional balanced panel. Measure native performance on the same successful inputs. Timing and memory are reported even when Siren is behind.

## Historical material

The [0.0.2 source snapshot](https://github.com/adewale/siren/tree/8d352de134c65ef95a4d63594e98f416e9b2c3fc) preserves the previous dual-parser design, tests, build variants and API comparison. Use that checkout to reproduce older experiments in the documentation and historical evaluation scripts. The legacy JavaScript API, provider system, model-edit protocol and command aliases are retired. Attribution and licenses for derived code remain.
