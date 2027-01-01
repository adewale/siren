#!/usr/bin/env bash
# Run from the directory containing the pinned source archive.
set -euo pipefail
root=$PWD
probe="$(cd "$(dirname "$0")" && pwd)"
case "${1:-}" in
  limu)
    module=limu
    archive=limu.tgz
    sha=29b75c0437623a97c59b88e839e18ecd214dd1e6
    hash=574a6874cdbc55f0f2e3d5fc7627f7cf2341bde17b43c379e463d9d4b0c50c79 ;;
  elvis)
    module=pele-go
    archive=pele-go.tgz
    sha=e7dbd6e60672bf634677912f32ab7df7d349f450
    hash=ffacb1133f0394d10155485f1b9e22933a5e12b85138632b8f18f36ffd85e00a ;;
  imuxin)
    module=pele-go
    archive=imuxin.tgz
    sha=9265974e0c16940d596befd7d8d68c60a0e65ec3
    hash=bd4ae867318b35b9c4c8b6c852af77911e2ad22600e1fbf5d95a9dc842601044 ;;
  *) echo "Usage: bash build.sh limu|elvis|imuxin" >&2; exit 1 ;;
esac
echo "$hash  $archive" | sha256sum -c -
mkdir -p bin
src="$(mktemp -d "$root/$module-source.XXXXXXXX")"
tar -xzf "$archive" -C "$src"
cd "$src/$module-$sha"
GOPROXY=off GOTOOLCHAIN=local GOMAXPROCS=2 go build -p 1 -mod=readonly -trimpath -ldflags="-s -w" \
  -o "$root/bin/$1" "$probe/worker.go" "$probe/$1.go"
