#!/usr/bin/env bash
set -euo pipefail
export TZ=UTC
bun tools/trident.mjs "$@"
node tests/examples.mjs dist/mermaid-examples.json
