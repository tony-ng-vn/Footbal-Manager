#!/bin/bash
# Validation of the frozen policy on validation seeds against the held-out
# panel, with the baseline and with the best two-number profile in the
# baseline arm. Run from the repository root after freeze.py.
set -euo pipefail
export RL_WORKERS=2 OMP_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1
py=${PY:-research/intelligence/.venv/bin/python}
[ -x "$py" ] || py="$(cd "$(git rev-parse --git-common-dir)/.." && pwd)/research/intelligence/.venv/bin/python"
here=research/rl/experiments/05-offball-mappo
count=${COUNT:-96} offset=${OFFSET:-0} tag=${TAG:-validation}
"$py" $here/evaluate.py --candidate $here/specs/final.json --split validation --count $count --offset $offset --name $tag-vs-baseline --keep
"$py" $here/evaluate.py --candidate $here/specs/final.json --baseline $here/specs/best-profile.json --split validation --count $count --offset $offset --name $tag-vs-profile --keep
echo "=== validation done"
