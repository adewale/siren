# Additional compatibility inputs

These are UTF-8 sources, without expected output. The reference is always the pinned version of Pele. A diagram that Mermaid supports can still be outside Pele’s language. The tests compare the decision and error details in that case.

* [Trident’s extractor at a75ffc76](https://github.com/adewale/trident/blob/a75ffc76/unified/davebench-inputs.ts) reads [Mermaid documentation at 370c4af](https://github.com/mermaid-js/mermaid/tree/370c4af57f43cb0bda05f4a9fe2d99c912ba16dd). The identifiers retain file and line. See LICENSE.mermaid.
* [Trident Drawing Correctness at a75ffc76](https://github.com/adewale/trident/blob/a75ffc76/fidelity/drawing/corpus.ts) contributes the 127 reviewed cases, including regressions. See LICENSE.trident. The local comparison checks the full Pele contract on these inputs. Run Trident separately for its independent expectations about visible labels, layout and topology.
* [Mermaid 13.0.0](https://github.com/mermaid-js/mermaid/tree/4a8460282dc6802e8c818d04d4be116b79d7d48a/e2e/diagrams) contributes every .mmd file under e2e/diagrams. See LICENSE.mermaid13. Input is treated as text. No browser navigates to a fixture URL.
* These three sets preserve repeated examples so results remain comparable with the upstream suites. Check lock.json for totals, unique counts and digests. Do not add totals together to count distinct language features.

To reproduce, use Bun with the two checkouts for Trident, then Node with the separate Mermaid 13 checkout.

```sh
bun tools/trident.mjs /path/to/trident /path/to/mermaid-docs
node tools/freeze-inputs.mjs /path/to/mermaid-13
git diff -- tests/corpora
```

## Pele render tests

[The pinned Pele checkout](../../upstream.lock) contributes 2,125 more distinct sources under [Pele’s license](../../LICENSE.pele). These are the original review inputs. The extractor reads 34 corpus selectors across 33 families and direct static render arguments in 44 test files. It skips direct calls in the security and inert tests. It keeps literal text, including invalid examples. It takes the union of the two collections and removes 524 texts already in the six earlier input groups. Stable IDs use the first twelve hex digits of the source SHA-256. This is a source corpus. It does not reproduce call options, assertions or all computed inputs from those tests.

Run a full comparison first, then use Node 24 and TypeScript 5.9.3 to check the extraction. This checks the original input order and bytes independently of the outcome of any render.

    TS_PATH=/path/to/typescript/lib/typescript.js node tools/check-upstream-inputs.mjs

Run the public source comparison alone with `npm run examples -- upstream`. The full matrix adds parsed models, Chromium, native, WASI and the raw WASM factory.
