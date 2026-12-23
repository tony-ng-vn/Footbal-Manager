#!/bin/bash
set -eu
mkdir -p artifacts/foundation
for mode in base flip blend partial warp final; do
  for seed in 83167 42 482917; do
    if [[ "$seed" != 83167 && "$mode" =~ ^(blend|partial|warp)$ ]]; then continue; fi
    node research/foundation/audit.mjs "$mode" "$seed"
  done
done
for mode in base final; do
  node research/foundation/audit.mjs "$mode" 71593
  node research/foundation/audit.mjs "$mode" 204811 90 --swap
  node research/foundation/audit.mjs "$mode" 83167 90 --film
  node research/foundation/audit.mjs "$mode" 83167 90 --drills
done
node research/foundation/results.mjs
