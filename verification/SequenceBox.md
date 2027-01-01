# Sequence participant ownership

In `src/diagrams/sequence.blood` at 306efcf, `seq_statement` opens and closes boxes and `seq_participant` records the first enclosing box before checking for a duplicate participant. Box identity comes from the opening event. Two equally named boxes remain distinct. The state belongs to a single render and has no concurrent writers.

The model considers one participant, three successive boxes, and any number of declarations inside or outside them. It checks ownership and the duplicate guard. It excludes nesting, geometry and participant lifecycle messages.

Everystate visited 22 states at depth 8. With the guard disabled, Exclusive failed at depth 6. Open a box, declare A, close it, open a second box and redeclare A. The native property replays that trace. Previously the duplicate fast path silently accepted the second declaration.

    node_modules/.bin/everystate -json verification/SequenceBox.tla
    node_modules/.bin/everystate -json -config verification/SequenceBoxBroken.cfg verification/SequenceBox.tla
