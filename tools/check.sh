#!/usr/bin/env bash
set -euo pipefail
export TZ=UTC
PELE=$(node tools/checkout.mjs)
export PELE
npm run upstream
git diff --exit-code -- src/detect.blood src/text/metrics.blood src/version.blood
npm test
npm run corpus
node tools/report.mjs
git diff --exit-code -- COMPATIBILITY.md
npm run web
node tests/mutations.mjs
npm run wasm
