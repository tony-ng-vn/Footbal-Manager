#!/bin/bash
# Main worker: after round 1 selection and traces, the evolution-strategy control on the small rule.
cd "/Users/utkarsh/Desktop/github/Footbal-Manager/.claude/worktrees/agent-a2535629ad372a7f4"
export RL_WORKERS=1 OMP_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1
while pgrep -f "06-learned-gaze/logs/after-r1.sh" > /dev/null; do sleep 5; done
/Users/utkarsh/Desktop/github/Footbal-Manager/research/intelligence/.venv/bin/python research/rl/experiments/06-learned-gaze/train_es.py --run es1 --generations 12
/Users/utkarsh/Desktop/github/Footbal-Manager/research/intelligence/.venv/bin/python research/rl/experiments/06-learned-gaze/pick.py --run es1 --kind es --iterations 6 12 --count 96
