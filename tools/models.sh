#!/usr/bin/env bash
set -eu
for model in verification/*.tla; do
  node_modules/.bin/everystate -json "$model"
  status=0
  node_modules/.bin/everystate -json -config "${model%.tla}Broken.cfg" "$model" || status=$?
  [ "$status" -eq 12 ] || { echo "Expected mutant to violate an invariant, got $status"; exit 1; }
done
