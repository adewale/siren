#!/usr/bin/env bash
set -euo pipefail
export TZ=UTC
unset SIREN
mkdir -p dist
# Compilation, native reports and embedding share a checkout. Serialize
# full builds where flock is available. Use separate worktrees otherwise.
if command -v flock >/dev/null; then
  exec 9>dist/verification.lock
  flock -n 9 || { echo 'Verification is already running in this checkout' >&2; exit 1; }
fi
printf '%s\n' '{"status":"building"}' > dist/compatibility.json
PELE=$(node tools/checkout.mjs)
export PELE
npm run upstream
node tests/upstream.mjs
git diff --exit-code -- src/detect.blood src/text/metrics.blood src/version.blood js/browser.mjs
blood lint >dist/blood-lint.log 2>&1 || { cat dist/blood-lint.log >&2; exit 1; }
if grep -E 'warning lint|error lint' dist/blood-lint.log >&2; then
  exit 1
fi
npm run unit
node tests/corpus.mjs --report
npm run web
node tests/dom.mjs
node tests/mount-sanitize.mjs
npm run wasm
node tests/package.mjs
# Compatibility runs fresh after all three targets build. The development
# command still fails on broken XML, crashes, and native snapshot changes.
if [[ ${1:-} == --regression ]]; then
  node tests/compatibility.mjs --report
else
  node tests/compatibility.mjs
fi
