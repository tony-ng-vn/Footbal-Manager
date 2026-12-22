#!/bin/bash
# 11v11 ceiling on development seeds: five-minute openings, two workers.
export RL_WORKERS=2
cd "/Users/utkarsh/Desktop/github/Footbal-Manager/.claude/worktrees/agent-a2535629ad372a7f4"
node research/rl/core/cli.ts paired --env 11v11 --seconds 300 --candidate research/rl/experiments/06-learned-gaze/specs/perfect11.json --baseline research/rl/experiments/06-learned-gaze/specs/hand11.json --opponents research/rl/experiments/06-learned-gaze/specs/intensity11.json,research/rl/experiments/06-learned-gaze/specs/low-block11.json --experiment 06-learned-gaze --split train --offset 41000000 --count 12 --out research/rl/experiments/06-learned-gaze/results/ceiling-11v11-perfect.json
node research/rl/core/cli.ts paired --env 11v11 --seconds 300 --candidate research/rl/experiments/06-learned-gaze/specs/torso11.json --baseline research/rl/experiments/06-learned-gaze/specs/hand11.json --opponents research/rl/experiments/06-learned-gaze/specs/intensity11.json,research/rl/experiments/06-learned-gaze/specs/low-block11.json --experiment 06-learned-gaze --split train --offset 41000000 --count 12 --out research/rl/experiments/06-learned-gaze/results/ceiling-11v11-torso.json
