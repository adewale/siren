# Why the compatibility check passed incomplete diagrams

I used development progress as the completion criterion. I made strict comparison optional so a partial port could stay green while more families were implemented. The same command was then used for verification. The independent SVG comparisons existed, but their results did not control the verdict. Better fixtures alone would not have fixed this.

## Trace

1. [0cf09b4](https://github.com/adewale/siren/commit/0cf09b4) let each observed result choose its own minimum requirement. For an unmatched drawing, `r[expected[r.id]]` evaluated to the output hash, a truthy string. Only `STRICT=1` enforced every exact match. [2a4a7d1](https://github.com/adewale/siren/commit/2a4a7d1) improved isolation and required valid XML throughout. It retained the same decision for mismatches. `RECORD=1` could overwrite an exact expectation before comparing against it.
2. [0294269](https://github.com/adewale/siren/commit/0294269) exercised edits, accepted any typed rejection and checked the next render. A wrong result followed by successful recovery passed. Native and browser agreement also shared the same Blood implementation. Neither checked the oracle on those edits.
3. [fd4c8b2](https://github.com/adewale/siren/commit/fd4c8b2) measured external SVG differences, but only acceptance and types failed the job. It allowed all 411 unequal Trident renders. [3bb9be4](https://github.com/adewale/siren/commit/3bb9be4) checked dependencies, status and the presence of evidence files. Its terminal task was the report. It could finish with compatibility still open.
4. [7b1ffa7](https://github.com/adewale/siren/commit/7b1ffa7) therefore had 377 exact requirements and 145 cases requiring only valid output and classification. Wide family coverage hid the depth missing in individual grammars, routing, configuration and error paths.

## Controlled reproduction

I checked out 7b1ffa7 separately and wrapped the unchanged CLI. For `state-0-fc35188de9f9` only, the wrapper passed detection through and replaced the SVG body with nothing, preserving the opening element, namespace, dimensions and closing tag. The old default command exited 0 with 522 detected, 522 rendered, 377 exact and zero failures. The new regression check exited 1 naming that case. The strict check rejects even the undamaged historical output. The small deterministic [negative controls](../tests/contract.test.mjs) exercise a blank drawing, incorrect fields, wrong errors, lost exact matches, missing observations and invalid baseline entries.

Replaying that build with the expanded contract found 352 acceptance disagreements on 3,799 Mermaid 13 cases, an invalid SVG with duplicate style attributes on a swimlane rectangle, and 964 acceptance disagreements on 6,000 seeded edits. These were invisible to the old decision. Separate validation of the XML caught the duplicate attributes independently of byte equality.

## What changed

* Both `npm test` and `npm run verify` run the strict comparison. The dependency graph ends in PARITY. Marking it done requires fresh verification. The development command `npm run regression` explicitly reports incompatibility and cannot certify a release.
* The native check protects each incomplete drawing with its reviewed hash. The promotion command can only promote exact matches. It cannot silently replace changed incomplete drawings. Review any such changes individually against the oracle and the previous output before updating hashes. Neither old environment switch changes the decision.
* The JavaScript checks compare acceptance, both type names, dimensions, ordered links, SVG, detection, support, rejection code, location, snippet and message. Rejections never enter the exact-render count. Missing exports independently block the gate. This inventory alone cannot establish API behavior. Separate model, plugin and DOM tests exercise the calls behind the names.
* The [new external fixtures](../tests/corpora/) are pinned inputs. Pele 1.13.0 remains the reference even when Mermaid accepts a source. The [property suite](../tests/edits.mjs) awaits fast-check, checks every generated edit against both implementations, tests recovery and shrinks a disagreement. Every run emits identifiers and deltas under dist. Results include duplicate example counts so repeated upstream text is visible.

Even perfect scores on these finite inputs would establish only the tested contract. Reviewing uncovered grammar branches, options, host behavior and error paths remains part of the release decision.


## The browser gap

The original visual harness called both packages in Node and rasterized the resulting SVG strings inside Chromium. That tests how the browser paints a given drawing. It cannot catch differences in how a browser creates the drawing. In a live browser Pele uses a canvas for text measurement. Siren originally used its headless advances everywhere. A 522/522 Node comparison concealed 333 different SVGs when the real browser packages were called.

The browser build now imports one text-width function. It handles font readiness and supports italic and monospace advances. Native and WASI use the table. Verification independently runs both ESM entry points in separate offline Chromium pages on the documentation, DaveBench, reviewed drawing and Mermaid 13 inputs. The visual harness also rasterizes both sides independently when the bytes agree. The [font audit](../verification/FontCache.md) covers invalidation and exception recovery.

## A second false positive at the language boundary

The public module bundles Pele's pinned model grammar to support the same objects, source spans and diagnostics. A rejected document can stop there before the Blood parser runs. Even [29,412 matches in the first 16 public suites](https://github.com/adewale/siren/tree/ef112364275b861a05efe071b7796ba96843bd1c) could therefore hide a standalone parser accepting invalid input. Calling the raw factory and CLI independently reproduced that problem. For example, a malformed ER row could terminate a table at a quoted brace. A sequence alias could absorb the following message. A date or schedule setting outside its section could change a valid drawing.

[Fifteen additional suites](../tests/standalone.mjs) now bypass the JavaScript model parser entirely. They compare the CLI, WASI stream and WebAssembly factory separately with Pele on all four corpora and the same generated edits. The native adapter requires an explicit render failure with empty stdout. The stream host checks the expected exit status, empty stdout on rejection and fresh instance state against Pele at the same epoch. A trap, timeout or generic nonzero exit cannot count as a matching rejection. The JS checks retain their stricter diagnostic contract. Added [flowchart boundary probes](../tests/flow-syntax.mjs) and [sequence lifetime controls](../tests/properties.mjs) cover inputs beyond the pinned edits. The updated [lifecycle model](../verification/Sequence.md) distinguishes validation of the most recent declaration from drawing each affected actor.

The test harness itself also needed correction. Some mutated links with invalid textual ports are inert. A brace in a would-be scheme can produce a relative path. The [SVG check](../tests/runner.mjs) now distinguishes these narrowly defined anchor cases using the URL parser and origin. It still checks link isolation, disallows relative images, credentials and active schemes, and has [independent controls](../tests/contract.test.mjs). A passing comparison is no substitute for application-specific URL filtering.

Trident added an independent check on our measurements. Its fidelity adapter needed to preserve the public GitGraph model's Map entries. Comparing only the enumerable properties of a Map erases its contents. The adapter review is tied to both a source revision and a package digest. Compare failure messages separately from their execution stacks, and report skipped, unsupported and unassessed cases explicitly. Equal output can reproduce a shared defect, including overlapping text.
