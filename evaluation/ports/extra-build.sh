#!/bin/sh
set -eu
p=$1
cc -c evaluation/ports/extra-clock.c -o clock.o
rustc --edition=2021 -Ccodegen-units=1 -Clink-arg=clock.o -Clink-arg=-Wl,--wrap=clock_gettime --cfg "$p" --extern "$p=target/debug/lib$p.rlib" -L dependency=target/debug/deps evaluation/ports/extra-reader.rs -o "$p"
"./$p" </dev/null
