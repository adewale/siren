#!/usr/bin/env bash
# Run from the Siren checkout. Keep the pin immutable during comparisons.
set -euo pipefail
repo=$(node -p "JSON.parse(require('fs').readFileSync('upstream.lock')).repository")
sha=$(node -p "JSON.parse(require('fs').readFileSync('upstream.lock')).commit")
base=$(node tools/checkout.mjs)
if [ ! -d "$base/.git" ]; then
  git clone --no-checkout --filter=blob:none "$repo" "$base"
  git -C "$base" checkout --detach "$sha"
fi
node tools/checkout.mjs --verify
if [[ $# == 0 ]]; then
  node tools/metrics.mjs "$base"
  node tools/regenerate-version.mjs
  node tools/detect.mjs "$base"
  node tools/browser-host.mjs
  exit
fi
if [[ $1 == latest ]]; then
  pin=$(node -p "JSON.parse(require('fs').readFileSync('upstream.lock')).tag")
  latest=$(npm view pele version)
  if [[ $latest == "$pin" ]]; then
    echo "Pele $pin is current. No comparison needed."
    exit 0
  fi
  echo "Comparing Pele $pin with published release $latest"
  set -- "$latest"
fi
[[ $1 =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo 'Expected release such as 1.13.0' >&2; exit 1; }
mkdir -p .cache dist
candidate=$(mktemp -d .cache/candidate.XXXXXXXX)
git clone --branch "$1" --single-branch --filter=blob:none "$repo" "$candidate"
git -C "$candidate" diff --name-status "$sha" HEAD -- src scripts tests | tee dist/upstream.diff
node tools/impact.mjs
(cd "$candidate" && npm ci --ignore-scripts && npm run build)
PELE="$base" node tests/corpus.mjs "$candidate"
