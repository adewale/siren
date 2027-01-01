# Use-case symbol resolution

At 647531d, `render_usecase_source` collects declarations and references. `uc_relationships` can infer an undeclared use case from an endpoint. `uc_note` runs later and requires an actor or use case. Each parse owns its symbol table. No concurrent updates occur.

The model covers one identifier with any one of five declaration kinds or no declaration. It considers endpoint and note references in either order, before or after the declaration. The two flags collapse repeated equivalent references. The model excludes multiple declarations, metadata and layout.

Everystate checked 72 states at depth 6. Removing the inference guard violates ValidTargets at depth 4. A note alone followed by resolution used to create a phantom target. The native property replays this case and also checks that a forward reference to a later actor works.

    node_modules/.bin/everystate -json verification/UsecaseSymbols.tla
    node_modules/.bin/everystate -json -config verification/UsecaseSymbolsBroken.cfg verification/UsecaseSymbols.tla
