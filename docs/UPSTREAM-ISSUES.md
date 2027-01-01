# Open issues reviewed for Siren

The review covered 36 open issues in [Pele](https://github.com/obsidianmd/pele/issues), four across the [compared ports](PORTS.md), and eleven in 28 additional repositories found while searching for ports. We checked open issues without requiring a bug label. The list is a snapshot of public repositories we could identify. The changes are in Siren only.

![Pele routes the web page connection through New item. Siren detours below it. Siren also fits a 494 px flowchart in a 342 px column.](issue-examples.svg)

[Rebuild this comparison](../evaluation/issue-examples.mjs) with `node evaluation/issue-examples.mjs` after `npm run web`. Both columns use the same input and scale.

## Pele

The width and height comparisons use the public APIs in Node without a canvas. Gantt themes are Siren palettes approximating the named themes. They do not replicate every Mermaid color. See the [layout properties](../src/diagrams/flow_issue_tests.blood), [architecture properties](../src/diagrams/architecture_tests.blood), [web API tests](../tests/web.mjs), [offline Chromium interactions](../tests/dom-zoom.mjs) and [text regressions](../src/text/label_tests.blood).

| Issue | Result in Siren |
| --- | --- |
| [#110](https://github.com/obsidianmd/pele/issues/110) | Try alternate orderings for tied siblings in small flowcharts. Keep a crossing-free route when one is found and restore the input edge IDs and order. This bounded search does not minimize every graph. |
| [#119](https://github.com/obsidianmd/pele/issues/119) | Trim excess space above multi-line loop captions in horizontal charts. The reported LR diagram fell from 558 to 357 px tall at the same width. |
| [#128](https://github.com/obsidianmd/pele/issues/128) | Route edges between members and their ancestors to the enclosing frame. Arrowheads remain visible on both forward and reversed links. |
| [#142](https://github.com/obsidianmd/pele/issues/142) | Retry oversized flowcharts with tighter spacing and narrower label and group title wrapping. The 342 px example fell from 494 to 314 px wide. At the same width limit, the two-box group title example fell from 486 to 317 px. |
| [#170](https://github.com/obsidianmd/pele/issues/170) | Credit existing port space when padding nested TB frames. The example fell from 556 to 456 px high with the same width. |
| [#138](https://github.com/obsidianmd/pele/issues/138) | Detour a straight connection between opposing ports around intervening services and their captions. The example’s page-to-API edge clears the unrelated label by 12 px. The storage edge stays straight. This covers aligned ports. Other routes can still cross obstacles. |
| [#167](https://github.com/obsidianmd/pele/issues/167) | Use the available Cynefin width, then uniformly scale the full viewBox if content sets a larger minimum. The reported 656 px chart fits 200 px, including after zoom and reset. |
| [#121](https://github.com/obsidianmd/pele/issues/121) | Fit mounted Gantt charts to the note’s content width on first draw and resize. An explicit `gantt.useWidth` takes priority. At 1,024 px the example now fills 1,024 px instead of 800. Named themes and validated color overrides apply to that chart only. |
| [#112](https://github.com/obsidianmd/pele/issues/112), [#154](https://github.com/obsidianmd/pele/issues/154) | Preserve padding and scroll extent on tall drawings. Use a compact toolbar on short drawings so revealing Reset does not trigger a scrollbar and reset the zoom. |
| [#130](https://github.com/obsidianmd/pele/issues/130), [#131](https://github.com/obsidianmd/pele/issues/131), [#132](https://github.com/obsidianmd/pele/issues/132) | Keep links clickable without dragging, move keyboard focus to an enabled control and keep Reset within reach during scrolling. A disposed handle cannot overwrite its replacement. |
| [#123](https://github.com/obsidianmd/pele/issues/123) | Draw `<s>`, `<strike>` and `<del>` as strikethrough text in rich labels, including across explicit line breaks. |
| [#124](https://github.com/obsidianmd/pele/issues/124) | Use 1.29 em per emoji cluster without a canvas, including joined emoji, flags and modifiers. This is a font estimate. In a browser Siren still measures the actual font. |
| [#145](https://github.com/obsidianmd/pele/issues/145) | Balance unspaced, single-style CJK labels and prefer punctuation boundaries. All four examples wrap at the suggested points in the browser check. This is a heuristic without dictionary segmentation. |
| [#141](https://github.com/obsidianmd/pele/issues/141) | Emit a local note anchor, `data-href` and an internal link record for `class S1 internal-link;`. Ignore lookalikes in quoted labels and notes. ER aliases can also contain spaces. A host resolves or creates notes. `links: false` removes navigation. |
| [#147](https://github.com/obsidianmd/pele/issues/147) | Keep `/` as a directory name in the parsed tree and SVG. Verified highlights, italic descriptions, ten sequence numbers and six treemap names and values on reconstructed examples. The report only includes screenshots. Siren keeps the theme’s muted annotation color. |
| [#157](https://github.com/obsidianmd/pele/issues/157) | Accept one optional `Source,Target,Value` CSV heading on Sankey diagrams. A header is an extension to the grammar. Header-only files, repeated headings and values without a finite numeric prefix still fail. |
| [#162](https://github.com/obsidianmd/pele/issues/162) | Use `config.pie.drawSmallSlices` to emit paths for positive shares below 1%, including donut rings. Keep the 1% cutoff for labels. Preserve endpoint precision for nearly full circles. A Chromium test checks that 900 and 0.001 produce two visible path bounds. |
| [#114](https://github.com/obsidianmd/pele/issues/114) | Optional [contrast stylesheet](contrast.md) selects label ink for Gantt, Git, timeline and sequence diagrams embedded as inline SVG. |
| [#164](https://github.com/obsidianmd/pele/issues/164) | Measure using a document canvas when available. Fall back to an offscreen canvas for workers and headless metrics if neither works. Covered with simulated font hosts and Chromium. Firefox on macOS was unavailable. |
| [#148](https://github.com/obsidianmd/pele/issues/148) | Node and Bun’s JavaScriptCore kept astral characters intact through the JS/WASM boundary. Added a regression test. The affected Apple WKWebView version was unavailable. |
| [#165](https://github.com/obsidianmd/pele/issues/165) | Siren emits no clickable `obsidian://` anchor or link metadata for the report. Tested a tap in Chromium. The Obsidian Android restart cannot be verified here. |

The other twelve Pele issues concern new features, the playground or project status. This pass leaves those proposals open.

| Issues | Request |
| --- | --- |
| [#178](https://github.com/obsidianmd/pele/issues/178), [#175](https://github.com/obsidianmd/pele/issues/175), [#153](https://github.com/obsidianmd/pele/issues/153), [#152](https://github.com/obsidianmd/pele/issues/152) | Foldable subgraphs, connector radius, animations and arbitrary CSS variables. |
| [#168](https://github.com/obsidianmd/pele/issues/168), [#166](https://github.com/obsidianmd/pele/issues/166), [#28](https://github.com/obsidianmd/pele/issues/28) | An `agentflow` alias, adjustable minimum sequence type sizes and movable XY legends. Use `agentflow-beta` in Siren. |
| [#113](https://github.com/obsidianmd/pele/issues/113), [#105](https://github.com/obsidianmd/pele/issues/105) | Dragging at fit scale, pan coordinates and gesture settings. |
| [#169](https://github.com/obsidianmd/pele/issues/169), [#7](https://github.com/obsidianmd/pele/issues/7), [#181](https://github.com/obsidianmd/pele/issues/181) | Playground export, documentation theme and project activity. |

For inline SVG, a host can use its own link and tree colors. For example, these rules give note links an underline and tree annotations a green tint on a light background.

```css
.pele a.internal-link text { fill: #6341a5; text-decoration: underline; }
.pele .pele-tree-description { fill: #226b3c; font-style: italic; }
```

## Other ports

| Issue tracker | Result |
| --- | --- |
| [Ondine #17](https://github.com/wevm/ondine/issues/17) | An overflowing LR flowchart can now turn above 640 px. At 800 px, the reported six-node chain goes from 893 to 141 px in Siren. `autoDirection: false` disables turning. An explicit `directionBreakpoint` constrains it. For built-ins, `fits` reports whether the resulting SVG fits a positive `maxWidth`. Indivisible labels can still exceed it. |
| [Ondine #16](https://github.com/wevm/ondine/issues/16) | Both the native CLI and `siren-compile` support `--no-responsive`, `--max-width` and `--direction-breakpoint` for print. Verified output dimensions and style in both CLIs. WeasyPrint itself was not tested. Font, theme and custom metrics flags remain requests. |
| [Ondine #20](https://github.com/wevm/ondine/issues/20), [pele-go #2](https://github.com/Broderick-Westrope/pele-go/issues/2) | Swift support and a request for performance data. See the [comparison](../README.md#benchmarks). |
| [pele_dart](https://github.com/tkinnis/pele_dart/issues), [pele-rs](https://github.com/autistic-computer/pele-rs/issues), [Siren](https://github.com/adewale/siren/issues) | No open issues found. |

The wider search included forks, bindings and wrappers. [nimaki](https://github.com/pietroppeter/nimaki/issues/140) had a CLI request, [pele.mbt](https://github.com/Omochice/pele.mbt/issues/12) a dependency dashboard and [pele-r](https://github.com/eli-daniels/pele-r/issues) nine API requests. No additional renderer bug reports surfaced.

<details>
<summary>Additional repositories checked</summary>

- [pietroppeter/nimaki](https://github.com/pietroppeter/nimaki/issues)
- [farhnkrnapratma/pelers](https://github.com/farhnkrnapratma/pelers/issues)
- [vini-fda/pele_typst](https://github.com/vini-fda/pele_typst/issues)
- [lazy-mutex/pelago](https://github.com/lazy-mutex/pelago/issues)
- [Omochice/pele.mbt](https://github.com/Omochice/pele.mbt/issues)
- [hougaard/AL-Mermaid](https://github.com/hougaard/AL-Mermaid/issues)
- [hexuria/pele-rs](https://github.com/hexuria/pele-rs/issues)
- [norman-abramovitz/pele-go](https://github.com/norman-abramovitz/pele-go/issues)
- [tmnd1991/nimaki](https://github.com/tmnd1991/nimaki/issues)
- [hui/nsh-pele](https://github.com/hui/nsh-pele/issues)
- [elvis972602/pele-go](https://github.com/elvis972602/pele-go/issues)
- [BiwaAnalytics/pelers](https://github.com/BiwaAnalytics/pelers/issues)
- [eli-daniels/pele-r](https://github.com/eli-daniels/pele-r/issues)
- [tenyi/fermaid](https://github.com/tenyi/fermaid/issues)
- [osmelmora/rune-pele](https://github.com/osmelmora/rune-pele/issues)
- [LuciusChen/pele.el](https://github.com/LuciusChen/pele.el/issues)
- [tfcace/tkmp](https://github.com/tfcace/tkmp/issues)
- [bobril/pele](https://github.com/bobril/pele/issues)
- [mohamedamrnady/typst-pelermaid](https://github.com/mohamedamrnady/typst-pelermaid/issues)
- [DivyanshGolyan/pele-zig](https://github.com/DivyanshGolyan/pele-zig/issues)
- [ava-silver/mmd](https://github.com/ava-silver/mmd/issues)
- [FelineStateMachine/pelediagram](https://github.com/FelineStateMachine/pelediagram/issues)
- [t128n/pele-x](https://github.com/t128n/pele-x/issues)
- [vijayksingh/pele-rs](https://github.com/vijayksingh/pele-rs/issues)
- [4o4E/pele](https://github.com/4o4E/pele/issues)
- [tnorbye/pele](https://github.com/tnorbye/pele/issues)
- [manojkarthick/seaglass](https://github.com/manojkarthick/seaglass/issues)
- [douglance/pele-rs](https://github.com/douglance/pele-rs/issues)

</details>

## Verification

The [expanded comparison](verification.md) now includes the additional Pele tests and a second set of generated edits. The following results record the first issue-fix review, before that expansion.

The [comparison](data/issue-fixes.json) covers the public JS API in Node and Chromium, parsed models in Node and independent Blood parsing via the CLI, raw WASM and WASI. Each row below counts inputs with a different SVG in one run of that interface. Width and height changes count once with their SVG. The same diagram can appear on several hosts.

| Corpus | Records | Public JS | Chromium | Parsed JS | CLI | Raw WASM | WASI |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Documentation | 522 | 2 | 0 | 2 | 2 | 2 | 2 |
| Trident DaveBench | 1,342 | 10 | 4 | 10 | 10 | 10 | 10 |
| Trident Drawing Correctness | 127 | 7 | 2 | 7 | 7 | 7 | 7 |
| Mermaid 13 | 3,799 | 66 | 48 | 66 | 66 | 66 | 66 |
| Generated edits | 6,000 | 53 | 0 | — | 53 | 53 | 53 |
| Options | 21 | 0 | 0 | — | — | — | — |

Across 64,782 comparisons, 43,961 SVGs were byte-identical and 20,130 rejections matched. The remaining 691 observations differed in layout or paint. All 31 suites agreed on acceptance. All public exports were present. No traps or invalid SVGs were recorded.

The 138 changed public JS records in Node represent 131 distinct source texts. They break down into 84 headless emoji measurements, 28 themed Gantt charts, 17 flowcharts with group links or nested borders, seven architecture routes and two strikethrough examples. Chromium uses actual font metrics, so it changes only the latter four groups. The two changed documentation examples are `mindmap-12` and `treeview-11`.

Two fixed-seed edits exposed a state parser regression while adding internal links. We had treated CSS class names as the source grammar. This rejected `:::|tMoving` and split `:::m"ovement` into extra tokens. The parser now consumes the entire class token before filtering its CSS spelling. Both inputs match Pele again. See the [reduced property](../src/diagrams/state_tests.blood).

- `npm run verify` uses the unmodified upstream renderer. Its nonzero exit and `incompatible` verdict include every deliberate change above.
- `npm run verify:fixes` runs the full regression comparison locally, then checks [per-suite fingerprints](../tests/issue-layouts.json). Each fingerprint includes changed IDs, source hashes, original and new SVG hashes and differing fields. The check rejects new or missing differences, changes to the reviewed output, missing exports, traps, invalid XML and acceptance changes. It leaves the strict report untouched. Use the same browser and fonts when comparing hashes.
- To review a new pin, inspect each changed row in `dist/runs/compatibility-*/` and rerun the issue reproductions. Remove patches that upstream has fixed, particularly in [the zoom adapter](../tools/browser-zoom.patch) and [public model generator](../tools/model-binding.mjs). Review the new differences before updating fingerprints.

In a separate replay of [2,125 additional inputs from Pele’s tests](data/benchmark-review.json), public JS disagreements fell from 146 to 137 and raw WASM disagreements from 158 to 149. Ten public results reached parity. Six were previously rejected architecture diagrams and four had missing styles or links. One more SVG differs because the architecture fix reroutes a line around a service. Of the 1,512 sources Pele rendered in this additional set, Siren then rejected 70 and changed 37 SVGs. The expanded suites now pin all 2,125. Two drawings still differ. The [geometry check](../tests/route-clearance.mjs) verifies the architecture detours and the [band check](../tests/bands.mjs) covers the later Sankey correction.

## Follow-up review

The [open issue inventory](data/open-issues.json) records titles and links for a new pass over 36 repositories, including Siren. The query included all open issues, without filtering on labels. The 36 Pele issues still match the list above. The 16 other issues include Ondine's width report, ten language or packaging requests across pele-r and Nimaki, two performance discussions, two more Ondine requests and a dependency dashboard. The added Swift performance discussion does not describe a new renderer defect. Reports tied to an unavailable platform remain unverified there.

[Trident PR 109](https://github.com/adewale/trident/pull/109) was open at 48e9604 with no discussion or review comments in the GitHub timeline at this check.
