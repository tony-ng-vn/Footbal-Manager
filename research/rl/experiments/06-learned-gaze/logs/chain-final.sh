#!/bin/bash
# Main worker: the registered final, once. Then the ladder and the rest of the evolution control.
cd "/Users/utkarsh/Desktop/github/Footbal-Manager/.claude/worktrees/agent-a2535629ad372a7f4"
export RL_WORKERS=1 OMP_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1
node research/rl/core/cli.ts paired --candidate research/rl/experiments/06-learned-gaze/specs/final.json --baseline research/rl/experiments/06-learned-gaze/specs/baseline.json --opponents heldout --experiment 06-learned-gaze --split final --count 192 --seconds 60 --head-to-head --out research/rl/experiments/06-learned-gaze/results/final-3v3.json
node research/rl/core/cli.ts paired --candidate research/rl/experiments/06-learned-gaze/specs/second.json --baseline research/rl/experiments/06-learned-gaze/specs/baseline.json --opponents heldout --experiment 06-learned-gaze --split final --count 192 --seconds 60 --head-to-head --out research/rl/experiments/06-learned-gaze/results/final-3v3-second.json
node research/rl/core/cli.ts paired --candidate research/rl/experiments/06-learned-gaze/specs/final.json --baseline research/rl/experiments/06-learned-gaze/specs/track-ball.json --opponents heldout --experiment 06-learned-gaze --split final --count 96 --seconds 60 --out research/rl/experiments/06-learned-gaze/results/final-3v3-vs-track-ball.json
node research/rl/core/cli.ts ladder --config research/rl/experiments/06-learned-gaze/ladder.config.json --out research/rl/experiments/06-learned-gaze/ladder.json
/Users/utkarsh/Desktop/github/Footbal-Manager/research/intelligence/.venv/bin/python research/rl/experiments/06-learned-gaze/train_es.py --run es1 --generations 12 --openings 6
/Users/utkarsh/Desktop/github/Footbal-Manager/research/intelligence/.venv/bin/python research/rl/experiments/06-learned-gaze/pick.py --run es1 --kind es --iterations 4 8 12 --count 96
