# Independent Siren measurements

Use the [reference commands](../reference/README.md) and [native runner](README.md) to collect current results. These measurements cover selected inputs. Agreement with another renderer does not establish correctness.

## Rendering against Pele 1.13.0

Each host returned a drawing on the same 11,490 of 19,915 inputs as Pele. Both rejected the other 8,425. All Siren observations matched across Node, offline Chromium and the native CLI, including SVG digests and diagnostic details. The browser ran Pele with browser text measurement. Native and Node comparisons used Pele in Node.

| Inputs | Cases | Both rendered | Same SVG after prefix normalization, Node and CLI | Same after normalization, Chromium |
| --- | ---: | ---: | ---: | ---: |
| Documentation | 522 | 522 | 517 | 186 |
| Trident | 1,342 | 1,306 | 1,290 | 435 |
| Drawing | 127 | 126 | 117 | 40 |
| Mermaid 13 | 3,799 | 3,680 | 3,578 | 760 |
| Additional Pele | 2,125 | 1,512 | 1,506 | 782 |
| Seeded edits, first half | 6,000 | 2,164 | 2,108 | 678 |
| Seeded edits, second half | 6,000 | 2,180 | 2,105 | 748 |
| Total | 19,915 | 11,490 | 11,221 | 3,629 |

* Raw SVG bytes matched on zero accepted examples. The generated styling prefix changed. In the documentation set, the five remaining differences in Node were the two info labels, the mindmap and treeview emoji layouts and one Sankey drawing.
* Family, Mermaid type, links and accessibility observations agreed on jointly rendered inputs. Ordered text runs differed on 28 inputs in Node, 27 in native and 44 in Chromium. Native transports malformed UTF-16 as well-formed UTF-8. A text run difference can be a layout change.
* All rejection messages differed. For 430 cases Pele reported a semantic error and Siren reported syntax. Another 43 changed from unsupported diagram to syntax. Neither matching acceptance nor matching XML implies equivalent error recovery, layout or meaning.
* Separate from this table, two reserved sequence names per host and 18 option cases per JavaScript host had the same acceptance decisions. The actual Mermaid 13.0.0 browser parser agreed with the Node candidate on 19 sequence names, including rejection of `Actor`, `pAr`, `end` and `EnD` and acceptance of `ActorA`, `Partner` and `actor2`.

The complete panel was run separately on the final Linux CLI and the same JavaScript bytes in Node and offline Chromium. Each trace was checked against its input order and hashes. The combined check compared IDs, options and Siren outcomes across all hosts. One seeded edit, `treeview-11-3a512e319799-9997`, split a UTF-16 surrogate pair. Native input had the U+FFFD replacement at that position. Both WASM hosts made the same conversion when encoding the input. The Siren outcomes were identical.

The full runs covered 19,935 comparisons each in Node and Chromium and 19,917 in the CLI, including the additional controls. A separate combined run repeated the documentation, reserved-name and option cases. All 1,608 comparisons agreed on acceptance.

## Native Blood comparison

On the 522 documentation examples Siren generated 522 valid SVGs. Blood v0.0.30 `pkg/mermaid` generated 149, classified 308 as unsupported and rejected 65 for syntax. Both rendered 25/25 on the five-family balanced panel and rejected five malformed controls. The documentation set came from Pele, which favors the syntax and families Siren supports.

The same workers ran the fixed and balanced panels again after the larger builds completed. Their binary hashes and independent SVG digests matched the first run. Times below are whole-panel medians in milliseconds. The paired ratio uses matched rounds, so it can differ from dividing the two columns directly.

| Panel | Siren | Blood Mermaid | Paired ratio | Siren faster rounds out of 8 | Same-engine ratio |
| --- | ---: | ---: | ---: | ---: | ---: |
| Fixed 149 | 6.352 | 4.139 | 1.58 | 0 | 1.02 |
| Balanced 25 | 0.439 | 0.319 | 1.43 | 0 | 1.20 |

| Fixed 149 | Siren | Blood Mermaid |
| --- | ---: | ---: |
| Stripped worker bytes | 4,089,968 | 991,616 |
| Total SVG bytes | 423,136 | 853,466 |
| Median peak RSS, KiB | 4,604 | 1,756 |
| First example with process launch, median ms | 3.25 | 3.68 |

Siren covered more documentation and emitted fewer SVG bytes. It used more memory and took longer on both shared panels. The five-case family probes favored Siren for pie and sequence, the peer for class and flowchart, and split the state rounds evenly. Treat these as leads for profiling. Some batches are below a tenth of a millisecond. The shared machine was still running tests. Under heavier compiler contention the same 149 inputs took 36.63 and 24.81 ms. Rerun on an idle machine before making performance claims.

## Run identifiers

The environment was Linux 6.18.64 x86-64 on AMD EPYC 9V74, Blood 0.0.30 (#b47e811c), Clang 19.1.7, GCC 14.2, GNU strip 2.44, Python 3.12.14, Node 24.19.0 and Chromium 154.0.8037.57. The reference clock was 1768478400000 ms UTC and the edit seed was 424242.

| Input | SHA-256 |
| --- | --- |
| Native staged Siren library sources | `55199cebe1c13df199df327217c712a2b15f1952a60d0b11af5877871db69c79` |
| Node and Chromium ESM | `ce64f008b4f2c7eadb7580a94a0afec30449bf5f25ff499f8a9f6b48cbe30771` |
| Linux CLI | `8fd2c9dfef4af3a2444f778a96eccb6fccb8f596fc8a008aefadd4020fd5ab5b` |
| npm tarball | `b2caa01ec7dee259d2b7f8d928a2e370f49a8ac20ffbae41cac3ac3f241d287c` |
