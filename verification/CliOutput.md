# Exclusive CLI output

Two concurrent invocations of `siren` or `siren-compile` may target the
same pathname. An independent review traced option selection, bounded input,
UTF-8 decoding, rendering and exclusive creation in [the shared CLI](../js/compile.mjs).
Bad input or a failed render must leave a new destination absent. One writer
can win the exclusive open. A subsequent write failure can leave a partial
file. A nonzero exit means the caller must discard the result.

The model represents two writers and one initially present or absent file.
The preparation and render steps can fail. A ready writer can wait before
attempting to claim the file. `Rendered` combines finishing late and seeing
an existing owner into a single failed attempt because owners never release
the path. `Create` still has to guard the case where both writers finished
while the path was free. The positive configuration models exclusive open
with `wx`. Everystate exhausted 62 distinct states.

The negative control replaces exclusive creation with an earlier existence
check followed by an unconditional open. Both writers can become ready,
then both can claim the file. `NoClobber` fails at depth 7. This is a flaw
in the control. The [installed tests](../tests/package-cli.mjs) check the
real commands for rejected input, existing files and competing writers.

Assumptions include normal filesystem exclusive-create semantics and no
external deletion or renaming during the operations. This model checks
single ownership. It does not prove interruption-safe writes or durability.
