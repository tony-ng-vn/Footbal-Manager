#!/bin/bash
# Rounds 1 to 3, the profile refinement, the ES control and the selection
# ladder, one after another on the two assigned workers. Every step resumes,
# so the script can be started again after an interruption.
# Run from the repository root: bash research/rl/experiments/05-offball-mappo/pipeline.sh
set -euo pipefail
export RL_WORKERS=2 OMP_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1
py=${PY:-research/intelligence/.venv/bin/python}
# In a git worktree the shared environment lives in the main checkout.
[ -x "$py" ] || py="$(cd "$(git rev-parse --git-common-dir)/.." && pwd)/research/intelligence/.venv/bin/python"
here=research/rl/experiments/05-offball-mappo
art=artifacts/rl/05-offball-mappo
step() { echo "=== $(date '+%H:%M:%S') $*"; }

step "round 1: goals only, baseline opponent, 60 updates"
"$py" $here/train.py --name r1 --iterations 60 --openings 96 --lr 5e-4 --seed-offset 0

step "refine the two-number profile"
[ -f $art/refined.done ] || { "$py" $here/profiles.py --refine && touch $art/refined.done; }
best=$("$py" -c "import json; p=json.load(open('$here/profiles.json'))['best']['profile']; print(f\"{p['range']:g}:{p['depth']:g}\")")
step "best two-number profile $best"

step "round 2: continue round 1 against a mix of opponents with less noise"
"$py" $here/train.py --name r2 --init $art/r1/weights/it-060.json --iterations 40 --openings 96 --lr 5e-4 \
  --opponents baseline,7:0.25,self --std 0.3 --std-end 0.2 --seed-offset 1000000

step "round 3: residual on the best two-number profile"
"$py" $here/train.py --name r3 --profile "$best" --iterations 40 --openings 96 --lr 5e-4 \
  --opponents "baseline,$best,self" --std 0.3 --std-end 0.2 --seed-offset 2000000

step "control: evolution strategies on the same network"
"$py" $here/es_control.py --name es1 --generations 40

step "selection ladder"
"$py" $here/ladder.py --entries r1:0,10,20,30,40,50,60 r2:10,20,30,40 r3:10,20,30,40 es1:10,20,30,40 --best-profile "$best" --count 64 --offset 1000 --name select1
step "pipeline done"
