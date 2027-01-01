#!/usr/bin/env bash
# After a fresh web build, exercise one identical tarball in isolated installs.
set -euo pipefail
export TZ=UTC
npm pack --ignore-scripts --pack-destination dist --json > dist/preview-pack.json
SIREN_TARBALL="$PWD/dist/$(node -p "require('./dist/preview-pack.json')[0].filename")"
export SIREN_TARBALL
node tests/package.mjs --bun
node evaluation/access.mjs --check
