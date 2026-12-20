#!/usr/bin/env bash
# Run from any directory. Only ignored practice files and reports are written.
set -eo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
source cloud/env.sh
set -u
lab=research/receiver-scanning
out=artifacts/scanning
mode="${1:-replay}"
case "$mode" in
  replay|all) ;;
  *) echo 'Use replay for frozen models or all for a fresh fit.' >&2; exit 2 ;;
esac
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1 MKL_NUM_THREADS=1
mkdir -p "$out"
node --test "$lab"/*.test.ts
if [[ -x node_modules/.bin/tsc ]]; then node_modules/.bin/tsc -p "$lab"; fi
source "$lab/study-engine.sh"
node --single-threaded "$trial/gate.ts" > "$out/gate.json"
cmp "$out/gate.json" "$lab/results/gate.json"

if [[ "$mode" == all ]]; then
  py="$out/venv/bin/python"
  [[ -x "$py" ]] || uv venv --python 3.12 "$out/venv"
  uv pip install --python "$py" -r "$lab/requirements.txt"
  node --single-threaded "$trial/collect.ts"
  "$py" -B "$lab/fit.py"
  node --single-threaded "$trial/validate.ts"
  cmp "$out/model.json" "$lab/results/model.json"
  cmp "$out/validation.json" "$lab/results/validation.json"
fi

node --single-threaded "$trial/evaluate.ts"
node --single-threaded "$trial/audit.ts"
node --single-threaded "$trial/probe.ts"
node --single-threaded "$trial/technique.ts"
node --single-threaded "$trial/challenge.ts"
node --single-threaded "$trial/sensor.ts"
for report in standard cut follow fast slowGaze sprint audit probe technique challenge sensor; do
  cmp "$out/$report.json" "$lab/results/$report.json"
done
node "$lab/replay.ts" --check
echo 'All deterministic reports reproduced.'
