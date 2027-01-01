#!/usr/bin/env bash
# Run from the Siren checkout. Keep the pin immutable during comparisons.
set -euo pipefail
export TZ=UTC
pin_hash=$(git hash-object upstream.lock)
repo=$(node -p "JSON.parse(require('fs').readFileSync('upstream.lock')).repository")
sha=$(node -p "JSON.parse(require('fs').readFileSync('upstream.lock')).commit")
base=$(node tools/checkout.mjs)
if [ ! -e "$base/.git" ]; then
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
[[ $# == 1 ]] || { echo "Expected one release or latest" >&2; exit 1; }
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
# The old tag can predate the pin or live on a different branch. Fetch both
# objects explicitly into the same fresh repository, even for rollbacks.
mkdir -p .cache dist/runs
temp=$(mktemp -d "${TMPDIR:-/tmp}/siren-candidate.XXXXXXXX")
trap 'rm -rf -- "$temp"' EXIT
candidate="$temp/pele"
git init -q "$candidate"
git -C "$candidate" fetch --no-tags --depth=1 "$repo" "$sha" "refs/tags/$1:refs/tags/$1"
git -C "$candidate" checkout -q --detach "refs/tags/$1"
(cd "$candidate" && node -e '
  const p=require("./package.json");
  if (p.name!=="pele" || p.version!==process.argv[1]) throw Error("Pele tag/manifest mismatch");
' "$1" && npm ci --ignore-scripts --no-audit --no-fund && npm run build)
run=$(mktemp -d dist/runs/upstream-XXXXXXXX)
git -C "$candidate" diff --name-status "$sha" HEAD -- src scripts tests package.json package-lock.json > "$run/upstream.diff"
node tools/impact.mjs "$run"
# Never compare a stale CLI or replace the caller's build.
blood build siren.main -o "$temp/siren"
SIREN="$temp/siren" PELE="$base" node tests/corpus.mjs "$candidate" "$run"
# Keep each diff and review map beside that run's report. A single rename
# publishes the report pointing to those files, never a mixture of runs.
node tools/checkout.mjs --verify
[[ $(git hash-object upstream.lock) == "$pin_hash" ]] || { echo 'Pin changed during comparison' >&2; exit 1; }
cp "$run/candidate.json" "$run/publish.tmp"
mv -f "$run/publish.tmp" dist/candidate.json
echo "Review $run/candidate.json and $run/impact.json"
