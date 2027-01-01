#!/usr/bin/env bash
# Run from an empty scratch directory containing these files in probes/.
set -euo pipefail
root=$PWD
: "${SIREN:?Siren checkout}" "${DART_CACHE:?Dart comparison package directory}"
for entry in \
  GO_PORT:8e1d852eb7d9a613601558e7cc08b83fa7ebbbb0 \
  DART_PORT:43a312718460dedb2f4ec9323917d7e1ecefd254 \
  RUST_PORT:2be4e4a50ef557b8dd76f5cc1d005ee14e1ebf93
do
  key=${entry%:*}
  test "$(git -C "${!key}" rev-parse HEAD)" = "${entry#*:}"
  git -C "${!key}" diff --quiet HEAD
done
mkdir -p bin
export TZ=UTC
(
  cd "$GO_PORT"
  GOMAXPROCS=2 GOPROXY=off go build -p 1 -mod=readonly -trimpath -ldflags="-s -w" \
    -o "$root/bin/go" "$root/probes/worker.go"
)
dart compile exe -p "$DART_CACHE/.dart_tool/package_config.json" \
  -S dart.debug -o bin/dart probes/worker.dart
bash probes/libraries.sh
bash probes/link.sh rust hexuria pelago pelers
