#!/bin/bash
# Runs unattended after PPO round 1: checkpoint selection, then gaze traces.
cd "/Users/utkarsh/Desktop/github/Footbal-Manager/.claude/worktrees/agent-a2535629ad372a7f4"
export RL_WORKERS=1 OMP_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1
while pgrep -f "train_ppo.py --run r1" > /dev/null; do sleep 5; done
/Users/utkarsh/Desktop/github/Footbal-Manager/research/intelligence/.venv/bin/python research/rl/experiments/06-learned-gaze/pick.py --run r1 --iterations 4 8 12 16 20 24 --count 96
echo '{ "label": "perfect-vision", "peripheral": -10 }' > /dev/null
/Users/utkarsh/Desktop/github/Footbal-Manager/research/intelligence/.venv/bin/python research/rl/experiments/06-learned-gaze/diag.py torso=specs/baseline.json trackBall=specs/track-ball.json perfect=specs/perfect.json ruleSweep=specs/rule-sweep.json ruleBoth=specs/rule-both.json r1=specs/r1-024.json --count 16 --out results/trace-3v3-r1.json
