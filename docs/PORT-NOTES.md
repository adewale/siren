# Lessons from five more Pele ports

These are source reviews. We did not run these ports in the [cross-port comparison](PORTS.md). The links pin the code reviewed. Coverage claims belong to each project.

## Reduce temporary strings first

[Pelers](https://github.com/farhnkrnapratma/pelers/blob/db628846f798c4c71b328621cc2a5ba03f500848/docs/05-differences-from-pele.md#L1-L7) targets Pele 1.13.0 and reports 33 diagram types with documented naming and output differences. Its [SVG writer](https://github.com/farhnkrnapratma/pelers/blob/db628846f798c4c71b328621cc2a5ba03f500848/src/svg/builder.rs#L45-L60) borrows unchanged text and [formats common numbers](https://github.com/farhnkrnapratma/pelers/blob/db628846f798c4c71b328621cc2a5ba03f500848/src/svg/builder.rs#L67-L142) in a fixed buffer. Siren’s [escape function](../src/svg/builder.blood) already scans for plain text but copies it. Try appending text and coordinates directly to the destination in [flowchart paths](../src/diagrams/flow_route.blood). Check exact SVG bytes, including negative rounding ties, then compare peak memory and render time separately in native Blood and WebAssembly.

## Check the comparison itself

* **Nimaki** [pins](https://github.com/pietroppeter/nimaki/blob/0b210ad9d906fe0e39ac98a0926746001d63f952/reference/PIN#L1-L9) the same Pele commit as [Siren](../upstream.lock). Its [self-test](https://github.com/pietroppeter/nimaki/blob/0b210ad9d906fe0e39ac98a0926746001d63f952/tools/difftest.nim#L1-L13) compares Pele with itself, then changes one byte. Our [contract tests](../tests/contract.test.mjs) now run this control through report generation. One changed byte in a valid label must produce exactly one mismatch, identify the right case and fail strict verification.
* **MoonBit** [pins the same commit](https://github.com/Omochice/pele.mbt/blob/bb5d0d3a5fc9daa472a274753d7b32ec39311c20/flake.lock#L116-L131). Its [stress runner](https://github.com/Omochice/pele.mbt/blob/bb5d0d3a5fc9daa472a274753d7b32ec39311c20/scripts/check-stress.mjs#L1-L18) rebuilds inputs from upstream tests and checks the plugin under Typst’s call-depth limit. Replay deep inputs in Siren’s actual browser and WASI builds. Record traps separately from expected limit errors and render a small diagram afterward to check recovery.

## Keep export choices separate

* **Hexuria’s pele-rs** [pins Pele at 36e584d](https://github.com/hexuria/pele-rs/blob/9af923e41c031b8c7644940685afc201df4f340f/NOTICE#L1-L8). Its [tests](https://github.com/hexuria/pele-rs/blob/9af923e41c031b8c7644940685afc201df4f340f/tests/golden.rs#L53-L85) compare SVG, dimensions and links, then read the SVG into a scene and require identical bytes on serialization. Use that round trip as a control before adding an editable scene format.
* **Pelago** [reports 33 diagram types](https://github.com/lazy-mutex/pelago/blob/12676af43b6e9cd5046f5af0403a3666329eb001/README.md#L3-L8). Its [tests](https://github.com/lazy-mutex/pelago/blob/12676af43b6e9cd5046f5af0403a3666329eb001/tests/all_diagrams_corpus.rs#L167-L182) reject unresolved CSS variables and `color-mix()` in static output. If Siren adds a print export, resolve colors only on request and keep the default themeable SVG byte-identical.
