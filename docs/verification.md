# Verification record

See the [current comparison](COMPATIBILITY-AUDIT.md) for the release decision. Both strict commands currently reject the build.

## Stateful behavior

Independent reviewers applied the [audit prompt](../AGENTS.md) to separate implementation areas. The model suite checks 16,571 distinct states summed across eight bounded specifications. Each model has a deliberately faulty configuration. The local runner requires all positive checks to pass and each negative control to fail with an invariant violation.

| Model | Distinct states | What the check protects |
| --- | ---: | --- |
| [Font cache](../verification/FontCache.md) | 9,081 | Reject stale measurements after a font generation or face count change. |
| [Compatibility](../verification/Compatibility.md) | 1,776 | A stale or overwritten diagnostic summary cannot authorize a release. |
| [C4](../verification/C4.md) | 4,972 | Restore the parent on close and measure children before their enclosing frame. |
| [Flow nodes](../verification/FlowNodes.md) | 181 | A shape update preserves a previously assigned label. |
| [Git lanes](../verification/GitLanes.md) | 160 | Sorting branches cannot silently switch the current branch. |
| [Packet](../verification/Packet.md) | 256 | A field starts where the previous field ended. |
| [Pie](../verification/Pie.md) | 81 | Repeating a label preserves the first quantity, including zero. |
| [Sequence](../verification/Sequence.md) | 64 | Pending creates and destroys survive until a matching message consumes them. |

The scope is finite. Read each model's assumptions before applying a result to real input. One intentional divergence is that Siren rejects ambiguous consecutive create or destroy directives that can replace pending state in the reference implementation.

## Port maintenance

The baseline is keyed by family, position and a source hash. It rejects missing cases, lost type matches, invalid SVG and any previously exact SVG that stops matching. A changed non-exact hash requires review. The [strict comparison](ROOT-CAUSE.md) independently requires exact matches, including metadata and rejection details. The records below relate to the original build.

A local trial built Pele 1.12.0 beside the pinned 1.13.0 reference. Nineteen paths changed in the monitored trees. Six documentation examples had different oracle output hashes. A separate candidate report protects the current baseline. Run `npm run upstream -- latest` on demand to detect a new release. No branch or scheduled task is needed.

## Local commands

```sh
npm ci --ignore-scripts
MUTATIONS=6000 SEED=424242 npm run verify
blood test --engine native --seeds 64
npm run bench
npm run visual
node evaluation/gallery-test.mjs
npm run trident -- ../trident ../mermaid
```

The last three commands need local Chromium, Bun and the relevant checkouts as described in the [measurement guide](../evaluation/README.md). Browser and Node use the same embedded WebAssembly binary. The WASI stream build has a smaller smoke set. PNG in DaveBench is browser conversion of SVG.
