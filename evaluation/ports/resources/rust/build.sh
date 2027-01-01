#!/usr/bin/env bash
set -euo pipefail
# Run from a fresh scratch directory. No changes to any port's source tree.
probe=$(cd "$(dirname "$0")" && pwd)
root=$PWD
export TZ=UTC
: "${SIREN:?Set SIREN to the Siren checkout}"
mkdir -p "$root/bin"
for name in "$@"; do
    case "$name" in
        limurs)
            repo=firede/limu-rs
            sha=62dec0109df66aa43c5c6ff23c31d83bb3fa8166
            digest=4959d4731c9be4a53bb2af24144f1421d20e8dbf4a42327478ec380a09f1d0dd
            lib=limu package=crates/limu ;;
        rune)
            repo=osmelmora/rune-pele
            sha=d539dcd9a5cb4c0f8f9000caf5fed3bfdc701a41
            digest=6965c8c726ee58467647bddf46885daa4499351666a607c60f1371c9b0193324
            lib=pele-core package=crates/pele-core ;;
        fermaid)
            repo=tenyi/fermaid
            sha=a20b17901d7e5ce4ca5381b9225d85374cd66894
            digest=7684938d4234bcdfb8e8d5b062768ed8c3278d62420ed47ce2b9e286bd58f68a
            lib=fermaid package=crates/fermaid ;;
        nexmoe)
            repo=nexmoe/pele-rs
            sha=06674734b52c31275659d2a38bfadf621210eb98
            digest=91dbd3d8b4101d992023fab796bf463277f000584b7080bbfd32e4987405767d
            lib=pele-rs package=crates/pele-rs ;;
        typst)
            repo=vini-fda/pele_typst
            sha=e9da75f741a4b3b27b6a398dd4a8ccc374fa9ce7
            digest=b1387d4af7fd1e8e1ff6c10112be079f338ba853f2cc8fbf72d5e0339da44086
            lib=pele_rs package=pele_rs ;;
        *) echo "Unknown worker $name" >&2; exit 1 ;;
    esac
    mkdir -p "$root/others/$name"
    cd "$root/others/$name"
    if [[ ! -f source.tar.gz ]]; then
        curl -fLsS "https://codeload.github.com/$repo/tar.gz/$sha" -o source.tar.gz
    fi
    echo "$digest  source.tar.gz" | sha256sum --check
    tar -xzf source.tar.gz
    src="${repo##*/}-$sha"
    cp "$probe/worker.rs" .
    cat > Cargo.toml <<TOML
[package]
name = "worker-$name"
version = "0.0.0"
edition = "2021"
publish = false

[[bin]]
name = "$name"
path = "worker.rs"

[features]
default = ["$name"]
limurs = []
fermaid = []
nexmoe = []
rune = []
typst = []

[dependencies]
$lib = { path = "$src/$package" }

[profile.release]
opt-level = 3
codegen-units = 16
panic = "abort"
lto = false
debug = 0
strip = "symbols"
TOML
    export CARGO_TARGET_DIR="$PWD/target"
    cp "$probe/$name.lock" Cargo.lock
    if [[ "${FETCH_ONLY:-0}" == 1 ]]; then
        cargo fetch --locked --target x86_64-unknown-linux-gnu
        continue
    fi
    cc -O2 -c "$SIREN/evaluation/ports/extra-clock.c" -o clock.o
    cargo rustc --release --offline --locked -j1 --bin "$name" -- \
        -Clink-arg="$PWD/clock.o" -Clink-arg=-Wl,--wrap=clock_gettime
    cp "target/release/$name" "$root/bin/$name"
    sha256sum "$root/bin/$name"
done
