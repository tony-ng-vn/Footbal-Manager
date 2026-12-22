#!/bin/bash
# Second worker, 11v11 only: the two frozen policies on the registered full-pitch final, after the rule and torso arms.
cd "/Users/utkarsh/Desktop/github/Footbal-Manager/.claude/worktrees/agent-a2535629ad372a7f4"
export RL_WORKERS=1
while pgrep -f "06-learned-gaze/logs/chain-11b.sh" > /dev/null; do sleep 30; done
node research/rl/core/cli.ts paired --env 11v11 --seconds 900 --candidate research/rl/experiments/06-learned-gaze/specs/final11.json --baseline research/rl/experiments/06-learned-gaze/specs/hand11.json --opponents research/rl/experiments/06-learned-gaze/specs/low-block11.json --experiment 06-learned-gaze --split final --offset 1000 --count 8 --out research/rl/experiments/06-learned-gaze/results/final-11v11-learned.json
node research/rl/core/cli.ts paired --env 11v11 --seconds 900 --candidate research/rl/experiments/06-learned-gaze/specs/second11.json --baseline research/rl/experiments/06-learned-gaze/specs/hand11.json --opponents research/rl/experiments/06-learned-gaze/specs/low-block11.json --experiment 06-learned-gaze --split final --offset 1000 --count 8 --out research/rl/experiments/06-learned-gaze/results/final-11v11-second.json
