#!/bin/bash
# Main worker, unattended: what the round 1 policy amounts to, then round 2, then the evolution control.
cd "/Users/utkarsh/Desktop/github/Footbal-Manager/.claude/worktrees/agent-a2535629ad372a7f4"
export RL_WORKERS=1 OMP_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1
while pgrep -f "06-learned-gaze/logs/after-r1.sh" > /dev/null; do sleep 30; done
for n in near right left mate; do
  node research/rl/core/cli.ts paired --candidate research/rl/experiments/06-learned-gaze/specs/fixed-$n.json --baseline research/rl/experiments/06-learned-gaze/specs/baseline.json --opponents familiar --experiment 06-learned-gaze --split selection --count 96 --seconds 60 --out research/rl/experiments/06-learned-gaze/results/selection-fixed-$n.json
done
/Users/utkarsh/Desktop/github/Footbal-Manager/research/intelligence/.venv/bin/python research/rl/experiments/06-learned-gaze/train_ppo.py --run r2 --init artifacts/rl/06-learned-gaze/r1/iter-024.json --goal-only --entropy 0 --lr 5e-4 --seed-offset 1000000 --iterations 24 --openings 48
/Users/utkarsh/Desktop/github/Footbal-Manager/research/intelligence/.venv/bin/python research/rl/experiments/06-learned-gaze/pick.py --run r2 --iterations 4 8 12 16 20 24 --count 96
/Users/utkarsh/Desktop/github/Footbal-Manager/research/intelligence/.venv/bin/python research/rl/experiments/06-learned-gaze/train_es.py --run es1 --generations 12 --openings 6
/Users/utkarsh/Desktop/github/Footbal-Manager/research/intelligence/.venv/bin/python research/rl/experiments/06-learned-gaze/pick.py --run es1 --kind es --iterations 4 8 12 --count 96
