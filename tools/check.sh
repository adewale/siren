#!/usr/bin/env bash
set -euo pipefail
export TZ=UTC
PELE=$(node tools/checkout.mjs)
export PELE
npm run upstream
git diff --exit-code -- src/detect.blood src/text/metrics.blood src/version.blood
npm run unit
node tests/corpus.mjs --report
npm run web
npm run wasm
# Compatibility runs fresh after all three targets build. The development
# command still fails on broken XML, crashes, and native snapshot changes.
if [[ ${1:-} == --regression ]]; then
  node tests/compatibility.mjs --report
else
  node tests/compatibility.mjs
fi
