# Publishing a completed preview

The [audit](../AGENTS.md) found two completion boundaries in the host. The renderer returns bytes before the JS binding has finished applying the caller’s link policy and output limit. A getter may run a second draw, or fail after the first draw has produced bytes. A preview published at the first boundary could retain a rejected drawing.

In [the binding](../js/siren.mjs), an eligible draw keeps the result local until projection, output validation and metadata extraction succeed. Only a vacant slot at the same font epoch can accept it. [The property test](../tests/preview-commit.mjs) counts writes across the actual JS to WASM boundary. It induces a late output rejection, a nested draw in a getter and a failed or successful outer draw. It verifies the nested preview remains reusable.

[PreviewCommit](PreviewCommit.tla) has one outer draw and at most one completed inner draw. The checker exhausted seven states. The broken configuration publishes at Receive and violates CompleteOnly at depth two. The model abstracts away the SVG and font state. [Preview](Preview.tla) checks invalidation separately. Neither proves correctness under unbounded recursion or shared memory.

Two other agent reviews cover [edge identity and provider replacement](ModelEdits.md) and [atomic publication of release comparisons](ReleaseReport.md). A new model is discovered by filename. Run the positive config and the broken control locally with `node tools/models.mjs`.
