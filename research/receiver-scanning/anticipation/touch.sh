#!/usr/bin/env bash
# The follow-through study uses the updated turf and ankle model throughout.
set -eo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../.."
source cloud/env.sh
set -u
lab=research/receiver-scanning
sub=$lab/anticipation
out=artifacts/scanning/anticipation
source "$lab/study-engine.sh"
prepare_receiver_engine "$turf_engine"
node --single-threaded "$trial/anticipation/touch.ts" develop
cmp "$out/touch-selection.json" "$sub/results/touch-selection.json"
node --single-threaded "$trial/anticipation/touch.ts" validate
cmp "$out/touch-validation.json" "$sub/results/touch-validation.json"
node --single-threaded "$trial/anticipation/touch.ts" test
cmp "$out/touch.json" "$sub/results/touch.json"
