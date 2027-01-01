# Additional Rust probes on Linux x86-64

Run the [ports comparison](README.md) first. The reader uses only IDs, input hashes and Pele observations from its four `*-Siren.json` reports. It verifies the digest of those 5,790 ordered triples, each UTF-8 input digest, the three fixture files, Pele's revision and the clock. No XML, prefix, whitespace or CSS normalization is applied.

Set `SIREN` and `PELE` to absolute paths for Siren and its pinned Pele checkout. Run from an empty scratch directory. This study used Python 3.12.14, GCC 14.2.0 and Rust/Cargo 1.99.1. The unoptimized builds measure correctness only.

```sh
set -eu
export SIREN PELE TZ=UTC TMPDIR=$PWD CARGO_TARGET_DIR=$PWD/target
export CARGO_PROFILE_DEV_DEBUG=0 CARGO_PROFILE_DEV_CODEGEN_UNITS=1
mkdir -p evaluation/ports
cp "$SIREN"/evaluation/ports/extra-* evaluation/ports/
for item in \
  lazy-mutex/pelago/12676af43b6e9cd5046f5af0403a3666329eb001 \
  hexuria/pele-rs/9af923e41c031b8c7644940685afc201df4f340f \
  farhnkrnapratma/pelers/db628846f798c4c71b328621cc2a5ba03f500848
do
  repo=${item%/*}
  sha=${item##*/}
  module=${repo##*/}
  curl -fsSL "https://codeload.github.com/$repo/tar.gz/$sha" -o "$module.tgz"
  grep "  $module.tgz$" evaluation/ports/extra-sources.sha256 | sha256sum -c -
  tar -xzf "$module.tgz"
  set -- --locked
  case $module in
    pelago) set -- ;; # No dependencies or lockfile.
    pele-rs) module=pele ;;
  esac
  cargo build --lib -j 1 "$@" --manifest-path "${repo##*/}-$sha/Cargo.toml"
  sh evaluation/ports/extra-build.sh "$module"
  python3 evaluation/ports/extra-check.py "$module"
done
python3 evaluation/ports/extra-check.py pelago raw
sha256sum -c evaluation/ports/extra-results.sha256
```

The linker fixes `CLOCK_REALTIME` inside each reader to 2026-01-15 12:00 UTC. Each reader checks the clock at startup. Pelers also receives that time via its render options. A caught panic counts as a fault. Each JSON row stores the ID, source digest, Pele observation and port observation. Observations are SHA-256 digests of SVG bytes or error codes. Each summary also includes the reader hash, which can depend on absolute build paths.

Use `pelagoraw.json` for themeable SVG and `pelago.json` for static defaults. Here `pele.json` means [Hexuria’s Rust port](https://github.com/hexuria/pele-rs/tree/9af923e41c031b8c7644940685afc201df4f340f), whose upstream pin predates Pele 1.13.
