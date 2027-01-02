# Git graph source validation

> Find implicit state machines in this codebase. Map their states and transitions, and flag any invalid states, races, or lost updates.

`simpleGit` in `js/registry.mjs` checks a subset of Pele's `src/diagrams/git/{parser,db}.ts` before a source draw. Each check has its own branch map, initially containing the configured main branch with no head. Branch creation copies the current head and switches to the new branch. Checkout selects an existing branch. Commit and successful merge replace only the current head. Two branches can still share an older head. The local state has no concurrent writer. An uncertain or rejected transition returns control to the full parser for its diagnostics.

`GitHeads.tla` compares the compact head reference and owner with a separate table of branch IDs and commit authors. It checks that every head agrees and that every certified merge passes Pele's branch and commit checks. Three possible branches, up to four fresh commits including merges, and arbitrary interleavings of checkouts and branch creation yield 1,210 reachable states. Everystate exhausted the queue with both invariants satisfied.

The negative control removes the owner check. It violates `MergeSafe` at depth 7 with this input, reproduced against Pele in `tests/simple-git.mjs`.

```mermaid
gitGraph
  commit
  branch x
  checkout main
  commit
  checkout x
  merge main
```

The two heads differ, but the head inherited by x still belongs to main. Pele rejects the merge. The production check declines this input so the parser reports the semantic error.

The model assumes fresh commit identities. The recognizer conservatively declines reused explicit IDs and IDs shaped like generated ones. Tokenization, identifier syntax, argument handling, configuration parsing, cherry-picks and rendering are outside this finite model. The JS tests compare the subset with Pele on pinned examples, generated branch walks and mutations.

```sh
node_modules/.bin/everystate -json verification/GitHeads.tla
node_modules/.bin/everystate -json -config verification/GitHeadsBroken.cfg verification/GitHeads.tla
node tests/simple-git.mjs
```

The second command should exit 12. The JS test needs a matching web build and the pinned Pele checkout.
