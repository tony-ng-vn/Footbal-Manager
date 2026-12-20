#!/usr/bin/env bash
# Run from any directory. A full fit uses the original Python environment.
set -eo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../.."
source cloud/env.sh
set -u
lab=research/receiver-scanning
sub=$lab/anticipation
out=artifacts/scanning/anticipation
mode="${1:-replay}"
case "$mode" in
  replay|all) ;;
  *) echo 'Use replay for frozen models or all for a fresh fit.' >&2; exit 2 ;;
esac
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1 MKL_NUM_THREADS=1
mkdir -p "$out"
node --test "$lab"/*.test.ts "$sub"/*.test.ts
if [[ -x node_modules/.bin/tsc ]]; then
  node_modules/.bin/tsc -p "$lab"
  node_modules/.bin/tsc -p "$sub"
fi

source "$lab/study-engine.sh"
trial="$trial/anticipation"
node --single-threaded "$trial/gate.ts"
cmp "$out/gate.json" "$sub/results/gate.json"
if [[ "$mode" == all ]]; then
  py=artifacts/scanning/venv/bin/python
  [[ -x "$py" ]] || uv venv --python 3.12 artifacts/scanning/venv
  uv pip install --python "$py" -r "$lab/requirements.txt"
  node --single-threaded "$trial/practice.ts"
  "$py" -B "$lab/fit.py" --out "$out" --count 10000 113 127 151
  node --single-threaded "$trial/select.ts"
  cmp "$out/model.json" "$sub/results/model.json"
  cmp "$out/selection.json" "$sub/results/selection.json"
fi

node --single-threaded "$trial/validation.ts"
cmp "$out/validation.json" "$sub/results/validation.json"
node --single-threaded "$trial/confirm.ts"
node --single-threaded "$trial/feedback.ts"
for report in standard combined cut follow fast sprint slowGaze oblique concealed rotated longer feedback; do
  cmp "$out/$report.json" "$sub/results/$report.json"
done
node "$sub/replay.ts" --check
echo 'All anticipation reports and examples reproduced.'
