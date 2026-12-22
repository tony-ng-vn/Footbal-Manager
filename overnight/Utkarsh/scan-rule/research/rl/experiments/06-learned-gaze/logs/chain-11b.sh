#!/bin/bash
# Second worker, 11v11 only: the registered full-pitch final for the rule control and for torso-only vision.
# Eight fifteen-minute openings in both orders against the held-out low block. The learned arm joins when it is frozen.
cd "/Users/utkarsh/Desktop/github/Footbal-Manager/.claude/worktrees/agent-a2535629ad372a7f4"
export RL_WORKERS=1
while pgrep -f "06-learned-gaze/logs/chain-11.sh" > /dev/null; do sleep 30; done
for arm in rule-both11 torso11; do
  node research/rl/core/cli.ts paired --env 11v11 --seconds 900 --candidate research/rl/experiments/06-learned-gaze/specs/$arm.json --baseline research/rl/experiments/06-learned-gaze/specs/hand11.json --opponents research/rl/experiments/06-learned-gaze/specs/low-block11.json --experiment 06-learned-gaze --split final --offset 1000 --count 8 --out research/rl/experiments/06-learned-gaze/results/final-11v11-$arm.json
done
