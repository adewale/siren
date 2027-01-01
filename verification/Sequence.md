# Sequence lifecycle audit

> Find implicit state machines in this codebase. Map their states and transitions, and flag any invalid states, races, or lost updates.

Checked `src/diagrams/sequence.blood` at f1d6ebc.

* The parser pushes frames, validates branch types and pops on end. An open frame prevents completion.
* The renderer pushes and pops per-actor activations. Deactivation with an empty stack is invalid.
* A create or destroy directive fills a pending slot. A matching message consumes it. An unresolved slot prevents serialization. The slots are independent, so one message can satisfy both.
* Each diagram owns its state and replays events serially. No shared state or race appeared in this path.

## Reproduced lost update

Before the guards, creating A and then B before the first message overwrote A's pending slot. A message from C to B let the renderer finish without ever placing A's header. The analogous overwrite lost a destroy event. I reproduced both on the native implementation during development. Pele 1.13.0 accepts both inputs. Siren deliberately rejects these ambiguous cases in `seq_lifetimes` in `src/diagrams/sequence_layout.blood`. The regression test also checks a valid create and destroy sequence.

## Bounded verification

Run from the repository root after installing dependencies.

```sh
node_modules/.bin/everystate -json verification/Sequence.tla
node_modules/.bin/everystate -json -config verification/SequenceBroken.cfg verification/Sequence.tla
blood test -k sequence --engine native
```

Everystate checked all 64 reachable states with three actors (285 generated). The second command disables both pending-slot guards and exits 12 after two creates violate `NoLostDeclaration`. Native regression checks passed with the guards.

The model explores finite state over arbitrarily long accepted event streams, folding participant lookup into each event. Invalid transitions stop rendering and are omitted. The model checks slot ownership and completion only. It excludes activation, frame nesting, positioning, input syntax, unrelated actor declarations and post-destruction use. No liveness claim is made for caller-provided input.
