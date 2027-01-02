# Exclusive CLI output

Two concurrent invocations of the [native command](../cli/main.blood) can
name the same output. Each parses flags, reads a bounded UTF-8 document and
completes rendering before calling `save`. A usage error, bad input or a
failed render leaves a new destination absent. `std.sys.Fs.open` with
`.CreateNew` checks and claims the name in one filesystem operation. A
subsequent write failure or interruption can leave a partial file.

The model has two writers and one initially present or absent file.
Preparation and rendering can fail. A ready writer can wait before
attempting to claim the file. `Rendered` combines finishing late and seeing
an existing owner into a single failed attempt because owners never release
the path. `Create` still has to guard the case where both writers finished
while the path was free.

Everystate exhausted 62 distinct states. In the negative control an
existence check precedes an unconditional open. Both writers become ready,
then both can claim the file. `NoClobber` fails at depth 7. The
[executable tests](../tests/cli.py) exercise bad input, existing paths,
competing writers, identical source and destination, and POSIX symlinks.

Run both configurations from the repository root after installing the
optional development tools. The first exits 0. The second exits 12 and
reports the counterexample.

```sh
node_modules/.bin/everystate -json -config verification/CliOutput.cfg verification/CliOutput.tla
node_modules/.bin/everystate -json -config verification/CliOutputBroken.cfg verification/CliOutput.tla
```

The model assumes ordinary exclusive-create semantics and no external
deletion or renaming during the operations. It checks single ownership.
It does not establish interruption-safe writes or durability.
