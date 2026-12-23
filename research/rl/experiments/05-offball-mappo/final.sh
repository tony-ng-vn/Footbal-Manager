#!/bin/bash
# Final score, once, on the registered final seeds, then transfer, the
# published ladder, the heat map and the description of the frozen policy.
# Every step is cached or cheap, so the script can be started again.
# Run from the repository root: bash research/rl/experiments/05-offball-mappo/final.sh "<ladder entries>" <run:update of the frozen policy>
set -euo pipefail
export RL_WORKERS=2 OMP_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1
py=${PY:-research/intelligence/.venv/bin/python}
[ -x "$py" ] || py="$(cd "$(git rev-parse --git-common-dir)/.." && pwd)/research/intelligence/.venv/bin/python"
here=research/rl/experiments/05-offball-mappo
art=artifacts/rl/05-offball-mappo
entries=$1 frozen=$2
best=$("$py" -c "import json; p=json.load(open('$here/specs/best-profile.json'))['profile']; print(f\"{p['range']:g}:{p['depth']:g}\")")
step() { echo "=== $(date '+%H:%M:%S') $*"; }

step "final against the baseline arm"
"$py" $here/evaluate.py --candidate $here/specs/final.json --split final --count 320 --name final-vs-baseline --keep
step "final against the best two-number profile arm"
"$py" $here/evaluate.py --candidate $here/specs/final.json --baseline $here/specs/best-profile.json --split final --count 320 --name final-vs-profile --keep

step "heat map and what the policy does"
node --no-warnings $here/heat.ts --candidate $here/specs/final.json --count 48 --out $here/heatmap.json
"$py" $here/describe.py --spec $here/specs/final.json --out $here/evidence/offsets.json

step "published ladder on fresh selection seeds"
"$py" $here/ladder.py --entries $entries --final "$frozen" --best-profile "$best" --publish --count 96 --offset 2000

step "transfer: 11v11 five-minute openings against the held-out low block"
"$py" $here/transfer.py
step "final pipeline done"
