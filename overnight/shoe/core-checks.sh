#!/bin/bash
# Run as one admitted and time-limited job. Each process exits before the next starts.
set -euo pipefail
L=research/phase1/shoe
OUT="${1:?fresh evidence directory}"
run_shoe_node() {
  node --single-threaded --import "$E/local.mjs" "$@"
}
run_shoe_node "$L/asset.mjs" "$OUT/bake.json.gz"
cmp "$OUT/bake.json.gz" "$S/bake.json.gz"
node --single-threaded "$L/bare.mjs" "$OUT/bake.json.gz" "$D/feet/follow-through/traces.json.gz" "$OUT/material.json.gz"
run_shoe_node "$L/witness.mjs" "$OUT/witness.json"
cmp "$OUT/witness.json" "$S/witness.json"
run_shoe_node "$L/reflect.mjs" "$OUT/reflections.json"
cmp "$OUT/reflections.json" "$S/reflections.json"
run_shoe_node "$L/controls.mjs" "$OUT"
run_shoe_node "$L/equivalence.mjs" "$OUT/material" "$OUT/equivalence.json"
cmp "$OUT/equivalence.json" "$S/equivalence.json"
run_shoe_node "$L/bench.mjs" "$OUT/benchmark.json" eighth boxed
