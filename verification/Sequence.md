# Sequence lifecycle audit

> Find implicit state machines in this codebase. Map their states and transitions, and flag any invalid states, races, or lost updates.

## Validation and drawing

Pele's sequence database validates the latest creation against the next message's recipient. Otherwise it checks that the latest destroy names an endpoint. The renderer also tracks declarations by actor. The two jobs require different state.

In [seq_lifetimes](../src/diagrams/sequence_layout.blood), another creation moves the preceding participant to the top row. The latest creation supplies the header at the message. When the input ends without a message, the remaining header goes at the top. A destroy records a candidate for a cross. A message may end both lifelines. The [renderer](../src/diagrams/sequence_render.blood) draws a self-message's cross only once. Each invocation owns its participants and event list. The risk is losing an earlier declaration during a synchronous update.

## Reproduced examples

The former single-slot guards rejected both consecutive creations and consecutive destroys. Pele 1.13.0 accepts the following inputs. In the first, A starts at the top and B appears at the message.

```
sequenceDiagram
create participant A
create participant B
C->>B: only B
```

Here the SVG contains two crosses. Changing the sender from A to C leaves only B's cross. The [Blood regression](../src/diagrams/sequence_tests.blood) exercises all three cases with varying actor IDs.

```
sequenceDiagram
participant A
participant B
destroy A
destroy B
A->>B: both
```

## Bounded verification

[Sequence.tla](Sequence.tla) explores declarations over three actor IDs, followed by one accepted message or end of input. The model compares the chosen crosses with the intersection of declared actors and message endpoints. It checks that every created actor gets exactly one header, at the top or on the message. It assumes fresh creation IDs. It excludes validation across later messages, repeated destruction across separate messages, activation stacks, syntax and geometry.

Everystate exhausted 848 distinct states at depth 8. The negative control retains only the final destroy candidate. After destroying actors 1 and 2, a message between them marks just actor 2. This violates `NoLostDeclaration` at depth 4. The second command below therefore exits with code 12.

```sh
node_modules/.bin/everystate -json verification/Sequence.tla
node_modules/.bin/everystate -json -config verification/SequenceBroken.cfg verification/Sequence.tla
blood test -k sequence --engine native
```
